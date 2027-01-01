package io.github.brunafter.dungeonsarena;

import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.SoftReference;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.function.IntConsumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

/** O JavaScript só escolhe a versão. Nem a origem nem o caminho vêm da WebView. */
final class DownloadApk {
    static final long LIMITE = 768L * 1024 * 1024;
    private static final Pattern INTERVALO = Pattern.compile("bytes ([0-9]{1,10})-([0-9]{1,10})/([0-9]{1,10})");
    private static final Pattern ARQUIVO = Pattern.compile("android-v([0-9]{1,10})(?:\\.parcial)?\\.apk(?:\\.etag)?");
    private static final String RELEASES = "https://github.com/brun-after/Dungeons-Arena/releases/download/";

    static final class SemEspaco extends IOException {}
    static final class RequerCompleto extends IOException {}

    /** Ao iniciar libera APKs já instalados. Só ao pedir outro download descarta parciais de outras versões. */
    static void limparCache(File pasta, long instalada, int alvo) {
        File[] arquivos = pasta.listFiles();
        if (arquivos == null) return;
        for (File arquivo : arquivos) {
            Matcher nome = ARQUIVO.matcher(arquivo.getName());
            if (nome.matches()) {
                long versao = Long.parseLong(nome.group(1));
                if (versao <= instalada || (alvo > 0 && versao != alvo)) arquivo.delete();
            } else if (arquivo.getName().matches("baixando-.*\\.apk")) {
                arquivo.delete(); // temporários das versões antigas, sem identificação de versão
            }
        }
    }

    static URL endereco(int versao) throws IOException {
        if (versao <= 0) throw new IOException();
        return new URL(RELEASES + "android-v" + versao + "/dungeons-arena.apk");
    }

