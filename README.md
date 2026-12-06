<h1 align="center">♻️ EcoMap São Luís</h1>

<p align="center">
  <strong>Descarte consciente, informação acessível e gestão de ecopontos.</strong>
</p>

<p align="center">
  <a href="https://ecomap.pimencon.com.br/">Acessar o EcoMap</a> ·
  <a href="https://ecomap-api-mwce.onrender.com/api/v1/health">Status da API</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JavaScript-E34F26" alt="Frontend">
  <img src="https://img.shields.io/badge/Backend-Node.js%2022%2B-339933" alt="Node.js">
  <img src="https://img.shields.io/badge/API-Express-111111" alt="Express">
  <img src="https://img.shields.io/badge/Database-PostgreSQL-4169E1" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Map-Leaflet%20%2B%20OpenStreetMap-199900" alt="Leaflet e OpenStreetMap">
</p>

O **EcoMap São Luís** é uma aplicação web para ajudar a população a localizar ecopontos, consultar os materiais aceitos e encontrar orientações para o descarte correto de resíduos. A plataforma também oferece contas de usuário, avaliações moderadas e ferramentas administrativas para manter os dados do serviço.

**Público-alvo:** moradores de São Luís que precisam decidir onde descartar cada material e administradores que mantêm o cadastro e moderam as contribuições.

**Entrega P3 — UFMA, Engenharia da Computação.** Desenvolvimento de Sistemas Web (EECP0036), turma 24N12, 2026.2. Professor: Renan Sousa Freire. Equipe: Anderson Carvalhal Pimenta, Cauã Gabriel Santos Barros, Deyvison Sousa Nogueira e Wendel Davi Reis Costa.

