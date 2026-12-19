package io.github.brunafter.dungeonsarena;

import static org.junit.Assert.*;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class DownloadApkTest {
    private static final String ORIGEM = "https://release-assets.githubusercontent.com";
    private static final String CAMINHO = "/github-production-release-asset/123/aaaa-1111";

    @Test
    public void enderecoSoDependeDaVersao() throws IOException {
        assertEquals("https://github.com/brun-after/Dungeons-Arena/releases/download/android-v42/dungeons-arena.apk",
            DownloadApk.endereco(42).toString());
        assertThrows(IOException.class, () -> DownloadApk.endereco(0));
        assertThrows(IOException.class, () -> DownloadApk.endereco(-1));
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
        DownloadApk.copiar(new ByteArrayInputStream(dados), saida, dados.length, progresso::add);
        assertArrayEquals(dados, saida.toByteArray());
        assertEquals(Arrays.asList(50, 100), progresso);
        saida.reset();
        DownloadApk.copiar(new ByteArrayInputStream(dados), saida, -1, p -> fail());
        assertArrayEquals(dados, saida.toByteArray());
    }

    @Test
    public void rejeitaTransferenciaVaziaIncompletaOuGrandeDemais() {
        for (long tamanho : new long[] { 0, 1, 3, Long.MAX_VALUE }) {
            assertThrows(IOException.class, () -> DownloadApk.copiar(
                new ByteArrayInputStream(new byte[2]), new ByteArrayOutputStream(), tamanho, p -> {}));
        }
        assertThrows(IOException.class, () -> DownloadApk.copiar(
            new ByteArrayInputStream(new byte[0]), new ByteArrayOutputStream(), -1, p -> {}));
    }
}
