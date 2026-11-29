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
| Frontend | HTML5, CSS3 e JavaScript (ES Modules) |
| Mapa | Leaflet e OpenStreetMap |
| Backend | Node.js 22+ e Express |
| API | REST com respostas JSON |
| Banco de dados | PostgreSQL |
| Autenticação | JWT Bearer |
| Proteção de senhas | Scrypt com salt aleatório |
| Segurança HTTP | Helmet, CORS e limites de requisição |
| Testes | Node.js Test Runner |
| Hospedagem | Render |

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
- PostgreSQL acessível pela variável `DATABASE_URL`.
- VS Code com Live Server (ou outro servidor HTTP estático) para abrir o frontend.

### 1. Baixar o projeto

```powershell
git clone https://github.com/andersoncarvalhal-eng/EcoMap.git
cd EcoMap
```

### 2. Configurar o backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
notepad .env
```

Preencha o arquivo `.env` com os dados do seu ambiente:

```env
PORT=10000
DATABASE_URL=postgresql://USUARIO:SENHA@HOST:5432/NOME_DO_BANCO?sslmode=require
JWT_SECRET=COLOQUE_UMA_CHAVE_ALEATORIA_FORTE
FRONTEND_ORIGINS=https://ecomap.pimencon.com.br,http://localhost:5500,http://127.0.0.1:5500
```

Gere uma chave JWT forte com:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

**Nunca compartilhe ou envie o arquivo `.env` ao GitHub.** Não coloque credenciais reais neste README.

### 3. Preparar o banco de dados

Com a variável `DATABASE_URL` apontando para o banco desejado, execute:

```powershell
npm run db:migrate
```

### 4. Executar os testes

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
| Conta | `GET /me/resumo`, `GET /me/perfil`, `PATCH /me/perfil`, `PATCH /me/senha` |
| Favoritos | `GET /me/favoritos`, `POST /me/favoritos/:ecopontoId`, `DELETE /me/favoritos/:ecopontoId` |
| Avaliações | `GET /ecopontos/:id/avaliacoes`, `POST /ecopontos/:id/avaliacoes` |
| Administração | `/admin/dashboard`, `/admin/usuarios`, `/admin/ecopontos`, `/admin/comentarios`, `/admin/avaliacoes` |

As rotas privadas exigem o cabeçalho `Authorization: Bearer <token>`. As rotas administrativas também exigem perfil ADMIN ativo, validado no banco.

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

Execute os testes do backend com:

```powershell
cd backend
npm test
```

O GitHub Actions verifica a sintaxe dos arquivos JavaScript do frontend, instala as dependências do backend e executa a suíte automatizada em alterações nas branches `main` e `develop` e em pull requests direcionados a elas.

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
