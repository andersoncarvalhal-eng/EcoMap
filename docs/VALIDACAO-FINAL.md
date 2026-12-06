# Validação final da P3 — EcoMap São Luís

Ambiente local em 06/12/2026. Base: `66e7d1a`, branch `entrega/p3-finalizacao`; nenhum teste usa o PostgreSQL da produção. Dados fictícios. Esta matriz registra observações da revisão local, não atribui nota nem publica a v1.0.

## Método e reprodução

- Node 26.13.1, npm 11.20.0; `npm ci` em backend. O teste `npm test` verifica o contrato HTTP com dependências simuladas (e saúde sem banco no ambiente). Linha de base: 60 executados e aprovados.
- PostgreSQL 19 local, porta 55432 restrita a loopback, bases distintas `ecomap_dev` e `ecomap_test`, migrations 001–003 incluindo seed. `/api/v1/health` retornou `database: connected`.
- Dentro de backend: `node --env-file=.env.test --test integration/postgres.mjs`. A [suíte de integração](../backend/integration/postgres.mjs) abre Express em porta efêmera, cria um esquema exclusivo no banco local de teste, aplica as migrations, opera via HTTP e consulta persistência. Último ensaio: **9 cenários + 1 agrupador = 10 aprovados, 0 reprovados**. A expiração do JWT e a indisponibilidade do pool são induzidas deliberadamente; não se interrompe o banco compartilhado.
- Testes de navegador: [público e conta](NAVEGADOR.md) e [administração e notícias](NAVEGADOR-ADMIN.md). As tabelas de cada roteiro distinguem a ação executada, a asserção e a captura. Uma captura isolada não comprova persistência.

## Matriz RF01–RF23

Os 23 RFs passaram nos cenários locais indicados. As figuras mostram a interface; as asserções nos roteiros verificam as mudanças. Permissões e coordenadas fornecidas pelo Playwright não são um teste de GPS físico. Campos de texto/credenciais não se aplicam a abas informativas. Erro da API não é contado como lista vazia.

