# EcoMap API — Backend

API REST do EcoMap São Luís, construída com Node.js 22+, Express e PostgreSQL.

## Requisitos

- Node.js 22 ou superior
- npm
- PostgreSQL acessível pela variável `DATABASE_URL`

## Instalação

```bash
npm install
```

Crie o arquivo `.env` na pasta `backend` e configure a conexão:

```env
PORT=10000
DATABASE_URL=postgresql://USUARIO:SENHA@HOST:5432/NOME_DO_BANCO?sslmode=require
JWT_SECRET=CHAVE_ALEATORIA_FORTE_COM_PELO_MENOS_32_BYTES
FRONTEND_ORIGINS=https://ecomap.pimencon.com.br,http://localhost:5500,http://127.0.0.1:5500
```

Gere uma chave JWT forte com:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Nunca envie o arquivo `.env` ao GitHub nem compartilhe a URL de conexão ou a chave JWT.

## Executar localmente

```bash
npm run dev
```

Verifique `http://localhost:10000/api/v1/health`.

## Migrações do banco

As migrações ficam em `src/db/migrations`, são versionadas e executadas em ordem.
O runner registra cada arquivo em `schema_migrations`, verifica seu checksum,
usa transação e bloqueio consultivo para evitar duas execuções simultâneas.

Depois de configurar `DATABASE_URL`, execute:

```bash
npm run db:migrate
```

A migração 002 importa os 23 ecopontos existentes no mapa e associa os materiais.
A migração 003 acrescenta a situação de moderação às avaliações de ecopontos,
mantendo as avaliações antigas publicadas. Novas avaliações passam a aguardar
aprovação administrativa. Uma migração já aplicada não é executada novamente.
Não edite migrações aplicadas; crie outro arquivo numerado.

## Autenticação e autorização

- `POST /api/v1/registro`: recebe `nome`, `email` e `senha`; cria sempre usuário `COMUM`.
- `POST /api/v1/login`: recebe `email` e `senha`; retorna JWT Bearer válido por 2 horas.
- `GET /api/v1/me`: retorna os dados públicos da conta autenticada.
- Senhas são armazenadas com Scrypt e salt aleatório; nunca são retornadas pela API.
- Rotas privadas usam `createRequireAuth()`; o middleware consulta a conta no banco em cada requisição.
- Rotas administrativas combinam autenticação com `requireAdmin`.
- O login limita tentativas inválidas a 10 por IP em 15 minutos.
- A chave `JWT_SECRET` é obrigatória para emitir e validar tokens.

O cadastro público não permite escolher o papel ADMIN. Cadastre a conta pelo site
e promova-a por procedimento operacional seguro:

```bash
npm run db:promote-admin -- admin@exemplo.com
```

## API de ecopontos

- `GET /api/v1/ecopontos`: lista ecopontos ativos; aceita filtros `material` e `busca`.
- `GET /api/v1/ecopontos/:id`: consulta um ecoponto ativo.
- `GET /api/v1/materiais`: lista tipos de resíduos ativos.
- `GET /api/v1/admin/ecopontos`: lista todos os ecopontos para ADMIN.
- `POST /api/v1/ecopontos`: cadastra para ADMIN.
- `PUT /api/v1/ecopontos/:id`: atualiza para ADMIN.
- `DELETE /api/v1/ecopontos/:id`: inativa para ADMIN, preservando histórico.
- `PATCH /api/v1/admin/ecopontos/:id/reativar`: reativa um ecoponto inativo.

## Painel administrativo

Todas as rotas abaixo exigem JWT Bearer válido e perfil ADMIN confirmado no banco:

- `GET /api/v1/admin/dashboard`: indicadores gerais e atividades recentes.
- `GET /api/v1/admin/usuarios`: lista usuários com busca, filtros e paginação.
- `PATCH /api/v1/admin/usuarios/:id`: altera perfil COMUM/ADMIN e situação ativa.
- `GET /api/v1/admin/comentarios?status=PENDENTE`: fila de comentários para moderação.
- `PATCH /api/v1/admin/comentarios/:id`: aprova ou rejeita um comentário.
- `DELETE /api/v1/admin/comentarios/:id`: oculta um comentário sem apagar o histórico.
- `DELETE /api/v1/admin/comentarios`: oculta todos os comentários ativos de uma vez, preservando o histórico.
- `GET /api/v1/admin/avaliacoes?status=PENDENTE`: fila de avaliações para moderação.
- `PATCH /api/v1/admin/avaliacoes/:id`: aprova ou rejeita uma avaliação.

O painel impede que o administrador altere a própria conta e impede a remoção
do último administrador ativo. Senhas e hashes nunca são exibidos na listagem.

## Área do usuário

Todas as rotas abaixo exigem `Authorization: Bearer <token>`:

- `GET /api/v1/me/resumo`: totais de favoritos, avaliações e comentários.
- `GET /api/v1/me/perfil`: dados do perfil autenticado.
- `PATCH /api/v1/me/perfil`: atualiza nome e telefone; o e-mail permanece protegido.
- `PATCH /api/v1/me/senha`: altera a senha após validar a senha atual.
- `GET /api/v1/me/favoritos`: lista ecopontos salvos.
- `POST /api/v1/me/favoritos/:ecopontoId`: adiciona um ecoponto ativo aos favoritos.
- `DELETE /api/v1/me/favoritos/:ecopontoId`: remove um favorito.
- `GET /api/v1/me/avaliacoes`: lista as avaliações feitas pela conta.

## Avaliações de ecopontos

- `GET /api/v1/ecopontos/:id/avaliacoes`: lista notas e comentários aprovados.
- `POST /api/v1/ecopontos/:id/avaliacoes`: exige autenticação; grava uma nota por usuário/ecoponto e envia comentário opcional para moderação.
- Comentários novos permanecem com status `PENDENTE` até aprovação administrativa.
- Avaliações antigas permanecem aprovadas pela migração 003.
- Novas notas são registradas como `PENDENTE` e só aparecem publicamente após aprovação.
- Se o usuário alterar sua nota, ela retorna para a fila de moderação.

Consulte as [rotas de ecopontos](src/routes/ecopontos.routes.js) para os campos aceitos e as validações.

## Testes

```bash
npm test
```

## Segurança

- Senhas são armazenadas somente como hash.
- Rotas privadas exigem JWT.
- Somente administradores gerenciam ecopontos, publicações e campanhas.
- Comentários começam como pendentes e só são exibidos após aprovação.
- Não coloque senhas, tokens ou credenciais no Git.
