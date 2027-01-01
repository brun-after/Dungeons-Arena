package io.github.brunafter.dungeonsarena;

import static org.junit.Assert.*;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class DownloadApkTest {
    private static final String ORIGEM = "https://release-assets.githubusercontent.com";
    private static final String CAMINHO = "/github-production-release-asset/123/aaaa-1111";
    private static final String ETAG = "\"versao-42\"";
    private static final byte[] INICIO = { 1, 2 };
    private static final byte[] FIM = { 3, 4 };

    @Rule public TemporaryFolder cache = new TemporaryFolder();

    private static HttpURLConnection resposta(int status, String etag, String intervalo, long tamanho, byte[] dados)
        throws IOException {
        return new HttpURLConnection(DownloadApk.endereco(42)) {
            @Override public void connect() {}
            @Override public void disconnect() {}
            @Override public boolean usingProxy() { return false; }
            @Override public int getResponseCode() { return status; }
            @Override public long getContentLengthLong() { return tamanho; }
            @Override public String getHeaderField(String nome) {
                if ("ETag".equalsIgnoreCase(nome)) return etag;
                if ("Content-Range".equalsIgnoreCase(nome)) return intervalo;
                return null;
            }
            @Override public ByteArrayInputStream getInputStream() { return new ByteArrayInputStream(dados); }
        };
    }

    // Simula a queda da conexão depois dos dois primeiros bytes.
    private File parcial() throws IOException {
        File arquivo = cache.newFile();
        assertThrows(IOException.class, () -> DownloadApk.receber(
            resposta(200, ETAG, null, 4, INICIO), arquivo, null, p -> {}));
        assertArrayEquals(INICIO, Files.readAllBytes(arquivo.toPath()));
        assertEquals(ETAG, DownloadApk.identificador(arquivo));
        return arquivo;
    }

    @Test
    public void enderecoSoDependeDaVersao() throws IOException {
        assertEquals("https://github.com/brun-after/Dungeons-Arena/releases/download/android-v42/dungeons-arena.indice.gz",
            DownloadApk.enderecoIndice(42).toString());
        assertEquals("https://github.com/brun-after/Dungeons-Arena/releases/download/android-v42/dungeons-arena.apk",
            DownloadApk.endereco(42).toString());
        assertThrows(IOException.class, () -> DownloadApk.endereco(0));
        assertThrows(IOException.class, () -> DownloadApk.endereco(-1));
    }

    @Test
    public void indiceAusenteOuInvalidoExigeEscolhaDoJogadorAntesDoApkCompleto() {
        for (int status : new int[]{ 200, 404, 410 }) {
            assertThrows(DownloadApk.RequerCompleto.class,
                () -> DownloadApk.lerIndice(resposta(status, null, null, 2, INICIO), 42));
        }
        assertThrows(DownloadApk.RequerCompleto.class,
            () -> DownloadApk.lerIndice(resposta(200, null, null, Long.MAX_VALUE, INICIO), 42));
    }

    @Test
    public void diferenciaRedeTransitoriaDeFaixaNaoSuportada() throws IOException {
        for (int status : new int[]{ 200, 416, 501 }) {
            assertThrows(DownloadApk.RequerCompleto.class,
                () -> DownloadApk.conferirFaixa(resposta(status, ETAG, null, 2, FIM), 2, 4, 8));
        }
        assertThrows(DownloadApk.RequerCompleto.class,
            () -> DownloadApk.conferirFaixa(resposta(206, ETAG, "bytes 1-2/8", 2, FIM), 2, 4, 8));
        assertEquals(IOException.class, assertThrows(IOException.class,
            () -> DownloadApk.conferirFaixa(resposta(503, null, null, -1, FIM), 2, 4, 8)).getClass());
        DownloadApk.conferirFaixa(resposta(206, ETAG, "bytes 2-3/8", 2, FIM), 2, 4, 8);
    }

    @Test
    public void aceitaSomenteRedirecionamentosDeAssetsDoGitHub() throws IOException {
        String assinado = ORIGEM + CAMINHO + "?sv=abc&sig=abc%2Bxyz";
        assertEquals(assinado, DownloadApk.destino(assinado).toString());
        String legado = "https://objects.githubusercontent.com/github-production-release-asset-2e65be/123/aaa";
        assertEquals(legado, DownloadApk.destino(legado).toString());
        for (String url : new String[] {
            null, "", CAMINHO, "http://release-assets.githubusercontent.com" + CAMINHO,
            ORIGEM + ".example.org" + CAMINHO, ORIGEM + "@example.org" + CAMINHO, ORIGEM + ":444" + CAMINHO,
            ORIGEM + "/qualquer/arquivo.apk", ORIGEM + CAMINHO + "/../outro", ORIGEM + CAMINHO + "%2foutro",
            ORIGEM + CAMINHO + "#fragmento", "https://github.com" + CAMINHO
        }) assertThrows(IOException.class, () -> DownloadApk.destino(url));
    }

    @Test
    public void copiaEmBlocosComProgressoETambemSemTamanhoConhecido() throws IOException {
        byte[] dados = new byte[128 * 1024];
        Arrays.fill(dados, (byte) 42);
        List<Integer> progresso = new ArrayList<>();
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        DownloadApk.copiar(new ByteArrayInputStream(dados), saida, dados.length, 0, progresso::add);
        assertArrayEquals(dados, saida.toByteArray());
        assertEquals(Arrays.asList(50, 100), progresso);
        saida.reset();
        DownloadApk.copiar(new ByteArrayInputStream(dados), saida, -1, 0, p -> fail());
        assertArrayEquals(dados, saida.toByteArray());
    }

    @Test
    public void rejeitaTransferenciaVaziaIncompletaOuGrandeDemais() {
        for (long tamanho : new long[] { 0, 1, 3, Long.MAX_VALUE }) {
            assertThrows(IOException.class, () -> DownloadApk.copiar(
                new ByteArrayInputStream(new byte[2]), new ByteArrayOutputStream(), tamanho, 0, p -> {}));
        }
        assertThrows(IOException.class, () -> DownloadApk.copiar(
            new ByteArrayInputStream(new byte[0]), new ByteArrayOutputStream(), -1, 0, p -> {}));
    }

    @Test
    public void retomaCom206EContaOProgressoDoArquivoInteiroMesmoAposOutraQueda() throws IOException {
        File arquivo = parcial();
        List<Integer> progresso = new ArrayList<>();
        List<Integer> tamanhos = new ArrayList<>();
        assertThrows(IOException.class, () -> DownloadApk.receber(
            resposta(206, ETAG, "bytes 2-3/4", 2, new byte[] { 3 }), arquivo,
            DownloadApk.identificador(arquivo), progresso::add, tamanhos::add));
        assertEquals(ETAG, DownloadApk.identificador(arquivo));
        DownloadApk.receber(resposta(206, ETAG, "bytes 3-3/4", -1, new byte[] { 4 }), arquivo,
            DownloadApk.identificador(arquivo), progresso::add, tamanhos::add);
        assertEquals(Arrays.asList(2, 1), tamanhos);
        assertEquals(Arrays.asList(75, 100), progresso);
        assertArrayEquals(new byte[] { 1, 2, 3, 4 }, Files.readAllBytes(arquivo.toPath()));
    }

    @Test
    public void resposta200SubstituiOParcialESeuMarcadorMesmoQuandoHouvePedidoDeRetomada() throws IOException {
        File arquivo = parcial();
        String outro = "\"versao-nova\"";
        assertThrows(IOException.class, () -> DownloadApk.receber(
            resposta(200, outro, null, 4, FIM), arquivo, ETAG, p -> {}));
        assertEquals(outro, DownloadApk.identificador(arquivo));
        assertArrayEquals(FIM, Files.readAllBytes(arquivo.toPath()));
        DownloadApk.receber(resposta(200, null, null, 2, INICIO), arquivo, outro, p -> {});
        assertNull(DownloadApk.identificador(arquivo));
        assertArrayEquals(INICIO, Files.readAllBytes(arquivo.toPath()));
    }

    @Test
    public void soRetomaComIdentificadorForteEArquivoNaoVazio() throws IOException {
        for (String etag : new String[] { null, "W/" + ETAG, "sem-aspas", "\"\"", "\"linha\r\nextra\"" }) {
            File arquivo = cache.newFile();
            assertThrows(IOException.class, () -> DownloadApk.receber(
                resposta(200, etag, null, 4, INICIO), arquivo, null, p -> {}));
            assertNull(DownloadApk.identificador(arquivo));
        }
        File arquivo = parcial();
        Files.write(arquivo.toPath(), new byte[0]);
        assertNull(DownloadApk.identificador(arquivo));
    }

    @Test
    public void semMarcadorOuComMarcadorTruncadoRecusa206ENaoConcatena() throws IOException {
        File arquivo = parcial();
        File marcador = new File(arquivo + ".etag");
        Files.write(marcador.toPath(), new byte[] { 0 });
        assertNull(DownloadApk.identificador(arquivo));
        Files.delete(marcador.toPath());
        assertNull(DownloadApk.identificador(arquivo));
        assertThrows(IOException.class, () -> DownloadApk.receber(
            resposta(206, ETAG, "bytes 2-3/4", 2, FIM), arquivo, DownloadApk.identificador(arquivo), p -> fail()));
        assertArrayEquals(INICIO, Files.readAllBytes(arquivo.toPath()));
    }

    private void recusarRetomada(int status, String etag, String intervalo, long tamanho) throws IOException {
        File arquivo = parcial();
        assertThrows(IOException.class, () -> DownloadApk.receber(
            resposta(status, etag, intervalo, tamanho, FIM), arquivo, ETAG, p -> fail()));
        assertArrayEquals(INICIO, Files.readAllBytes(arquivo.toPath()));
        assertNull(DownloadApk.identificador(arquivo));
    }

    @Test
    public void descartaMarcadorPara416Ou206ComIdentificadorOuIntervaloInconsistente() throws IOException {
        recusarRetomada(416, ETAG, "bytes */4", 0);
        for (String etag : new String[] { null, "W/" + ETAG, "\"outro\"" }) {
            recusarRetomada(206, etag, "bytes 2-3/4", 2);
        }
        for (String intervalo : new String[] {
            null, "bytes 2-3/*", "bytes 1-3/4", "bytes 3-3/4", "bytes 2-2/4", "bytes 2-4/4",
            "bytes 2-1/2", "bytes 2-3/4, 5-6/7", "bytes 2-3/40000000000000000000", "itens 2-3/4"
        }) recusarRetomada(206, ETAG, intervalo, -1);
        recusarRetomada(206, ETAG, "bytes 2-3/4", 1);
        recusarRetomada(206, ETAG, "bytes 2-3/4", 3);
    }

    @Test
    public void falhaTransitoriaPreservaOParcialEPermiteRetomar() throws IOException {
        File arquivo = parcial();
        assertThrows(IOException.class, () -> DownloadApk.receber(
            resposta(503, null, null, 2, FIM), arquivo, ETAG, p -> fail()));
        assertEquals(ETAG, DownloadApk.identificador(arquivo));
        DownloadApk.receber(resposta(206, ETAG, "bytes 2-3/4", 2, FIM), arquivo,
            DownloadApk.identificador(arquivo), p -> {});
        assertArrayEquals(new byte[] { 1, 2, 3, 4 }, Files.readAllBytes(arquivo.toPath()));
    }

    @Test
    public void limitaOTamanhoTotalMesmoQuandoSoAFatiaRestanteCaberia() throws IOException {
        long limite = 768L * 1024 * 1024;
        recusarRetomada(206, ETAG, "bytes 2-" + limite + "/" + (limite + 1), limite - 1);
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        assertThrows(IOException.class, () -> DownloadApk.copiar(
            new ByteArrayInputStream(FIM), saida, -1, limite - 1, p -> fail()));
        assertEquals(0, saida.size());
    }

    @Test
    public void avisaSeFaltaEspacoSemPerderOParcialEExigeEspacoSoParaOQueFalta() throws IOException {
        File arquivo = parcial();
        File poucoEspaco = new File(arquivo.getPath()) {
            @Override public long getUsableSpace() { return 1; }
        };
        assertThrows(DownloadApk.SemEspaco.class, () -> DownloadApk.receber(
            resposta(206, ETAG, "bytes 2-3/4", 2, FIM), poucoEspaco, ETAG, p -> fail()));
        assertArrayEquals(INICIO, Files.readAllBytes(arquivo.toPath()));
        assertEquals(ETAG, DownloadApk.identificador(arquivo));
        File espacoExato = new File(arquivo.getPath()) {
            @Override public long getUsableSpace() { return 2; }
        };
        DownloadApk.receber(resposta(206, ETAG, "bytes 2-3/4", 2, FIM), espacoExato, ETAG, p -> {});
        assertArrayEquals(new byte[] { 1, 2, 3, 4 }, Files.readAllBytes(arquivo.toPath()));
    }

    @Test
    public void aoIniciarPreservaVersoesFuturasEAoBaixarMantemSoOAlvo() throws IOException {
        File antiga = cache.newFile("android-v770.apk");
        File instalada = cache.newFile("android-v987.apk");
        File marcadorAntigo = cache.newFile("android-v987.parcial.apk.etag");
        File temporario = cache.newFile("baixando-123.apk");
        File intermediaria = cache.newFile("android-v993.apk");
        File outroParcial = cache.newFile("android-v997.parcial.apk");
        File outroMarcador = cache.newFile("android-v997.parcial.apk.etag");
        File alvo = cache.newFile("android-v1024.apk");
        File parcial = cache.newFile("android-v1024.parcial.apk");
        File marcador = cache.newFile("android-v1024.parcial.apk.etag");
        File alheio = cache.newFile("android-v770.txt");

        DownloadApk.limparCache(cache.getRoot(), 987, 0);
        for (File removido : Arrays.asList(antiga, instalada, marcadorAntigo, temporario)) {
            assertFalse(removido.getName(), removido.exists());
        }
        for (File mantido : Arrays.asList(intermediaria, outroParcial, outroMarcador, alvo, parcial, marcador, alheio)) {
            assertTrue(mantido.getName(), mantido.exists());
        }

        DownloadApk.limparCache(cache.getRoot(), 987, 1024);
        for (File removido : Arrays.asList(intermediaria, outroParcial, outroMarcador)) {
            assertFalse(removido.getName(), removido.exists());
        }
        for (File mantido : Arrays.asList(alvo, parcial, marcador, alheio)) {
            assertTrue(mantido.getName(), mantido.exists());
        }
    }
}