    static URL enderecoIndice(int versao) throws IOException {
        return new URL(endereco(versao), "dungeons-arena.indice.gz");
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

    // Só retoma a mesma versão e com o mesmo ETag forte. O endereço assinado do CDN expira
    // e nunca é salvo: cada tentativa começa novamente pelo endereço oficial da versão.
    static String identificador(File arquivo) {
        if (arquivo.length() <= 0 || arquivo.length() >= LIMITE) return null;
        try (DataInputStream entrada = new DataInputStream(new FileInputStream(arquivo + ".etag"))) {
            String etag = entrada.readUTF();
            return forte(etag) ? etag : null;
        } catch (IOException e) {
            return null;
        }
    }

    private static boolean forte(String etag) {
        return etag != null && etag.matches("\"[!#-~]{1,200}\"");
    }

    // A prévia e a montagem compartilham apenas os índices da mesma dupla de versões.
    // O Android pode liberar os índices sob pressão de memória.
    private static SoftReference<Indices> cache = new SoftReference<>(null);

    static final class Indices {
        final int versao, instalada;
        final IndiceApk novo, base;

        Indices(int versao, int instalada) throws IOException {
            this.versao = versao;
            this.instalada = instalada;
            novo = indice(versao);
            base = indice(instalada);
        }
    }

    static synchronized Indices indices(int versao, int instalada) throws IOException {
        Indices par = cache.get();
        if (par == null || par.versao != versao || par.instalada != instalada) {
            par = new Indices(versao, instalada);
            cache = new SoftReference<>(par);
        }
        return par;
    }

    static void baixar(int versao, File arquivo, IntConsumer progresso, File instalado,
                       int versaoInstalada, IntConsumer tamanhoRede, boolean completo) throws IOException {
        if (!completo) {
            if (instalado == null || !instalado.isFile()) throw new RequerCompleto();
            Indices par = indices(versao, versaoInstalada);
            if (par.novo.montar(par.base, instalado, arquivo, new Faixas(versao, par.novo.tamanho), progresso, tamanhoRede)) return;
            throw new RequerCompleto();
        }
        baixar(versao, arquivo, progresso, tamanhoRede);
    }

    private static IndiceApk indice(int versao) throws IOException {
        HttpsURLConnection conexao = abrir(enderecoIndice(versao), null, null);
        try {
            return lerIndice(conexao, versao);
        } finally {
            conexao.disconnect();
        }
    }

    static IndiceApk lerIndice(HttpURLConnection conexao, int versao) throws IOException {
        int status = conexao.getResponseCode();
        if (status == 404 || status == 410 || conexao.getContentLengthLong() > 12 * 1024 * 1024) throw new RequerCompleto();
        if (status != 200) throw new IOException();
        InputStream entrada = conexao.getInputStream();
        try {
            return IndiceApk.ler(entrada, versao);
        } catch (java.io.InterruptedIOException | java.net.SocketException e) {
            throw e;
        } catch (IOException e) {
            throw new RequerCompleto();
        }
    }

    static void conferirFaixa(HttpURLConnection conexao, int inicio, int fim, int total) throws IOException {
        int status = conexao.getResponseCode();
        if (status == 200 || status == 416 || status == 501) throw new RequerCompleto();
        if (status != 206) throw new IOException();
        String esperado = "bytes " + inicio + "-" + (fim - 1) + "/" + total;
        if (!esperado.equals(conexao.getHeaderField("Content-Range"))
            || (conexao.getContentLengthLong() >= 0 && conexao.getContentLengthLong() != fim - inicio)) {
            throw new RequerCompleto();
        }
    }

    private static final class Faixas implements IndiceApk.Fonte {
        private URL url;
        private final int total;

        Faixas(int versao, int total) throws IOException {
            url = endereco(versao);
            this.total = total;
        }

        @Override
        public InputStream abrir(int inicio, int fim) throws IOException {
            String limites = inicio + "-" + (fim - 1);
            HttpsURLConnection conexao = DownloadApk.abrir(url, "bytes=" + limites, null);
            try {
                conferirFaixa(conexao, inicio, fim, total);
                url = conexao.getURL(); // CDN já validado, só nesta tentativa.
                return conexao.getInputStream(); // o chamador fecha após ler a faixa
            } catch (IOException e) {
                conexao.disconnect();
                throw e;
            }
        }
    }

    private static void baixar(int versao, File arquivo, IntConsumer progresso, IntConsumer tamanhoRede) throws IOException {
        long antes = arquivo.length();
        String etag = identificador(arquivo);
        try {
            transferir(versao, arquivo, etag, progresso, tamanhoRede);
        } catch (IOException e) {
            // Uma única reconexão, sem entrar em loop nem repetir um download inteiro ao perder a rede.
            if (Thread.currentThread().isInterrupted() || e instanceof SemEspaco) throw e;
            String salvo = identificador(arquivo);
            boolean reiniciar = etag != null && salvo == null;
            if (!reiniciar && (salvo == null || arquivo.length() <= antes)) throw e;
            transferir(versao, arquivo, salvo, progresso, tamanhoRede);
        }
        new File(arquivo + ".etag").delete();
    }

    private static void transferir(int versao, File arquivo, String etag, IntConsumer progresso, IntConsumer tamanhoRede) throws IOException {
        String faixa = etag != null ? "bytes=" + arquivo.length() + "-" : null;
        HttpsURLConnection conexao = abrir(endereco(versao), faixa, etag);
        try {
            receber(conexao, arquivo, etag, progresso, tamanhoRede);
        } finally {
            conexao.disconnect();
        }
    }

    private static HttpsURLConnection abrir(URL url, String faixa, String etag) throws IOException {
        for (int salto = 0; salto <= 1; salto++) {
            HttpsURLConnection conexao = (HttpsURLConnection) url.openConnection();
            try {
                conexao.setInstanceFollowRedirects(false);
                conexao.setConnectTimeout(15_000);
                conexao.setReadTimeout(30_000);
                conexao.setUseCaches(false);
                conexao.setRequestProperty("Accept-Encoding", "identity");
                if (faixa != null) conexao.setRequestProperty("Range", faixa);
                if (etag != null) conexao.setRequestProperty("If-Range", etag);
                int status = conexao.getResponseCode();
                if (salto == 0 && (status == 301 || status == 302 || status == 303 || status == 307 || status == 308)) {
                    url = destino(conexao.getHeaderField("Location"));
                    conexao.disconnect();
                    continue;
                }
                return conexao;
            } catch (IOException | RuntimeException e) {
                conexao.disconnect();
                throw e;
            }
        }
        throw new IOException();
    }

    static void receber(HttpURLConnection conexao, File arquivo, String etag, IntConsumer progresso) throws IOException {
        receber(conexao, arquivo, etag, progresso, n -> {});
    }

    static void receber(HttpURLConnection conexao, File arquivo, String etag, IntConsumer progresso, IntConsumer tamanhoRede) throws IOException {
        File marcador = new File(arquivo + ".etag");
        int status = conexao.getResponseCode();
        long tamanho = conexao.getContentLengthLong();
        String recebido = conexao.getHeaderField("ETag");
        long inicio = 0;
        if (status == 206 || status == 416) {
            inicio = arquivo.length();
            Matcher intervalo = INTERVALO.matcher(String.valueOf(conexao.getHeaderField("Content-Range")));
            long total = intervalo.matches() ? Long.parseLong(intervalo.group(3)) : 0;
            if (status != 206 || inicio == 0 || !forte(etag) || !etag.equals(recebido)
                || total <= inicio || total > LIMITE || Long.parseLong(intervalo.group(1)) != inicio
                || Long.parseLong(intervalo.group(2)) + 1 != total || (tamanho >= 0 && tamanho != total - inicio)) {
                marcador.delete();
                throw new IOException();
            }
            tamanho = total;
        } else if (status != 200) throw new IOException();
        if (tamanho == 0 || tamanho > LIMITE) throw new IOException();
        tamanhoRede.accept(tamanho < 0 ? -1 : (int) (tamanho - inicio));
        try (InputStream entrada = conexao.getInputStream(); OutputStream saida = new FileOutputStream(arquivo, inicio > 0)) {
            if (inicio == 0) {
                // Um 200 após Range substitui o parcial, nunca é concatenado com ele.
                if (marcador.exists() && !marcador.delete()) throw new IOException();
                if (forte(recebido)) {
                    try (DataOutputStream dados = new DataOutputStream(new FileOutputStream(marcador))) {
                        dados.writeUTF(recebido);
                    }
                }
            }
            long disponivel = arquivo.getUsableSpace();
            if (disponivel > 0 && tamanho - inicio > disponivel) throw new SemEspaco();
            copiar(entrada, saida, tamanho, inicio, progresso);
        }
    }

    static void copiar(InputStream entrada, OutputStream saida, long tamanho, long inicio, IntConsumer progresso) throws IOException {
        if (tamanho == 0 || tamanho > LIMITE || (tamanho > 0 && inicio >= tamanho)) throw new IOException();
        byte[] bloco = new byte[64 * 1024];
        long total = inicio;
        int anterior = -1;
        int lidos;
        while ((lidos = entrada.read(bloco)) != -1) {
            total += lidos;
            // O timeout é de inatividade da conexão. Um APK grande pode levar mais de 20 min em rede lenta.
            if (total > LIMITE || (tamanho > 0 && total > tamanho) || Thread.currentThread().isInterrupted()) throw new IOException();
            saida.write(bloco, 0, lidos);
            if (tamanho <= 0) continue;
            int percentual = (int) (100 * total / tamanho);
            if (percentual != anterior) progresso.accept(percentual);
            anterior = percentual;
        }
        if (total == 0 || (tamanho > 0 && total != tamanho)) throw new IOException();
    }
}