[Repositório](https://github.com/andersoncarvalhal-eng/EcoMap) · [PRD final e critérios de aceite](docs/PRD-FINAL.md) · [Auditoria inicial](docs/AUDITORIA-INICIAL.md) · [Preparação do pacote P3](docs/PACOTE-P3.md)

## Requisitos da entrega

| Área | Requisitos funcionais |
|---|---|
| Ecopontos | RF01 cadastrar; RF02 editar; RF03 inativar; RF04 listar e visualizar no mapa. |
| Notícias | RF05 criar com título, resumo e imagem; RF06 editar e remover como administrador; RF07 consultar publicamente. |
| Conta e sessão | RF08 cadastrar usuário; RF15 consultar e atualizar perfil; RF16 trocar senha confirmando a atual; RF23 entrar, manter sessão e sair. |
| Localização | RF09 pesquisar por nome/endereço no painel; RF10 filtrar por resíduo; RF11 localizar o ecoponto mais próximo; RF12 abrir rota até o ponto escolhido. |
| Participação | RF13 consultar e enviar avaliações (nota de 1 a 5 e comentário opcional); RF14 gerenciar favoritos; RF17 consultar o próprio histórico de avaliações. |
| Administração e educação | RF18 consultar indicadores; RF19 pesquisar, filtrar e gerenciar usuários; RF20 moderar avaliações; RF21 moderar comentários; RF22 consultar orientações sobre resíduos. |

Os 23 RFs compõem o escopo da versão pretendida v1.0, não uma lista de aprovações. A auditoria identificou RF05–RF07 como lacuna na base inicial; a homologação deve considerar o comportamento observado na revisão entregue.

## Aplicação em produção

- **Site:** https://ecomap.pimencon.com.br/
- **API:** https://ecomap-api-mwce.onrender.com/
- **Verificação da API:** https://ecomap-api-mwce.onrender.com/api/v1/health

O endpoint de saúde informa o estado do serviço e da conexão com o banco de dados.

## Funcionalidades

### Consulta pública e mapa

- Mapa interativo com os ecopontos cadastrados no PostgreSQL.
- Pesquisa por nome ou endereço.
- Filtro por tipo de material aceito.
- Consulta de endereço, coordenadas, horário, contato e materiais de cada local.
- Recurso **Buscar perto de mim**, usando a permissão de localização do navegador.
- Abertura de rota até o ecoponto em serviço de mapas.
- Interface responsiva para computadores e dispositivos móveis.

### Conta do usuário

- Cadastro e login com e-mail e senha.
- Área pessoal com resumo da conta.
- Consulta e atualização de nome e telefone.
- Alteração de senha mediante confirmação da senha atual.
- Lista de ecopontos favoritos.
- Histórico das próprias avaliações.

### Avaliações e comentários

- Apenas usuários autenticados podem enviar avaliações.
- Notas e comentários são armazenados no banco de dados.
- Novas avaliações e comentários aguardam moderação administrativa antes de aparecerem publicamente.
- O visitante não consegue publicar avaliações localmente sem autenticação.
- Comentários podem ser aprovados, rejeitados ou ocultados pela administração.
- A exclusão de comentários é lógica: o registro histórico é preservado no banco.

### Painel administrativo

O perfil **ADMIN** tem acesso a ferramentas adicionais:

- Indicadores gerais e atividades recentes.
- Cadastro, edição, inativação e reativação de ecopontos.
- Associação dos materiais aceitos por cada ecoponto.
- Consulta, pesquisa e gerenciamento de usuários.
- Ativação e inativação de contas.
- Alteração de perfis entre COMUM e ADMIN.
- Moderação de avaliações e comentários.
- Exclusão lógica de um comentário ou de todos os comentários ativos.

As permissões são verificadas pela API em cada operação. Ocultar um botão no navegador não concede nem substitui autorização no servidor.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | HTML5, CSS3 e JavaScript servidos como arquivos estáticos, sem build |
| Mapa | Leaflet e OpenStreetMap |
| Backend | Node.js 22+ e Express |
| API | REST com respostas JSON |
| Banco de dados | PostgreSQL |
| Autenticação | JWT Bearer |
| Proteção de senhas | Scrypt com salt aleatório |
| Segurança HTTP | Helmet, CORS e limites de requisição |
| Testes | Node.js Test Runner |
| Hospedagem | Render |

O navegador consulta a API via HTTP/JSON; não se conecta diretamente ao banco. O Leaflet desenha o mapa com dados geográficos, enquanto o PostgreSQL é a fonte dos cadastros, vínculos e contribuições. A separação permite publicar a interface estática e evoluir validação, permissões e persistência na API sem distribuir credenciais ao cliente.

## Estrutura do projeto

```text
EcoMap/
├── .github/
│   └── workflows/
│       └── testes.yml
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   ├── db/
│   │   │   └── migrations/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── app.js
│   │   └── server.js
│   ├── test/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── README.md
├── docs/
│   ├── ECOPONTOS-API.md
│   ├── ARQUITETURA.md
│   ├── DIAGNOSTICO-REPOSITORIO.md
│   └── RENDER-TRANSICAO.md
├── frontend/
│   ├── index.html
│   ├── config.js
│   ├── script.js
│   ├── auth.js
│   ├── account.js
│   ├── admin.js
│   ├── style.css
│   ├── refinamento-visual.css
│   └── polimento-profissional.css
├── .gitignore
├── README-ETAPA0.md
└── README.md
```

Os arquivos antigos `index.html`, `script.js` e `style.css` que ficavam na raiz foram removidos. A aplicação web atual está concentrada em `frontend/`, separada da API em `backend/`.

## Executar localmente

### Requisitos

- Node.js 22 ou superior.
- npm.
- PostgreSQL local em execução, com ferramentas de cliente (`createuser`, `createdb` e `psql` no PATH) e acesso para criar usuário e bancos de desenvolvimento e teste.
- VS Code com Live Server (ou outro servidor HTTP estático) para abrir o frontend.

### 1. Baixar o projeto

```powershell
git clone https://github.com/andersoncarvalhal-eng/EcoMap.git
cd EcoMap
```

Se já tem o clone ou recebeu o pacote, abra o terminal na pasta que contém `backend`, `frontend` e este README e pule o clone.

Em uma instalação PostgreSQL local nova, execute uma vez (substitua `postgres` se o administrador local tiver outro nome). Defina a senha apenas quando solicitada. Se o papel e os bancos já existem, use os correspondentes sem recriá-los:

```powershell
createuser -h localhost -U postgres --pwprompt ecomap_local
createdb -h localhost -U postgres -O ecomap_local ecomap_dev
createdb -h localhost -U postgres -O ecomap_local ecomap_test
```

### 2. Configurar o backend

```powershell
cd backend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Preencha o arquivo `.env` com os dados do seu ambiente:

```env
PORT=10000
DATABASE_URL=postgresql://ecomap_local:SENHA_LOCAL@localhost:5432/ecomap_dev
JWT_SECRET=
FRONTEND_ORIGINS=http://localhost:5500,http://127.0.0.1:5500
```

Gere uma chave JWT forte com:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Use a porta real do PostgreSQL se não for 5432. Substitua `SENHA_LOCAL` pela senha do papel (codifique caracteres reservados na URL) e o valor de `JWT_SECRET` pela chave gerada. `PORT` deve coincidir com a porta da API esperada pelo frontend; `FRONTEND_ORIGINS` lista as origens exatas do servidor estático, separadas por vírgula. Não use a URL do Render para estes passos. **Nunca compartilhe arquivos de ambiente com valores reais.**

### 3. Preparar o banco de dados

No terminal da pasta `backend`, com `DATABASE_URL` apontando para **ecomap_dev local**, execute (estrutura e dados iniciais no mesmo comando):

```powershell
npm run db:migrate
```

### 4. Executar os testes

Rode a suíte em um terminal sem `DATABASE_URL` exportada: o teste de saúde sem configuração espera `database: not_configured`. O arquivo `.env` pode permanecer na pasta; não o carregue para essa suíte.

```powershell
npm test
```

### 5. Iniciar a API

```powershell
npm run dev
```

A API local ficará disponível em:

```text
http://localhost:10000/api/v1
```

Verifique a conexão:

```powershell
Invoke-RestMethod http://localhost:10000/api/v1/health
```

Execute a verificação em **outro terminal** e confira `database: connected` na resposta. Um HTTP 200 sozinho não confirma a conexão: `not_configured` indica URL ausente e `unavailable`, falha de acesso. Nesse caso confira serviço, porta, usuário, senha e banco locais antes de prosseguir.

### 6. Abrir o frontend

Abra a pasta `frontend` no VS Code e inicie o **Live Server**. Acesse, por exemplo:

```text
http://127.0.0.1:5500
```

O arquivo `frontend/config.js` seleciona a API local quando o site é aberto em `localhost` ou `127.0.0.1`. Em outros domínios, utiliza a URL pública configurada para a API de produção.

> A geolocalização depende da permissão do navegador e de um contexto seguro. Em desenvolvimento, use localhost; em produção, acesse o site por HTTPS.

## Banco de dados e migrações

As migrações SQL são versionadas em `backend/src/db/migrations` e executadas em ordem:

| Migração | Responsabilidade |
|---|---|
| `001_initial_schema.sql` | Cria a estrutura inicial do banco, tabelas e relacionamentos. |
| `002_seed_ecopontos.sql` | Importa os ecopontos e materiais iniciais do projeto. |
| `003_moderacao_avaliacoes.sql` | Adiciona os estados de moderação das avaliações, preservando as avaliações antigas como aprovadas. |

O executor registra as migrações aplicadas, confere seus checksums e utiliza transações. **Não edite uma migração que já foi aplicada**: crie um novo arquivo numerado.

## Primeiro administrador

O cadastro público cria somente contas com perfil `COMUM`. Para habilitar o painel administrativo:

1. Cadastre normalmente a conta pelo site.
2. No terminal, entre na pasta `backend`.
3. Execute o comando abaixo usando um ambiente cuja `DATABASE_URL` aponte para o banco que deve receber a alteração:

```powershell
npm run db:promote-admin -- seu-email@exemplo.com
```

O comando promove uma conta existente e ativa. Não existe cadastro público de administradores. Proteja o acesso ao banco e não compartilhe credenciais.

## Principais rotas da API

Todas as rotas estão sob o prefixo `/api/v1`.

| Grupo | Rotas principais |
|---|---|
| Saúde | `GET /health` |
| Autenticação | `POST /registro`, `POST /login`, `GET /me` |
| Ecopontos | `GET /ecopontos`, `GET /ecopontos/:id` |
| Materiais | `GET /materiais` |
| Notícias públicas | `GET /noticias` (somente ativas já publicadas; mais recentes primeiro) |
| Notícias administrativas | `GET/POST /admin/noticias`, `PUT/DELETE /admin/noticias/:noticiaId` |
| Conta | `GET /me/resumo`, `GET /me/perfil`, `PATCH /me/perfil`, `PATCH /me/senha` |
| Favoritos | `GET /me/favoritos`, `POST /me/favoritos/:ecopontoId`, `DELETE /me/favoritos/:ecopontoId` |
| Avaliações | `GET /ecopontos/:id/avaliacoes`, `POST /ecopontos/:id/avaliacoes` |
| Administração | `/admin/dashboard`, `/admin/usuarios`, `/admin/ecopontos`, `/admin/comentarios`, `/admin/avaliacoes` |

As rotas privadas exigem o cabeçalho `Authorization: Bearer <token>`. As rotas administrativas também exigem perfil ADMIN ativo, validado no banco.

Para criar ou substituir uma notícia, envie `titulo` (1–200 caracteres), `resumo` (1–500) e `imagem_url` (HTTP ou HTTPS, até 2048 caracteres, sem credenciais). A criação responde 201 com `noticia`; as listas respondem 200 com `noticias`. A remoção é lógica: preserva o registro e suas referências, mas o retira da consulta pública. Não é necessária uma migration adicional: a tabela `publicacoes` já integra o esquema inicial.

**Documentos da P3:** [auditoria inicial](docs/AUDITORIA-INICIAL.md), [PRD](docs/PRD-FINAL.md), [matriz e resultados](docs/VALIDACAO-FINAL.md), [relatório ilustrado](docs/RELATORIO-FINAL.md), [declaração de IA](docs/USO-DE-IA.md) e [preparo do pacote](docs/PACOTE-P3.md).

A documentação de uso da API e do backend está em:

- [Documentação da API de ecopontos](docs/ECOPONTOS-API.md)
- [Documentação do backend, autenticação e administração](backend/README.md)

**Documentos históricos:** `README-ETAPA0.md` e os arquivos de diagnóstico e transição em `docs/` foram preservados para rastreabilidade do projeto. Eles registram etapas anteriores e podem não refletir integralmente a implementação atual; em caso de divergência, consulte o código em `frontend/` e `backend/` e esta documentação principal.


## Publicação

O projeto utiliza serviços separados no Render:

- **Static Site:** publica os arquivos do diretório `frontend`.
- **Web Service:** executa a API Node.js a partir de `backend`.
- **PostgreSQL:** armazena usuários, ecopontos, materiais, favoritos, avaliações e comentários.

Configurações e segredos são definidos nas variáveis de ambiente do serviço. O banco de produção deve ser preservado durante atualizações; não execute comandos de limpeza ou recriação do schema como parte de um deploy normal.

## Testes e integração contínua

Para reproduzir os testes de interface, use Node 22.12 ou superior
(requisito da ferramenta axe usada nesses testes). Sirva o diretório `frontend` em
`http://127.0.0.1:5500` e a API ligada exclusivamente ao banco **ecomap_test**
em `http://localhost:10000`. Cadastre e promova uma conta fictícia nesse
banco. Na raiz do clone, crie o arquivo local ignorado `.env.e2e` com
`ADMIN_EMAIL` e `ADMIN_PASSWORD` dessa conta. Os roteiros criam dados de
demonstração; não os aponte a serviços publicados. Execute na raiz:

```powershell
npm ci --prefix e2e
cd e2e
npx playwright install chromium
cd ..
node e2e/browser-public.mjs
node --env-file=.env.e2e e2e/browser-admin.mjs todos
node --env-file=.env.e2e --test e2e/layout-keyboard.mjs
```

Pode-se selecionar um Chromium já instalado com `E2E_CHROMIUM` (caminho do
executável). Os dois primeiros roteiros de navegador atualizam as capturas e
seus relatórios; para a entrega, preserve os arquivos da rodada homologada.

A suíte Node inclui testes com dependências simuladas; passar em `npm test` não comprova persistência em PostgreSQL nem os fluxos de navegador. Para um ensaio com banco real, em um terminal separado na pasta `backend`, aponte `DATABASE_URL` **somente para ecomap_test local** antes de migrar e iniciar a API. Por exemplo, prepare um `.env.test` privado com as quatro variáveis acima, trocando apenas o banco e usando uma chave JWT de teste. Com a API de desenvolvimento parada e sem variáveis herdadas apontando para outro banco, execute:

```powershell
node --env-file=.env.test src/db/migrate.js
node --env-file=.env.test src/server.js
```

Confira `database: connected`, consulte `GET /api/v1/ecopontos` e use contas fictícias no frontend. Uma consulta bem-sucedida a ecopontos confirma acesso às tabelas além do teste básico de conexão.

Para a [suíte de integração com PostgreSQL](backend/integration/postgres.mjs), não é preciso iniciar a API à parte. Na pasta `backend`, com o mesmo `.env.test` apontando para um banco local cujo nome termina em `_test`, execute:

```powershell
node --env-file=.env.test --test integration/postgres.mjs
```

A suíte usa um schema temporário próprio para as migrations e abre uma porta HTTP local. O GitHub Actions verifica a sintaxe do frontend e executa a suíte padrão do backend nas branches e nos caminhos definidos no [workflow](.github/workflows/testes.yml).

## Acessibilidade

Critérios de aceite da P3: contraste de pelo menos **4,5:1** para texto comum; campos com rótulos associados; imagens informativas com alternativa textual; fluxos completos por teclado e foco visível. No mapa e no painel, verificar seleção e fechamento de diálogos, comunicação de erros sem depender de cor e acesso aos dados quando o mapa falhar. Repetir em celular, tablet e computador, sem rolagem horizontal indevida. Esses critérios orientam os testes; não são uma certificação de conformidade.

## Segurança

- Senhas nunca são armazenadas em texto puro.
- Tokens JWT são exigidos nas rotas privadas.
- O perfil administrativo é consultado no banco, não confiado apenas no conteúdo do token.
- O cadastro público não permite criar administradores.
- CORS limita as origens autorizadas.
- O corpo das requisições JSON tem limite de tamanho.
- Comentários e avaliações passam por moderação antes da publicação.
- O sistema impede a remoção do último administrador ativo.
- Credenciais, tokens e arquivos `.env` não devem ser versionados.

---

<p align="center">
  Desenvolvido com 💚 para incentivar o descarte consciente e a sustentabilidade em São Luís, Maranhão.
</p>
