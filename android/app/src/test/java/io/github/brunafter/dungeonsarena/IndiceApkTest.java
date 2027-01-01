package io.github.brunafter.dungeonsarena;

import static org.junit.Assert.*;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.zip.GZIPOutputStream;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class IndiceApkTest {
    @Rule public TemporaryFolder cache = new TemporaryFolder();

    private static byte[] bloco(int tamanho, int valor) {
        byte[] b = new byte[tamanho];
        Arrays.fill(b, (byte) valor);
        return b;
    }

    private static void cabecalho(DataOutputStream out, int versao, int tamanho, byte[] hash, int partes)
        throws IOException {
        out.writeBytes("DDA1");
        out.writeInt(versao);
        out.writeInt(tamanho);
        out.write(hash);
        out.writeInt(partes);
    }

    private static IndiceApk ler(byte[] gzip, int versao) throws IOException {
        return IndiceApk.ler(new ByteArrayInputStream(gzip), versao);
    }

    // Monta os bytes de referência separadamente do índice: as lacunas variam por versão,
    // assim como a posição e a ordem dos arquivos reaproveitáveis.
    private static final class Amostra {
        final int versao;
        final int[] inicio, fim;
        final byte[] apk, gzip;

        Amostra(int versao, byte[]... dados) throws Exception {
            this.versao = versao;
            inicio = new int[dados.length];
            fim = new int[dados.length];
            ByteArrayOutputStream arquivo = new ByteArrayOutputStream();
            for (int i = 0; i < dados.length; i++) {
                arquivo.write(bloco(versao % 11 + i + 1, versao + i));
                inicio[i] = arquivo.size();
                arquivo.write(dados[i]);
                fim[i] = arquivo.size();
            }
            arquivo.write(bloco(31, versao));
            apk = arquivo.toByteArray();
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (DataOutputStream out = new DataOutputStream(new GZIPOutputStream(bytes))) {
                cabecalho(out, versao, apk.length, sha.digest(apk), dados.length);
                int pos = 0;
                for (int i = 0; i < dados.length; i++) {
                    out.writeInt(inicio[i] - pos);
                    out.write(apk, pos, inicio[i] - pos);
                    out.writeInt(dados[i].length);
                    out.write(sha.digest(dados[i]));
                    pos = fim[i];
                }
                out.write(apk, pos, apk.length - pos);
            }
            gzip = bytes.toByteArray();
        }

        IndiceApk indice() throws IOException { return ler(gzip, versao); }

        ByteArrayInputStream faixa(int de, int ate) {
            assertTrue(de >= 0 && de < ate && ate <= apk.length);
            return new ByteArrayInputStream(apk, de, ate - de);
        }
    }

    private File gravar(byte[] dados) throws IOException {
        File arquivo = cache.newFile();
        Files.write(arquivo.toPath(), dados);
        return arquivo;
    }

    @Test
    public void pulaVersoesReordenaBlocosEAgrupaSomenteIntervalosProximos() throws Exception {
        byte[] a = bloco(256 * 1024, 1), b = bloco(256 * 1024, 2), c = bloco(256 * 1024, 3);
        byte[] pequeno = bloco(4096, 4);
        Amostra base = new Amostra(770, a, b, pequeno, c);
        Amostra alvo = new Amostra(1068, c, bloco(17, 5), pequeno, bloco(23, 6), a, bloco(41, 7), b);
        File instalado = gravar(base.apk), destino = cache.newFile();
        List<Integer> limites = new ArrayList<>(), progresso = new ArrayList<>(), tamanho = new ArrayList<>();
        int previa = alvo.indice().estimar(base.indice(), instalado, destino);
        assertEquals(0, destino.length());
        assertTrue(alvo.indice().montar(base.indice(), instalado, destino, (de, ate) -> {
            limites.add(de);
            limites.add(ate);
            return alvo.faixa(de, ate);
        }, progresso::add, tamanho::add));
        // A faixa traz também o cabeçalho do primeiro arquivo alterado.
        assertEquals(Arrays.asList(alvo.fim[0], alvo.fim[3], alvo.fim[4], alvo.fim[5]), limites);
        assertEquals(Arrays.asList(alvo.fim[3] - alvo.fim[0] + alvo.fim[5] - alvo.fim[4]), tamanho);
        assertEquals(Arrays.asList(previa), tamanho);
        assertEquals(0, alvo.indice().estimar(base.indice(), instalado, destino));
        assertEquals(Integer.valueOf(100), progresso.get(progresso.size() - 1));
        assertArrayEquals(alvo.apk, Files.readAllBytes(destino.toPath()));
        assertArrayEquals(base.apk, Files.readAllBytes(instalado.toPath()));
    }

    @Test
    public void semEconomiaOuBaseDeOutroTamanhoPedeDownloadCompletoSemAbrirFaixas() throws Exception {
        byte[] a = bloco(256 * 1024, 1);
        Amostra base = new Amostra(770, a);
        Amostra semReuso = new Amostra(1068, bloco(256 * 1024, 2));
        assertThrows(DownloadApk.RequerCompleto.class,
            () -> semReuso.indice().estimar(base.indice(), gravar(base.apk), cache.newFile()));
        Amostra comReuso = new Amostra(1068, a, bloco(15, 3));
        IndiceApk.Fonte nenhuma = (de, ate) -> { throw new AssertionError("Faixa inesperada"); };
        assertFalse(semReuso.indice().montar(base.indice(), gravar(base.apk), cache.newFile(), nenhuma, p -> {}, n -> {}));
        File truncado = gravar(Arrays.copyOf(base.apk, base.apk.length - 1));
        assertFalse(comReuso.indice().montar(base.indice(), truncado, cache.newFile(), nenhuma, p -> {}, n -> {}));
    }

    @Test
    public void naoAceitaBytesAlteradosNaBaseNemNaRedeMesmoComOTamanhoCerto() throws Exception {
        byte[] a = bloco(256 * 1024, 1);
        Amostra base = new Amostra(770, a);
        Amostra alvo = new Amostra(1068, bloco(1024, 2), a);
        byte[] adulterado = base.apk.clone();
        adulterado[base.inicio[0]] ^= 1;
        assertFalse(alvo.indice().montar(base.indice(), gravar(adulterado), cache.newFile(), alvo::faixa, p -> {}, n -> {}));
        alvo.apk[alvo.inicio[0]] ^= 1;
        assertFalse(alvo.indice().montar(base.indice(), gravar(base.apk), cache.newFile(), alvo::faixa, p -> {}, n -> {}));
    }

    @Test
    public void faixaInterrompidaSinalizaErroDeRedeERetomaDoPrimeiroByteAusente() throws Exception {
        byte[] a = bloco(256 * 1024, 1);
        Amostra base = new Amostra(770, a);
        Amostra alvo = new Amostra(1068, a, bloco(257, 2));
        File instalado = gravar(base.apk), destino = cache.newFile();
        IndiceApk anterior = base.indice(), novo = alvo.indice();
        assertThrows(IOException.class, () -> novo.montar(anterior, instalado, destino,
            (de, ate) -> alvo.faixa(de, ate - 1), p -> {}, n -> {}));
        assertEquals(alvo.fim[1] - 1, destino.length());
        assertEquals(1, novo.estimar(anterior, instalado, destino));
        List<Integer> tamanho = new ArrayList<>();
        assertTrue(novo.montar(anterior, instalado, destino, (de, ate) -> {
            assertEquals(alvo.fim[1] - 1, de);
            assertEquals(alvo.fim[1], ate);
            return alvo.faixa(de, ate);
        }, p -> {}, tamanho::add));
        assertEquals(Arrays.asList(1), tamanho);
        assertArrayEquals(alvo.apk, Files.readAllBytes(destino.toPath()));
    }

    @Test
    public void rejeitaVersaoDiferenteEIndiceTruncado() throws Exception {
        Amostra alvo = new Amostra(1068, bloco(1024, 1));
        assertThrows(IOException.class, () -> ler(alvo.gzip, 1066));
        assertThrows(IOException.class, () -> ler(Arrays.copyOf(alvo.gzip, alvo.gzip.length / 2), 1068));
    }

    // Declara o tamanho de cada payload sem alocar o APK. Os literais ficam compactados.
    private static byte[] indiceSintetico(int partes, int tamanho, int lacuna, int rodape) throws IOException {
        byte[] hash = new byte[32], zeros = new byte[8192];
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(new GZIPOutputStream(bytes))) {
            cabecalho(out, 1068, tamanho * partes + lacuna + rodape, hash, partes);
            for (int i = 0; i < partes; i++) {
                out.writeInt(i == 0 ? lacuna : 0);
                if (i == 0) out.write(zeros, 0, lacuna);
                out.writeInt(tamanho);
                out.write(hash);
            }
            for (int i = 0; i < rodape; i += zeros.length) out.write(zeros, 0, Math.min(zeros.length, rodape - i));
        }
        return bytes.toByteArray();
    }

    @Test
    public void limitaTamanhoDoApkNumeroDePartesESomaDeLacunasERodape() {
        assertThrows(IOException.class, () -> ler(indiceSintetico(1, 768 * 1024 * 1024, 1, 0), 1068));
        assertThrows(IOException.class, () -> ler(indiceSintetico(30_001, 32, 0, 10), 1068));
        assertThrows(IOException.class, () -> ler(indiceSintetico(1, 32, 1, 8 * 1024 * 1024), 1068));
    }
}
