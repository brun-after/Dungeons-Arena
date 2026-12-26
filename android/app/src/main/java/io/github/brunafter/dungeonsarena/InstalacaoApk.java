package io.github.brunafter.dungeonsarena;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageInstaller.Session;
import android.content.pm.PackageInstaller.SessionParams;
import android.os.Build;
import android.system.ErrnoException;
import android.system.OsConstants;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;

/** Entrega um APK já verificado ao Android e recebe tanto a confirmação quanto o resultado final. */
public final class InstalacaoApk extends BroadcastReceiver {
    private static final String ID = "io.github.brunafter.dungeonsarena.SESSAO";
    // O receptor do manifesto e o plugin rodam na thread principal. Não reter uma Activity destruída.
    private static WeakReference<AtualizacaoApp> destino = new WeakReference<>(null);

    static int preparar(Context app, File apk) throws IOException {
        PackageInstaller instalador = app.getPackageManager().getPackageInstaller();
        // Um processo encerrado durante a cópia pode deixar uma segunda cópia incompleta
        // alocada pelo Android. Só tocar em sessões nossas para o próprio jogo, sem uso.
        if (Build.VERSION.SDK_INT >= 26) {
            for (PackageInstaller.SessionInfo anterior : instalador.getMySessions()) {
                if (!anterior.isActive() && !anterior.isSealed() && app.getPackageName().equals(anterior.getAppPackageName())) {
                    abandonar(app, anterior.getSessionId());
                }
            }
        }
        SessionParams parametros = new SessionParams(SessionParams.MODE_FULL_INSTALL);
        parametros.setAppPackageName(app.getPackageName());
        long tamanho = apk.length();
        parametros.setSize(tamanho);
        if (Build.VERSION.SDK_INT >= 31) parametros.setRequireUserAction(SessionParams.USER_ACTION_REQUIRED);
        if (Build.VERSION.SDK_INT >= 33) parametros.setPackageSource(PackageInstaller.PACKAGE_SOURCE_DOWNLOADED_FILE);

        int id = -1;
        // Abrir antes da reserva de espaço: o sistema pode liberar arquivos de cache durante a instalação.
        try (InputStream entrada = new FileInputStream(apk)) {
            id = instalador.createSession(parametros);
            try (Session sessao = instalador.openSession(id);
                 OutputStream saida = sessao.openWrite("base.apk", 0, tamanho)) {
                byte[] bloco = new byte[128 * 1024];
                long total = 0;
                int lidos;
                while ((lidos = entrada.read(bloco)) != -1) {
                    if (Thread.currentThread().isInterrupted()) throw new IOException();
                    saida.write(bloco, 0, lidos);
                    total += lidos;
                }
                if (total == 0 || total != tamanho) throw new IOException();
                sessao.fsync(saida);
            }
            return id;
        } catch (IOException | RuntimeException e) {
            abandonar(app, id);
            if (e instanceof IOException) {
                for (Throwable causa = e; causa != null; causa = causa.getCause()) {
                    if (causa instanceof ErrnoException && ((ErrnoException) causa).errno == OsConstants.ENOSPC) {
                        throw new DownloadApk.SemEspaco();
                    }
                }
                long livre = apk.getUsableSpace();
                if (livre > 0 && livre < tamanho) throw new DownloadApk.SemEspaco();
            }
            throw e;
        }
    }

    static void abandonar(Context app, int id) {
        if (id < 0) return;
        try {
            app.getPackageManager().getPackageInstaller().abandonSession(id);
        } catch (RuntimeException ignorada) {
            // A sessão já pode ter sido finalizada pelo Android.
        }
    }

    static void enviar(Context app, int id, AtualizacaoApp plugin) throws IOException {
        // O Android precisa preencher os extras e usar o mesmo retorno mais de uma vez.
        // A mutabilidade se restringe ao receptor explícito, privado e exclusivo desta sessão.
        Intent retorno = new Intent(app, InstalacaoApk.class).putExtra(ID, id);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
        PendingIntent resposta = PendingIntent.getBroadcast(app, id, retorno, flags);
        destino = new WeakReference<>(plugin);
        try (Session sessao = app.getPackageManager().getPackageInstaller().openSession(id)) {
            sessao.commit(resposta.getIntentSender());
        }
    }

    @Override
    public void onReceive(Context app, Intent retorno) {
        int id = retorno.getIntExtra(ID, -1);
        if (id < 0 || id != retorno.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, id)) return;
        int status = retorno.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        AtualizacaoApp plugin = destino.get();
        if (plugin != null && plugin.receberInstalacao(id, status, retorno)) return;
        // Processo recriado ou tentativa encerrada: não abrir telas fora do fluxo do jogador.
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) abandonar(app, id);
    }

    static String codigoDeFalha(int status, boolean bloqueioDeVerificacao) {
        switch (status) {
            case PackageInstaller.STATUS_FAILURE_ABORTED:
                return bloqueioDeVerificacao ? "BLOQUEADO" : "CANCELADO";
            case PackageInstaller.STATUS_FAILURE_BLOCKED: return "BLOQUEADO";
            case PackageInstaller.STATUS_FAILURE_STORAGE: return "ESPACO";
            case PackageInstaller.STATUS_FAILURE_CONFLICT: return "CONFLITO";
            case PackageInstaller.STATUS_FAILURE_INVALID: return "INVALIDO";
            case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE: return "INCOMPATIVEL";
            default: return "INSTALADOR";
        }
    }
}
