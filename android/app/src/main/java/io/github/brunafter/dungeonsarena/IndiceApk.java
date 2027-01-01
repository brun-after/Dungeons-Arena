package io.github.brunafter.dungeonsarena;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.IntConsumer;
import java.util.zip.GZIPInputStream;

/** Índice do APK já assinado. Preserva até o alinhamento, os cabeçalhos ZIP e a assinatura da release. */
final class IndiceApk {
    private static final int MAX_LITERAIS = 8 * 1024 * 1024;
    private final List<Parte> partes = new ArrayList<>();
    final int tamanho;
    private final byte[] hash;
    private final byte[] rodape;

    interface Fonte {
        InputStream abrir(int inicio, int fim) throws IOException; // fim exclusivo
    }

    private static final class Parte {
        final int inicio;
        final byte[] cabecalho;
        final int tamanho;
        final ByteBuffer hash;

        Parte(int inicio, byte[] cabecalho, int tamanho, byte[] hash) {
            this.inicio = inicio;
            this.cabecalho = cabecalho;
            this.tamanho = tamanho;
            this.hash = ByteBuffer.wrap(hash);
        }

        int dados() { return inicio + cabecalho.length; }
        int fim() { return dados() + tamanho; }
    }

    static IndiceApk ler(InputStream entrada, int versao) throws IOException {
        try (DataInputStream dados = new DataInputStream(new BufferedInputStream(new GZIPInputStream(entrada)))) {
            return new IndiceApk(dados, versao);
        }
    }

    private IndiceApk(DataInputStream dados, int versao) throws IOException {
        if (dados.readInt() != 0x44444131 || dados.readInt() != versao || versao <= 0) throw new IOException();
        tamanho = dados.readInt();
        if (tamanho <= 0 || tamanho > DownloadApk.LIMITE) throw new IOException();
        hash = lerBytes(dados, 32);
        int quantidade = dados.readInt();
        if (quantidade <= 0 || quantidade > 30_000) throw new IOException();
        int cursor = 0;
        int restantes = MAX_LITERAIS;
        for (int i = 0; i < quantidade; i++) {
            int lacuna = dados.readInt();
            if (lacuna < 0 || lacuna > restantes || lacuna > tamanho - cursor) throw new IOException();
            restantes -= lacuna;
            byte[] cabecalho = lerBytes(dados, lacuna);
            int bytes = dados.readInt();
            if (bytes <= 0 || bytes > tamanho - cursor - lacuna) throw new IOException();
            partes.add(new Parte(cursor, cabecalho, bytes, lerBytes(dados, 32)));
            cursor += lacuna + bytes;
        }
        if (tamanho - cursor > restantes) throw new IOException();
        rodape = lerBytes(dados, tamanho - cursor);
        if (dados.read() != -1) throw new IOException();
    }

    private static byte[] lerBytes(DataInputStream entrada, int tamanho) throws IOException {
        byte[] bytes = new byte[tamanho];
        entrada.readFully(bytes);
        return bytes;
    }

    // Agrupa mudanças vizinhas. Uma requisição por arquivo custaria mais em latência que alguns KiB extras.
    private List<int[]> intervalos(Map<ByteBuffer, Parte> locais, int distancia) {
        List<int[]> rede = new ArrayList<>();
        int[] ultimo = null;
        for (int i = 0; i < partes.size(); i++) {
            Parte parte = partes.get(i);
            Parte local = locais.get(parte.hash);
            if (local != null && local.tamanho == parte.tamanho) continue;
            if (ultimo != null && parte.inicio - partes.get(ultimo[1]).fim() <= distancia) {
                ultimo[1] = i;
            } else {
                ultimo = new int[] { i, i };
                rede.add(ultimo);
            }
        }
        return rede;
    }

    private List<int[]> planejar(IndiceApk anterior, File instalado, Map<ByteBuffer, Parte> locais) {
        if (instalado.length() != anterior.tamanho) return null;
        for (Parte parte : anterior.partes) locais.put(parte.hash, parte);
        int distancia = 128 * 1024;
        List<int[]> rede = intervalos(locais, distancia);
        while (rede.size() > 64) rede = intervalos(locais, distancia *= 2);
        return restantes(rede, 0) >= tamanho * 0.8 ? null : rede;
    }

