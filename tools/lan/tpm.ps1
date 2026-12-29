# Chave de assinatura do usuario do Windows. Nunca exportar a parte privada.
param([ValidateSet('preparar','assinar','conferir')][string]$Acao = 'conferir')
$ErrorActionPreference = 'Stop'
$nome = 'Dungeon-Mundo-LAN-v1'
$provedor = [System.Security.Cryptography.CngProvider]::new('Microsoft Platform Crypto Provider')
if (-not [System.Security.Cryptography.CngKey]::Exists($nome, $provedor)) {
    if ($Acao -ne 'preparar') { throw 'Chave TPM ausente. Execute npm run lan:preparar neste PC.' }
    $op = [System.Security.Cryptography.CngKeyCreationParameters]::new()
    $op.Provider = $provedor
    $op.ExportPolicy = [System.Security.Cryptography.CngExportPolicies]::None
    $op.KeyUsage = [System.Security.Cryptography.CngKeyUsages]::Signing
    $op.Parameters.Add([System.Security.Cryptography.CngProperty]::new('Length', [BitConverter]::GetBytes([int]2048), [System.Security.Cryptography.CngPropertyOptions]::None))
    $key = [System.Security.Cryptography.CngKey]::Create([System.Security.Cryptography.CngAlgorithm]::Rsa, $nome, $op)
} else {
    $key = [System.Security.Cryptography.CngKey]::Open($nome, $provedor)
}
try {
    if ($key.Provider.Provider -ne $provedor.Provider -or [int]$key.ExportPolicy -ne 0 -or $key.KeySize -lt 2048) { throw 'Chave TPM invalida' }
    $rsa = [System.Security.Cryptography.RSACng]::new($key)
    $sha = [System.Security.Cryptography.HashAlgorithmName]::SHA256
    $pad = [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
    if ($Acao -eq 'assinar') {
        $dado = [Console]::ReadLine()
        if ($dado -cnotmatch '^Dungeon-LAN/1:[a-zA-Z0-9_-]{43}$') { throw 'Pedido invalido' }
        [Convert]::ToBase64String($rsa.SignData([Text.Encoding]::ASCII.GetBytes($dado), $sha, $pad))
    } else {
        $teste = [Guid]::NewGuid().ToByteArray()
        if (-not $rsa.VerifyData($teste,$rsa.SignData($teste,$sha,$pad),$sha,$pad)) { throw 'Assinatura recusada' }
        $pub = $rsa.ExportParameters($false)
        function ConvertTo-Base64Url([byte[]]$b) { [Convert]::ToBase64String($b).TrimEnd('=').Replace('+','-').Replace('/','_') }
        @{ kty='RSA'; n=(ConvertTo-Base64Url $pub.Modulus); e=(ConvertTo-Base64Url $pub.Exponent) } | ConvertTo-Json -Compress
    }
} finally {
    if ($rsa) { $rsa.Dispose() }
    $key.Dispose()
}