| RF | Funcionalidade | Critério de aceite | Procedimento | Esperado | Obtido | Status | Figuras |
|---|---|---|---|---|---|---|---|
| RF01 | Cadastrar ecoponto | Validar nome, coordenadas, horário e materiais; gravar como ADMIN | POST vazio, latitude 91, COMUM e ADMIN; consultar ID | 400, 400, 403, 201; GET devolve o mesmo nome | PostgreSQL confirmou códigos e leitura | Aprovado no cenário local | [23](evidencias/23-cadastro-ecoponto.png) |
| RF02 | Editar ecoponto | Persistir a alteração no mesmo ID | PUT e busca administrativa posterior | Nome revisado aparece para o mesmo ID | ID encontrado pelo novo nome | Aprovado no cenário local | [24](evidencias/24-edicao-ecoponto.png) |
| RF03 | Inativar/reativar | Ocultar sem apagar e permitir reativação | DELETE, GET público, PATCH reativar e GET | 200, 404, 200, 200 | Sequência confirmada | Aprovado no cenário local | [25](evidencias/25-inativacao-ecoponto.png) |
| RF04 | Mapa e lista | Consultar endereço e horário, inclusive sem cartografia | Abrir marcador e consultar lista textual; induzir falha no mapa | Detalhes continuam acessíveis com dados disponíveis | API devolveu detalhes do ponto | Aprovado no cenário local | [01](evidencias/01-mapa.png), [06](evidencias/06-detalhes.png) |
| RF05 | Criar notícia | ADMIN publica título, resumo e URL válidos | POST vazio, URL file, título longo, COMUM e criação válida | Rejeitar entradas inválidas; 201 e data válida para ADMIN | 400/403 e publicação confirmados | Aprovado no cenário local | [31](evidencias/31-cadastro-noticia.png) |
| RF06 | Editar/remover notícia | Alterar, cancelar ou confirmar remoção | PUT, consultar, cancelar/confirmar exclusão; observar tabela | Edição visível; remoção oculta sem apagar | Título atualizado; ativo=false e segunda remoção 404 | Aprovado no cenário local | [32](evidencias/32-edicao-noticia.png), [33](evidencias/33-remocao-noticia.png) |
| RF07 | Notícias públicas | Publicações ativas com imagem, resumo e data | Consultar antes/depois de publicar e remover; observar falha de imagem/API | Lista vazia distinta de erro e atualização visível | Lista vazia, publicada e vazia novamente; indisponibilidade devolveu 503 | Aprovado no cenário local | [29](evidencias/29-noticias-publicas.png), [30](evidencias/30-noticias-vazias.png) |
| RF08 | Cadastro | Registrar usuário comum com dados válidos e rejeitar duplicidade | Enviar formulário inválido, cadastrar e repetir | 400, 201, 409; sem promover administrador | Confirmado com índice único real | Aprovado no cenário local | [12](evidencias/12-cadastro.png), [14](evidencias/14-validacao.png) |
| RF09 | Busca administrativa | Buscar ponto por nome ou endereço | Consultar /admin/ecopontos?busca com nome e endereço | Somente ponto correspondente retorna | Ambas as consultas retornaram o ID esperado | Aprovado no cenário local | [22](evidencias/22-listagem-ecopontos.png) |
| RF10 | Filtro de materiais | Exibir apenas ecopontos compatíveis | Selecionar material; consultar /ecopontos?material=poda | Todo resultado aceita o material | Resultados SQL conferidos individualmente | Aprovado no cenário local | [02](evidencias/02-filtro.png), [03](evidencias/03-legenda.png) |
| RF11 | Geolocalização | Escolher ponto mais próximo, tratar recusa | Conceder coordenada conhecida no navegador; repetir sem permissão | Ponto correto no primeiro caso e alternativa de consulta no segundo | Ver ensaio do navegador; posição fornecida pelo Playwright | Aprovado no cenário local | [04](evidencias/04-geolocalizacao.png), [05](evidencias/05-geolocalizacao-negada.png) |
| RF12 | Rota | Abrir destino do ecoponto correto | Inspecionar e acionar link de rota a partir do detalhe | Google Maps recebe latitude e longitude do ponto | Validação limitada à transferência do destino; não ao itinerário externo | Aprovado no cenário local | [07](evidencias/07-rota.png) |
| RF13 | Avaliações | Receber nota 1–5, com comentário opcional, apenas autenticado | POST anônimo, nota 6, nota válida; comparar visão pública | 401, 400, 201; publicação só após moderação | Códigos e visibilidade confirmados | Aprovado no cenário local | [08](evidencias/08-avaliacoes-visitante.png), [09](evidencias/09-envio-avaliacao.png) |
| RF14 | Favoritos | Adicionar, consultar e remover na conta | GET vazio, POST, novo GET por ID, DELETE e GET | Item persiste até remoção; lista volta a vazia | Sequência confirmada | Aprovado no cenário local | [19](evidencias/19-favoritos.png), [20](evidencias/20-favoritos-vazios.png) |
| RF15 | Perfil | Atualizar nome, rejeitando vazio | PATCH vazio, PATCH válido e GET /me/perfil | 400; nome alterado persistente | Leitura independente confirmou nome | Aprovado no cenário local | [16](evidencias/16-perfil.png) |
| RF16 | Senha | Exigir senha atual; atualizar credencial | PATCH atual incorreta, PATCH correto; login antigo/novo | 401, 200, 401, 200 | Nova senha funcionou; antiga recusada | Aprovado no cenário local | [17](evidencias/17-alteracao-senha.png) |
| RF17 | Histórico | Listar as próprias avaliações e situação | POST avaliação e GET /me/avaliacoes | Item pendente visível na conta | Histórico retornou PENDENTE | Aprovado no cenário local | [18](evidencias/18-historico-avaliacoes.png) |
| RF18 | Dashboard | Mostrar indicadores ao ADMIN | Solicitar como COMUM e ADMIN; comparar contagem conhecida | 403 ou 200 e total correto de usuários | Total 2 na base isolada de integração | Aprovado no cenário local | [21](evidencias/21-dashboard.png) |
| RF19 | Usuários | Filtrar e alterar situação respeitando permissões | Pesquisar nome/tipo, inativar; testar /me e reativar | Único usuário correspondente; inativo recebe 401 | Busca, bloqueio e reativação confirmados | Aprovado no cenário local | [26](evidencias/26-usuarios.png) |
| RF20 | Moderar notas | Aprovar/rejeitar sem aprovar automaticamente o texto | Aprovar nota pendente e consultar avaliações públicas | Nota visível, texto ainda ausente | Comportamento confirmado | Aprovado no cenário local | [27](evidencias/27-moderacao-avaliacoes.png) |
| RF21 | Moderar comentários | Controlar a publicação e exclusão lógica de comentários | Aprovar texto e consultar; excluir e consultar novamente | Texto aparece e depois deixa de ser público | Nota preservada sem texto após a exclusão | Aprovado no cenário local | [28](evidencias/28-moderacao-comentarios.png) |
| RF22 | Informações sobre resíduos | Oferecer conteúdo educativo sem login e por teclado | Abrir Sobre e ler orientações na tela | Informações acessíveis sem sessão | Ver ensaio do navegador | Aprovado no cenário local | [10](evidencias/10-sobre.png) |
| RF23 | Login, sessão e saída | Autenticar, restaurar, expirar e encerrar acesso | Login inválido/válido, /me com JWT expirado; logout na tela | 401 para inválido/expirado; 200 para sessão ativa; tela pública após sair | API confirmou identidade e rejeitou JWT expirado | Aprovado no cenário local | [11](evidencias/11-login.png), [13](evidencias/13-login-invalido.png), [15](evidencias/15-resumo-conta.png) |