    private int restantes(List<int[]> rede, long parcial) {
        // A montagem descarta um parcial maior que o APK de destino.
        int salvo = parcial > tamanho ? 0 : (int) parcial;
        int bytes = 0;
        for (int[] faixa : rede) {
            int inicio = Math.max(salvo, partes.get(faixa[0]).inicio);
            bytes += Math.max(0, partes.get(faixa[1]).fim() - inicio);
        }
        return bytes;
    }

    int estimar(IndiceApk anterior, File instalado, File destino) throws DownloadApk.RequerCompleto {
        List<int[]> rede = planejar(anterior, instalado, new HashMap<>());
        if (rede == null) throw new DownloadApk.RequerCompleto();
        return restantes(rede, destino.length());
    }

    boolean montar(IndiceApk anterior, File instalado, File destino, Fonte fonte,
                   IntConsumer progresso, IntConsumer tamanhoRede) throws IOException {
        Map<ByteBuffer, Parte> locais = new HashMap<>();
        List<int[]> rede = planejar(anterior, instalado, locais);
        if (rede == null) return false;
        tamanhoRede.accept(restantes(rede, destino.length()));
        byte[] bloco = new byte[128 * 1024];
        try (RandomAccessFile base = new RandomAccessFile(instalado, "r");
             RandomAccessFile saida = new RandomAccessFile(destino, "rw")) {
            if (saida.length() > tamanho) saida.setLength(0);
            long livre = destino.getUsableSpace();
            if (livre > 0 && livre < tamanho - saida.length()) throw new DownloadApk.SemEspaco();
            // Após interrupção, completa só o sufixo. O hash do APK inteiro também cobre o prefixo recuperado.
            int proxima = 0;
            int percentual = -1;
            for (int i = 0; i < partes.size(); i++) {
                if (Thread.currentThread().isInterrupted()) throw new IOException();
                Parte parte = partes.get(i);
                if (proxima < rede.size() && rede.get(proxima)[0] == i) {
                    i = rede.get(proxima++)[1];
                    int fim = partes.get(i).fim();
                    int inicio = Math.max(parte.inicio, (int) saida.length());
                    if (inicio < fim) {
                        saida.seek(inicio);
                        try (InputStream entrada = fonte.abrir(inicio, fim)) {
                            for (int falta = fim - inicio; falta > 0;) {
                                int n = entrada.read(bloco, 0, Math.min(falta, bloco.length));
                                if (n <= 0 || Thread.currentThread().isInterrupted()) throw new IOException();
                                saida.write(bloco, 0, n);
                                falta -= n;
                            }
                        }
                    }
                } else if (saida.length() < parte.fim()) {
                    saida.seek(parte.inicio);
                    saida.write(parte.cabecalho);
                    base.seek(locais.get(parte.hash).dados());
                    for (int falta = parte.tamanho; falta > 0;) {
                        int n = Math.min(falta, bloco.length);
                        base.readFully(bloco, 0, n);
                        saida.write(bloco, 0, n);
                        falta -= n;
                    }
                }
                int atual = (int) (saida.length() * 99 / tamanho);
                if (atual != percentual) progresso.accept(atual);
                percentual = atual;
            }
            saida.seek(tamanho - rodape.length);
            saida.write(rodape);
        }
        if (!conferir(destino, bloco)) {
            destino.delete();
            return false;
        }
        progresso.accept(100);
        return true;
    }

    private boolean conferir(File arquivo, byte[] bloco) throws IOException {
        try (InputStream entrada = new FileInputStream(arquivo)) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            int n;
            while ((n = entrada.read(bloco)) != -1) {
                if (Thread.currentThread().isInterrupted()) throw new IOException();
                digest.update(bloco, 0, n);
            }
            return MessageDigest.isEqual(hash, digest.digest());
        } catch (NoSuchAlgorithmException impossivel) {
            throw new AssertionError(impossivel);
        }
    }
}
