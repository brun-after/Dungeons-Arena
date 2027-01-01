package io.github.brunafter.dungeonsarena;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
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
    private final Handler principal = new Handler(Looper.getMainLooper());
    // Só a thread da interface altera a chamada e o estado das telas.
    private PluginCall pendente;
    private boolean emPrimeiroPlano;
    private boolean esperandoPermissao;
    private int sessao = -1;
    private boolean enviada;
    private Intent confirmacao;
    private final Runnable semRetorno = () -> {
        if (!emPrimeiroPlano) return;
        if (esperandoPermissao) concluir().reject("Instalação não autorizada.", "PERMISSAO");
        // Um retorno demorado não prova que a instalação já autorizada parou.
        else if (sessao >= 0) concluir().reject("O Android não informou o resultado da instalação.", "INSTALADOR");
    };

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

    /** Consulta os índices sem pedir permissão, abrir faixas do APK ou alterar o cache em disco. */
    @PluginMethod
    public void estimar(PluginCall call) {
        Context app = getContext().getApplicationContext();
        int versao = call.getInt("versao", 0);
        executor.execute(() -> {
            JSObject resposta = new JSObject();
            try {
                PackageInfo instalado = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
                int atual = (int) PackageInfoCompat.getLongVersionCode(instalado);
                if (versao > atual && instalado.applicationInfo != null) {
                    File pasta = new File(app.getCacheDir(), "atualizacao");
                    File apk = new File(pasta, "android-v" + versao + ".apk");
                    File parcial = new File(pasta, "android-v" + versao + ".parcial.apk");
                    File origem = new File(instalado.applicationInfo.sourceDir);
                    if (apk.isFile()) {
                        // Só a montagem validada recebe esse nome. A instalação confere novamente.
                        resposta.put("bytesRede", 0);
                    } else if (origem.isFile()) {
                        DownloadApk.Indices par = DownloadApk.indices(versao, atual);
                        resposta.put("bytesRede", par.novo.estimar(par.base, origem, parcial));
                    }
                }
            } catch (IOException | PackageManager.NameNotFoundException | RuntimeException e) {
                // Sem estimativa: nunca usar o tamanho do pacote como substituto.
            }
            call.resolve(resposta);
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
                principal.postDelayed(semRetorno, 120_000);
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
            principal.removeCallbacks(semRetorno);
            esperandoPermissao = false;
            if (podeInstalar()) iniciarDownload();
            else concluir().reject("Instalação não autorizada.", "PERMISSAO");
        } else abrirInstalador();
    }

    @Override
    protected void handleOnPause() {
        emPrimeiroPlano = false;
        principal.removeCallbacks(semRetorno);
    }

    @Override
    protected void handleOnDestroy() {
        emPrimeiroPlano = false;
        if (!enviada || confirmacao != null) InstalacaoApk.abandonar(getContext(), sessao);
        concluir();
        executor.shutdownNow();
    }

    private PluginCall concluir() {
        principal.removeCallbacks(semRetorno);
        PluginCall anterior = pendente;
        pendente = null;
        esperandoPermissao = false;
        sessao = -1;
        enviada = false;
        confirmacao = null;
        return anterior;
    }

    private void iniciarDownload() {
        PluginCall call = pendente;
        Context app = getContext().getApplicationContext();
        executor.execute(() -> {
            boolean verificado = false;
            try {
                File apk = preparar(app, call.getInt("versao", 0), call.getBoolean("completo", false),
                    percentual -> notificar(call, "percentual", Math.min(percentual, 99)),
                    bytes -> notificar(call, "bytesRede", bytes));
                if (Thread.currentThread().isInterrupted()) return;
                verificado = true;
                int id = InstalacaoApk.preparar(app, apk);
                principal.post(() -> {
                    if (pendente != call) {
                        InstalacaoApk.abandonar(app, id);
                        return;
                    }
                    sessao = id;
                    notifyListeners("progresso", new JSObject().put("percentual", 100));
                    abrirInstalador();
                });
            } catch (DownloadApk.RequerCompleto e) {
                rejeitar(call, "É preciso baixar o APK completo.", "COMPLETO");
            } catch (DownloadApk.SemEspaco e) {
                rejeitar(call, "Espaço insuficiente para a atualização.", "ESPACO");
            } catch (AssinaturaDiferente e) {
                rejeitar(call, "A assinatura do app instalado é diferente.", "ASSINATURA");
            } catch (IOException e) {
                if (verificado) rejeitar(call, "Falha ao preparar a instalação.", "INSTALADOR");
                else rejeitar(call, "Falha ao baixar o APK.", "DOWNLOAD");
            } catch (PackageManager.NameNotFoundException | RuntimeException e) {
                if (verificado) rejeitar(call, "Falha ao preparar a instalação.",
                    e instanceof SecurityException ? "BLOQUEADO" : "INSTALADOR");
                else rejeitar(call, "Pacote, versão ou assinatura incompatível.", "INVALIDO");
            }
        });
    }

    private void rejeitar(PluginCall call, String mensagem, String codigo) {
        principal.post(() -> {
            if (pendente == call) concluir().reject(mensagem, codigo);
        });
    }

    private void notificar(PluginCall call, String campo, int valor) {
        principal.post(() -> {
            if (pendente == call) notifyListeners("progresso", new JSObject().put(campo, valor));
        });
    }

    @SuppressWarnings("deprecation")
    private static synchronized File preparar(Context app, int versao, boolean completo, IntConsumer progresso, IntConsumer tamanhoRede)
        throws IOException, PackageManager.NameNotFoundException {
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
            if (pacoteCorreto(instalado, cache, versao) && mesmaAssinatura(instalado, cache)) {
                tamanhoRede.accept(0);
                return apk;
            }
            if (!apk.delete()) throw new IOException();
        }
        File parcial = new File(pasta, "android-v" + versao + ".parcial.apk");
        // Uma falha de rede preserva o trecho recebido. Depois da transferência, qualquer
        // falha de validação descarta o arquivo antes da próxima tentativa.
        String origem = instalado.applicationInfo == null ? null : instalado.applicationInfo.sourceDir;
        DownloadApk.baixar(versao, parcial, progresso, origem == null ? null : new File(origem),
            (int) PackageInfoCompat.getLongVersionCode(instalado), tamanhoRede, completo);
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

    private void falharInstalacao(String codigo) {
        InstalacaoApk.abandonar(getContext(), sessao);
        concluir().reject("Não foi possível concluir a instalação.", codigo);
    }

    // O Android pode pedir a confirmação depois que o jogador minimizou o jogo.
    // Não iniciar Activity em segundo plano, nem reenviar a sessão ao voltar da confirmação.
    private void abrirInstalador() {
        if (sessao < 0 || !emPrimeiroPlano) return;
        try {
            if (!enviada) {
                if (!podeInstalar()) {
                    falharInstalacao("PERMISSAO");
                    return;
                }
                InstalacaoApk.enviar(getContext(), sessao, this);
                enviada = true;
            }
            if (confirmacao != null) {
                getActivity().startActivity(confirmacao);
                confirmacao = null;
            }
            // A substituição costuma encerrar o processo. Se o instalador sumir sem
            // informar o resultado, destravar o botão apenas com o jogo em primeiro plano.
            principal.removeCallbacks(semRetorno);
            principal.postDelayed(semRetorno, 120_000);
        } catch (IOException | RuntimeException e) {
            falharInstalacao(e instanceof SecurityException ? "BLOQUEADO" : "INSTALADOR");
        }
    }

    @SuppressWarnings("deprecation")
    boolean receberInstalacao(int id, int status, Intent retorno) {
        if (id != sessao || !enviada || pendente == null) return false;
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            confirmacao = Build.VERSION.SDK_INT >= 33
                ? retorno.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class)
                : retorno.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirmacao == null) falharInstalacao("INSTALADOR");
            else abrirInstalador();
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            concluir().resolve();
        } else {
            if (status == PackageInstaller.STATUS_FAILURE_INVALID) {
                // Uma recusa do pacote pelo sistema não pode prender o jogador no mesmo arquivo.
                int versao = pendente.getInt("versao", 0);
                new File(getContext().getCacheDir(), "atualizacao/android-v" + versao + ".apk").delete();
            }
            // O extra foi introduzido no SDK 36.1. O jogo também compila com o SDK 36.0.
            boolean bloqueio = retorno.hasExtra("android.content.pm.extra.DEVELOPER_VERIFICATION_FAILURE_REASON");
            concluir().reject("O Android não concluiu a atualização.", InstalacaoApk.codigoDeFalha(status, bloqueio));
        }
        return true;
    }
}