## Segurança

O Gitleaks também examinou a cópia dos arquivos textuais candidatos à entrega (versionados e novos, sem os ignorados), sem achados. A auditoria npm dos pacotes do navegador também não relatou vulnerabilidades conhecidas.

- Gitleaks 8.30.1, binário com checksum conferido: `gitleaks git --redact --log-opts=--all .` informou **109 commits examinados e nenhum achado**. Busca complementar em 135 blobs textuais históricos por URLs PostgreSQL com senha, chaves privadas e tokens conhecidos: zero candidatos não ilustrativos. Limite: padrões automáticos não provam ausência absoluta, nem cobrem revisões que não estão no clone.
- `git check-ignore` confirmou que os arquivos locais de ambiente do backend e as credenciais fictícias de E2E não são versionados. Não houve reescrita de histórico.
- `npm audit` no backend retornou **0 vulnerabilidades conhecidas**. Senhas usam scrypt com salt; JWT HS256 tem emissor, audiência e expiração, e cada operação privada consulta a conta ativa no banco. A troca de senha usa atualização condicional para não sobrescrever outra troca concorrente. A API recusa origem não autorizada; entradas de dados são vinculadas por parâmetros SQL.
- Notícias aceitam URL HTTP(S) sem credenciais; não há download da imagem pelo servidor. O conteúdo público é renderizado como texto. Falhas induzidas do pool retornaram erro genérico ao cliente em vez de SQL, pilha ou confirmação de sucesso.

## Limites da homologação

### Resultado da última rodada em cada camada

| Camada | Executados | Aprovados | Reprovados |
|---|---:|---:|---:|
| Contratos HTTP e regras, suíte Node original | 60 | 60 | 0 |
| Integração com PostgreSQL, excluindo o agrupador do runner | 9 | 9 | 0 |
| Navegador público e conta, incluindo verificações axe | 33 | 33 | 0 |
| Navegador administrativo e notícias, incluindo verificações axe | 25 | 25 | 0 |
| [Teclado e layout](../e2e/layout-keyboard.mjs), excluindo o agrupador | 3 | 3 | 0 |
| **Total de casos/verificações finais** | **130** | **130** | **0** |

**Reexecução de 06/12/2026.** A rodada pública iniciada às 18:12 UTC e a rodada administrativa regeneraram as 37 capturas. A API local informou `database: connected`. A repetição das cinco camadas confirmou os totais acima, sem somar tentativas nem contar os dois agrupadores do executor Node como casos adicionais. A mensagem de pool encerrado na integração pertence ao cenário de indisponibilidade induzida, que passou.

Na mesma conferência, os 33 arquivos JavaScript passaram em `node --check`, não foram encontrados destinos locais ausentes nos links Markdown examinados e `npm audit` retornou zero vulnerabilidades conhecidas tanto no backend quanto nas dependências dos ensaios de navegador. O Gitleaks não apontou segredos nos 109 commits locais nem nos arquivos textuais da árvore de entrega, incluindo os ainda não versionados.

**Acessibilidade.** Sem violações automáticas nas telas e regras axe registradas nos dois relatórios de navegador. Na amostra manual de estilos computados no Chromium, a razão WCAG entre texto e fundo foi 7,61:1 para o título, 6,25:1 para o subtítulo, 6,72:1 para a aba ativa, 8,01:1 no rótulo de e-mail, 13,03:1 no campo e 7,68:1 no botão de login. A medição usa luminância relativa sRGB. Não é uma certificação de todos os possíveis pares de cor ou uma avaliação com usuários de leitor de tela.

**Layout e teclado.** As capturas incluem celular 390×844, tablet 820×1180 e desktop 1440×900. O ensaio complementar usou Tab/Enter, não cliques, para acessar a lista quando os tiles falharam, notícias, conta, painel (cinco seções) e saída, a 360, 768 e 1280 px. Validou ausência de overflow horizontal na página e nos controles ativos examinados. Foram produzidos 37 PNGs: 01–36 solicitados e 37–tablet.

