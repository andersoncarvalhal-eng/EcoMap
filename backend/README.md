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
DATABASE_URL=postgresql://USUARIO:SENHA@HOST:5432/NOME_DO_BANCO
FRONTEND_ORIGINS=http://localhost:5500,http://127.0.0.1:5500
```

Nunca envie o arquivo `.env` ao GitHub nem compartilhe a URL de conexão.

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

Uma migração já aplicada não é executada novamente. Não edite uma migração
que já tenha sido aplicada; crie outro arquivo numerado.

## Testes

```bash
npm test
```

## Segurança

- Senhas devem ser armazenadas somente como hash.
- Rotas privadas devem exigir JWT.
- Apenas administradores podem gerenciar ecopontos, publicações e campanhas.
- Comentários começam como pendentes e só devem ser exibidos após aprovação.
- Não coloque senhas, tokens ou credenciais no Git.
