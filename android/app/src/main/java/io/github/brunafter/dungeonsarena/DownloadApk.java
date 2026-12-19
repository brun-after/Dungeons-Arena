package io.github.brunafter.dungeonsarena;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.URL;
import java.util.function.IntConsumer;
import javax.net.ssl.HttpsURLConnection;

/** O JavaScript só escolhe a versão. Nem a origem nem o caminho vêm da WebView. */
final class DownloadApk {
    private static final long LIMITE = 768L * 1024 * 1024;
    private static final String RELEASES = "https://github.com/brun-after/Dungeons-Arena/releases/download/";

    static URL endereco(int versao) throws IOException {
        if (versao <= 0) throw new IOException();
        return new URL(RELEASES + "android-v" + versao + "/dungeons-arena.apk");
    }

    static URL destino(String local) throws IOException {
        if (local == null) throw new IOException();
        try {
            URI uri = URI.create(local);
            if (!"https".equals(uri.getScheme()) || uri.getUserInfo() != null || uri.getFragment() != null
                || (uri.getPort() != -1 && uri.getPort() != 443)
                || !("release-assets.githubusercontent.com".equals(uri.getHost()) || "objects.githubusercontent.com".equals(uri.getHost()))
                || !uri.getRawPath().matches("/github-production-release-asset(-2e65be)?/[0-9]+/[A-Za-z0-9-]+")) {
                throw new IOException();
            }
            return uri.toURL();
        } catch (IllegalArgumentException e) {
            throw new IOException();
        }
    }

    static void baixar(int versao, File arquivo, IntConsumer progresso) throws IOException {
        URL url = endereco(versao);
        for (int salto = 0; salto <= 1; salto++) {
            HttpsURLConnection conexao = (HttpsURLConnection) url.openConnection();
            try {
                conexao.setInstanceFollowRedirects(false);
                conexao.setConnectTimeout(15_000);
                conexao.setReadTimeout(30_000);
                conexao.setUseCaches(false);
                conexao.setRequestProperty("Accept-Encoding", "identity");
                int status = conexao.getResponseCode();
                if (salto == 0 && (status == 301 || status == 302 || status == 303 || status == 307 || status == 308)) {
                    url = destino(conexao.getHeaderField("Location"));
                    continue;
                }
                if (status != 200) throw new IOException();
                try (InputStream entrada = conexao.getInputStream(); OutputStream saida = new FileOutputStream(arquivo)) {
                    copiar(entrada, saida, conexao.getContentLengthLong(), progresso);
                }
                return;
            } finally {
                conexao.disconnect();
            }
        }
    }

    static void copiar(InputStream entrada, OutputStream saida, long tamanho, IntConsumer progresso) throws IOException {
        if (tamanho == 0 || tamanho > LIMITE) throw new IOException();
        byte[] bloco = new byte[64 * 1024];
        long inicio = System.nanoTime();
        long total = 0;
        int anterior = -1;
        int lidos;
        while ((lidos = entrada.read(bloco)) != -1) {
            total += lidos;
            if (total > LIMITE || (tamanho > 0 && total > tamanho) || Thread.currentThread().isInterrupted()
                || System.nanoTime() - inicio > 20L * 60 * 1_000_000_000) throw new IOException();
            saida.write(bloco, 0, lidos);
            if (tamanho <= 0) continue;
            int percentual = (int) (100 * total / tamanho);
            if (percentual != anterior) progresso.accept(percentual);
            anterior = percentual;
        }
        if (total == 0 || (tamanho > 0 && total != tamanho)) throw new IOException();
    }
}