**Falhas encontradas e reexecução.** Na primeira rodada pública, 11 de 32 verificações falharam; entre as causas estavam seletores ambíguos após a introdução da lista, a região Sobre sem foco e expectativas de mensagens. No administrativo, uma asserção esperava que um comentário excluído continuasse na fila, contrariando a regra preexistente. A suíte agora verifica ausência na fila e no público, e a integração confirma que a linha continua no PostgreSQL com `ativo=false`. O complemento de teclado identificou controles de conta fora da largura e uma reinicialização tardia da gaveta móvel; passou após correção da quebra de linha e da inicialização. Os totais acima são das reexecuções finais, não a soma de tentativas.

Não houve teste de produção, simulação de carga de usuários reais nem confirmação municipal dos endereços e horários. Aprovação humana, diagramação final do PDF, tag e ZIP não fazem parte da contagem de testes.

## Inventário da revisão local

**Rodada de publicação (06/12/2026).** O PostgreSQL de produção foi consultado em transação somente leitura: os três arquivos SQL versionados (001–003) correspondem aos três registros de `schema_migrations`, com checksums históricos de um checkout CRLF. Nenhuma migration nova foi necessária ou executada em produção. O migrador agora reconhece LF e CRLF sem atualizar registros históricos; conteúdo SQL diferente continua sendo rejeitado. Na rodada de publicação passaram 61 testes Node (incluindo a nova regressão), 9 cenários de integração, 33 verificações públicas, 25 administrativas e 3 de teclado: **131/131**, sem contar agrupadores. Os totais anteriores descrevem a rodada de homologação.

- 12 arquivos versionados modificados: [.github/workflows/testes.yml](../.github/workflows/testes.yml), [README.md](../README.md), [backend/.env.example](../backend/.env.example), [backend/src/app.js](../backend/src/app.js), [backend/src/routes/account.routes.js](../backend/src/routes/account.routes.js), [backend/src/routes/reviews.routes.js](../backend/src/routes/reviews.routes.js), [frontend/account.js](../frontend/account.js), [frontend/admin.js](../frontend/admin.js), [frontend/auth.js](../frontend/auth.js), [frontend/index.html](../frontend/index.html), [frontend/polimento-profissional.css](../frontend/polimento-profissional.css), [frontend/script.js](../frontend/script.js).
- Novos documentos, rotas, testes e recursos: [backend/integration/postgres.mjs](../backend/integration/postgres.mjs), [backend/src/routes/noticias.routes.js](../backend/src/routes/noticias.routes.js), [docs/AUDITORIA-INICIAL.md](../docs/AUDITORIA-INICIAL.md), [docs/NAVEGADOR-ADMIN.md](../docs/NAVEGADOR-ADMIN.md), [docs/NAVEGADOR.md](../docs/NAVEGADOR.md), [docs/PACOTE-P3.md](../docs/PACOTE-P3.md), [docs/PRD-FINAL.md](../docs/PRD-FINAL.md), [docs/RELATORIO-FINAL.md](../docs/RELATORIO-FINAL.md), [docs/USO-DE-IA.md](../docs/USO-DE-IA.md), [docs/VALIDACAO-FINAL.md](../docs/VALIDACAO-FINAL.md), [e2e/browser-admin.mjs](../e2e/browser-admin.mjs), [e2e/browser-public.mjs](../e2e/browser-public.mjs), [e2e/layout-keyboard.mjs](../e2e/layout-keyboard.mjs), [e2e/package-lock.json](../e2e/package-lock.json), [e2e/package.json](../e2e/package.json), [frontend/noticias.css](../frontend/noticias.css), [frontend/noticias.js](../frontend/noticias.js), [repositorio.txt](../repositorio.txt).
- Mais 37 imagens em [evidencias/](evidencias/); o [relatório](RELATORIO-FINAL.md) associa cada figura ao código e ao requisito.
- Git: alterações não commitadas na branch `entrega/p3-finalizacao`; sem push, tag, ZIP ou deploy. Configurações e credenciais dos dois bancos locais não fazem parte da entrega. Uma segunda execução do migrador em cada banco confirmou 001–003 já aplicadas, sem reaplicar o seed.
- Conferência final de autorização: as 28 rotas privadas verificadas rejeitaram tanto requisições anônimas quanto JWT expirado; nas 18 administrativas o perfil comum recebeu 403. As operações foram executadas no esquema exclusivo da suíte de integração.
