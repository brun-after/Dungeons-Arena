package io.github.brunafter.dungeonsarena;

import static org.junit.Assert.assertEquals;
import android.content.pm.PackageInstaller;
import org.junit.Test;

public class InstalacaoApkTest {
    @Test
    public void distingueCancelamentoDeBloqueioDaVerificacaoDoAndroid() {
        assertEquals("CANCELADO", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_ABORTED, false));
        assertEquals("BLOQUEADO", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_ABORTED, true));
        assertEquals("BLOQUEADO", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_BLOCKED, false));
    }

    @Test
    public void conflitoNaoPresumeAssinaturaDiferenteENemTodaFalhaSignificaApkInvalido() {
        assertEquals("CONFLITO", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_CONFLICT, false));
        assertEquals("INCOMPATIVEL", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_INCOMPATIBLE, false));
        assertEquals("INVALIDO", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_INVALID, false));
        assertEquals("ESPACO", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_STORAGE, false));
        assertEquals("INSTALADOR", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE, false));
        assertEquals("INSTALADOR", InstalacaoApk.codigoDeFalha(PackageInstaller.STATUS_FAILURE_TIMEOUT, false));
    }
}
