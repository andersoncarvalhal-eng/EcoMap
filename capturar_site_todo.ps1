$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path '.\e2e\browser-public.mjs') -or !(Test-Path '.\e2e\browser-admin.mjs')) { throw 'Extraia o ZIP na raiz do EcoMap.' }
if (!(Test-Path '.\.env.e2e')) { throw 'Arquivo .env.e2e ausente. Configure ADMIN_EMAIL e ADMIN_PASSWORD do administrador LOCAL de teste antes de continuar.' }
if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js nao encontrado.' }
if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'npm nao encontrado.' }
if (!(Test-Path '.\e2e\node_modules\@playwright\test')) {
    npm.cmd ci --prefix e2e
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependencias.' }
}
if (!$env:E2E_CHROMIUM) {
    Push-Location '.\e2e'
    try {
        npx.cmd playwright install chromium
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar Chromium.' }
    } finally { Pop-Location }
}
try {
    Invoke-WebRequest -Uri 'http://127.0.0.1:5500' -UseBasicParsing -TimeoutSec 15 | Out-Null
    Invoke-RestMethod -Uri 'http://localhost:10000/api/v1/ecopontos' -TimeoutSec 15 | Out-Null
} catch { throw 'Frontend local (5500) ou API local (10000) indisponivel. Inicie ambos antes de continuar.' }
Write-Host 'ATENCAO: os testes criam e modificam dados. Use SOMENTE o banco local de testes.'
if ((Read-Host 'Confirma que a API local utiliza um banco de testes? Digite SIM') -ne 'SIM') { throw 'Execucao cancelada.' }
$evidence = Join-Path $PSScriptRoot 'docs\evidencias'
New-Item -ItemType Directory -Path $evidence -Force | Out-Null
$old = @(Get-ChildItem -LiteralPath $evidence -Filter '*.png' -File)
if ($old.Count -gt 0) {
    $backup = Join-Path ([IO.Path]::GetTempPath()) ('EcoMap-capturas-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $backup | Out-Null
    $old | Move-Item -Destination $backup
    Write-Host "Capturas anteriores preservadas em: $backup"
}
Write-Host '=== TELAS PUBLICAS, CONTA, MOBILE, TABLET E TECLADO ==='
node e2e/browser-public.mjs
$publicResult = $LASTEXITCODE
Write-Host '=== ADMINISTRACAO E NOTICIAS ==='
node --env-file=.env.e2e e2e/browser-admin.mjs todos
$adminResult = $LASTEXITCODE
$files = @(Get-ChildItem -LiteralPath $evidence -Filter '*.png' -File | Sort-Object Name)
$files | Format-Table Name, LastWriteTime
$missing = @(1..37 | Where-Object { $prefix = '{0:D2}-' -f $_; !($files | Where-Object { $_.Name.StartsWith($prefix) }) })
Write-Host "Total de PNGs: $($files.Count)"
if ($files.Count -gt 0) {
    Compress-Archive -Path ($files | ForEach-Object { $_.FullName }) -DestinationPath (Join-Path $PSScriptRoot 'novas_telas.zip') -Force
    Write-Host 'ZIP criado: novas_telas.zip'
}
if ($missing.Count -gt 0) { Write-Warning ('Capturas ausentes: ' + ($missing -join ', ')) }
if ($publicResult -ne 0 -or $adminResult -ne 0 -or $missing.Count -gt 0) { throw 'Existem falhas ou capturas ausentes. Confira o terminal, docs/NAVEGADOR.md e o relatorio administrativo antes de usar as imagens.' }
Write-Host 'Capturas geradas e testes de navegador concluidos.'
