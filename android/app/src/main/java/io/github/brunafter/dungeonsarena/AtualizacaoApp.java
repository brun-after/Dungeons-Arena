package io.github.brunafter.dungeonsarena;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.IntConsumer;

/** Atualização iniciada pelo jogador. A confirmação final é sempre do instalador do Android. */
@CapacitorPlugin(name = "AtualizacaoApp")
public class AtualizacaoApp extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    // Só a thread da interface altera a chamada e o estado das telas.
    private PluginCall pendente;
    private boolean emPrimeiroPlano;
    private boolean esperandoPermissao;
    private File pronto;

    @Override
    public void load() {
        Context app = getContext().getApplicationContext();
        executor.execute(() -> {
            try {
                PackageInfo instalado = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
                DownloadApk.limparCache(new File(app.getCacheDir(), "atualizacao"),
                    PackageInfoCompat.getLongVersionCode(instalado), 0);
            } catch (PackageManager.NameNotFoundException | SecurityException e) {
                // A limpeza também ocorre antes de baixar.
            }
        });
    }

    @PluginMethod
    public void atualizar(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (pendente != null || !emPrimeiroPlano || executor.isShutdown()) {
                call.reject("Atualização em andamento ou jogo em segundo plano.", "INSTALADOR");
                return;
            }
            if (call.getInt("versao", 0) <= 0) {
                call.reject("Versão inválida.", "INVALIDO");
                return;
            }
            pendente = call;
            if (Build.VERSION.SDK_INT < 26 || podeInstalar()) {
                iniciarDownload();
                return;
            }
            try {
                esperandoPermissao = true;
                Uri pacote = Uri.fromParts("package", getContext().getPackageName(), null);
                getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, pacote));
            } catch (RuntimeException e) {
                concluir().reject("Não foi possível abrir as permissões do Android.", "PERMISSAO");
            }
        });
    }

    private boolean podeInstalar() {
        try {
            return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
        } catch (SecurityException e) {
            return false;
        }
    }

    @Override
    protected void handleOnResume() {
        emPrimeiroPlano = true;
        if (esperandoPermissao) {
            esperandoPermissao = false;
            if (podeInstalar()) iniciarDownload();
            else concluir().reject("Instalação não autorizada.", "PERMISSAO");
        } else if (pronto != null) abrirInstalador();
    }

    @Override
    protected void handleOnPause() {
        emPrimeiroPlano = false;
    }

    @Override
    protected void handleOnDestroy() {
        emPrimeiroPlano = false;
        concluir();
        executor.shutdownNow();
    }

    private PluginCall concluir() {
        PluginCall anterior = pendente;
        pendente = null;
        esperandoPermissao = false;
        pronto = null;
        return anterior;
    }

    private void iniciarDownload() {
        PluginCall call = pendente;
        Context app = getContext().getApplicationContext();
        executor.execute(() -> {
            try {
                File apk = preparar(app, call.getInt("versao", 0), percentual -> getActivity().runOnUiThread(() -> {
                    if (pendente == call) notifyListeners("progresso", new JSObject().put("percentual", percentual));
                }));
                getActivity().runOnUiThread(() -> {
                    if (pendente != call) return;
                    pronto = apk;
                    if (emPrimeiroPlano) abrirInstalador();
                });
            } catch (DownloadApk.SemEspaco e) {
                getActivity().runOnUiThread(() -> {
                    if (pendente == call) concluir().reject("Espaço insuficiente para baixar o APK.", "ESPACO");
                });
            } catch (AssinaturaDiferente e) {
                getActivity().runOnUiThread(() -> {
                    if (pendente == call) concluir().reject("A assinatura do app instalado é diferente.", "ASSINATURA");
                });
            } catch (IOException e) {
                getActivity().runOnUiThread(() -> {
                    if (pendente == call) concluir().reject("Falha ao baixar o APK.", "DOWNLOAD");
                });
            } catch (PackageManager.NameNotFoundException | RuntimeException e) {
                getActivity().runOnUiThread(() -> {
                    if (pendente == call) concluir().reject("Pacote, versão ou assinatura incompatível.", "INVALIDO");
                });
            }
        });
    }

    @SuppressWarnings("deprecation")
    private static synchronized File preparar(Context app, int versao, IntConsumer progresso) throws IOException, PackageManager.NameNotFoundException {
        PackageManager pm = app.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo instalado = pm.getPackageInfo(app.getPackageName(), flags);
        if (versao <= PackageInfoCompat.getLongVersionCode(instalado)) throw new IllegalArgumentException();

        File pasta = new File(app.getCacheDir(), "atualizacao");
        if (!pasta.isDirectory() && !pasta.mkdirs()) throw new IOException();
        File apk = new File(pasta, "android-v" + versao + ".apk");
        DownloadApk.limparCache(pasta, PackageInfoCompat.getLongVersionCode(instalado), versao);
        // Ao cancelar o instalador e tentar outra vez, reaproveita só um APK conferido de novo.
        if (apk.isFile()) {
            PackageInfo cache = pm.getPackageArchiveInfo(apk.getPath(), flags);
            if (pacoteCorreto(instalado, cache, versao) && mesmaAssinatura(instalado, cache)) return apk;
            if (!apk.delete()) throw new IOException();
        }
        File parcial = new File(pasta, "android-v" + versao + ".parcial.apk");
        // Uma falha de rede preserva o trecho recebido. Depois da transferência, qualquer
        // falha de validação descarta o arquivo antes da próxima tentativa.
        DownloadApk.baixar(versao, parcial, progresso);
        try {
            PackageInfo novo = pm.getPackageArchiveInfo(parcial.getPath(), flags);
            if (!pacoteCorreto(instalado, novo, versao)) throw new SecurityException();
            if (!mesmaAssinatura(instalado, novo)) throw new AssinaturaDiferente();
            if (Thread.currentThread().isInterrupted() || !parcial.renameTo(apk)) throw new IOException();
            return apk;
        } finally {
            parcial.delete();
        }
    }

    private static final class AssinaturaDiferente extends SecurityException {}

    private static boolean pacoteCorreto(PackageInfo instalado, PackageInfo novo, int versao) {
        return novo != null && instalado.packageName.equals(novo.packageName)
            && PackageInfoCompat.getLongVersionCode(novo) == versao;
    }

    private static boolean mesmaAssinatura(PackageInfo instalado, PackageInfo novo) {
        Signature[] atuais = assinantes(instalado);
        return atuais != null && atuais.length > 0 && Arrays.equals(atuais, assinantes(novo));
    }

    @SuppressWarnings("deprecation")
    private static Signature[] assinantes(PackageInfo pacote) {
        if (Build.VERSION.SDK_INT < 28) return pacote.signatures;
        return pacote.signingInfo == null ? null : pacote.signingInfo.getApkContentsSigners();
    }

    private void abrirInstalador() {
        if (!pronto.isFile()) {
            concluir().reject("O APK foi removido do cache.", "DOWNLOAD");
            return;
        }
        if (!podeInstalar()) {
            concluir().reject("Instalação não autorizada.", "PERMISSAO");
            return;
        }
        try {
            Context app = getContext();
            Uri uri = FileProvider.getUriForFile(app, app.getPackageName() + ".fileprovider", pronto);
            Intent instalar = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(instalar);
        } catch (RuntimeException e) {
            concluir().reject("Não foi possível abrir o instalador.", "INSTALADOR");
            return;
        }
        concluir().resolve();
    }
}
