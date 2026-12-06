# Pacote de entrega da P3

O arquivo a entregar é **EcoMap_P3_v1.0.zip**. Ao abri-lo, sem uma pasta intermediária, o professor deve encontrar:

```text
relatorio.pdf      Relatório acadêmico final diagramado
repositorio.txt    URL HTTPS do repositório GitHub
codigo/            Fontes, migrations, testes, documentação e configuração de exemplo
```

Este é um procedimento para a entrega futura. Não use um PDF provisório nem gere o ZIP definitivo enquanto houver pendências obrigatórias.

## 1. Selecionar a versão

Após a homologação, identifique o SHA completo do commit que contém o código, os documentos e as evidências aceitos. Confira a matriz RF01–RF23 e abra o PDF final: as telas e os resultados precisam corresponder a esse mesmo código. Verifique se a revisão de segredos abrangeu os arquivos **e o histórico** do repositório público; excluir um arquivo do ZIP não revoga uma credencial.

Os blocos abaixo são para **PowerShell no Windows**, com Git e `tar.exe`, na raiz do clone, em uma mesma sessão. `git status` mostra o que **não** entrará na exportação do commit (alterações locais e arquivos novos); resolva qualquer divergência de conteúdo antes de prosseguir. Nenhum comando abaixo inclui essas alterações, cria commit ou publica a versão.

```powershell
$ErrorActionPreference = 'Stop'
git status --short --branch
$revisao = (Read-Host 'SHA completo homologado').Trim()
if ($revisao -notmatch '^[0-9a-fA-F]{40}$') { throw 'Informe o SHA completo deste repositório.' }
git show --no-patch --oneline $revisao
if ($LASTEXITCODE -ne 0) { throw 'Revisão não encontrada.' }
$pdfFinal = Get-Item -LiteralPath (Read-Host 'Caminho completo do PDF final (sem aspas)')
if ($pdfFinal.Extension -ine '.pdf' -or $pdfFinal.Length -le 0) { throw 'PDF final ausente ou vazio.' }
```

## 2. Preparar uma cópia fora do clone

Exporte a árvore do commit, não a pasta de trabalho inteira. Assim, dependências instaladas, arquivos locais ignorados e a pasta Git não são copiados. A verificação de nomes abaixo também detecta alguns erros de inclusão em arquivos **versionados**; não substitui a revisão do conteúdo, especialmente configuração, exemplos e evidências.

```powershell
$arquivos = @(git -c core.quotepath=false ls-tree -r --name-only $revisao)
if ($LASTEXITCODE -ne 0) { throw 'Falha ao listar a revisão.' }
$proibidos = $arquivos | Where-Object {
    $_ -match '(^|/)(node_modules|\.git|coverage|test-results|playwright-report|\.vscode)(/|$)' -or
    ($_ -match '(^|/)\.env($|\.)' -and $_ -notmatch '(^|/)\.env\.example$') -or
    $_ -match '\.(log|tmp|zip|pem|pfx|key)$'
}
if ($proibidos) { throw "Revisar itens impróprios antes de exportar: $($proibidos -join ', ')" }

$preparo = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("EcoMap-P3-" + [guid]::NewGuid()))
$codigo = New-Item -ItemType Directory -Path (Join-Path $preparo.FullName 'codigo')
$fontesTar = Join-Path $preparo.FullName 'fontes.tar'
git archive --format=tar "--output=$fontesTar" $revisao
if ($LASTEXITCODE -ne 0) { throw 'Falha ao exportar a revisão.' }
tar.exe -xf $fontesTar -C $codigo.FullName
if ($LASTEXITCODE -ne 0) { throw 'Falha ao extrair os fontes.' }
$origemUrl = Join-Path $codigo.FullName 'repositorio.txt'
if ((Get-Content -Raw -LiteralPath $origemUrl).Trim() -cne 'https://github.com/andersoncarvalhal-eng/EcoMap') {
    throw 'O endereço do repositório não corresponde ao da missão.'
}
Copy-Item -LiteralPath $origemUrl -Destination (Join-Path $preparo.FullName 'repositorio.txt')
Copy-Item -LiteralPath $pdfFinal.FullName -Destination (Join-Path $preparo.FullName 'relatorio.pdf')
$preparo.FullName
```

Abra o PDF copiado. Confira em `codigo/` o README, o PRD final, a matriz, a declaração de IA, as evidências, os fontes do frontend e do backend, o lockfile e as migrations. Se algo faltar, não complete a pasta manualmente: selecione a revisão que contém a entrega homologada e repita o preparo.

## 3. Compactar e conferir (somente na entrega)

O comando usa uma lista explícita de três entradas: não inclui o TAR intermediário, a própria pasta de preparo nem o próprio ZIP.

```powershell
$pacote = Join-Path $preparo.FullName 'EcoMap_P3_v1.0.zip'
tar.exe -a -cf $pacote -C $preparo.FullName relatorio.pdf repositorio.txt codigo
if ($LASTEXITCODE -ne 0) { throw 'Falha na compactação.' }
$entradas = @(tar.exe -tf $pacote)
if ($LASTEXITCODE -ne 0) { throw 'ZIP ilegível.' }
$raizes = @($entradas | ForEach-Object { ($_ -split '/')[0] } | Sort-Object -Unique)
if (Compare-Object @('codigo', 'relatorio.pdf', 'repositorio.txt') $raizes) { throw 'Estrutura incorreta.' }
if ($entradas -notcontains 'codigo/README.md') { throw 'Fontes ausentes.' }
Get-FileHash -LiteralPath $pacote -Algorithm SHA256
```

Abra o ZIP e confira o PDF, o texto da URL e os arquivos em `codigo/`. Registre o SHA do commit e o SHA-256 do ZIP junto ao controle da entrega, **fora** do pacote. A tag anotada `v1.0` deve apontar para esse mesmo SHA; só após homologação e autorização expressa, crie-a com `git tag -a v1.0 <SHA-homologado> -m "Entrega final P3"`, confira com `git rev-list -n 1 v1.0` e publique apenas a tag com `git push origin refs/tags/v1.0`. Se a tag já existir, confira seu destino; não a mova nem use force push. Não é necessário fazer deploy para empacotar.
