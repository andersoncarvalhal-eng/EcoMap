# EcoMap API — etapa 0

Este é o esqueleto inicial do serviço Node.js + Express. Nesta etapa ele
oferece somente a rota de saúde; não há autenticação, banco de dados nem
operações de negócio implementadas.

## Requisitos

- Node.js 22 ou superior
- npm

## Executar localmente

```bash
npm install
cp .env.example .env
npm run dev
```

Verifique `http://localhost:10000/api/v1/health`.

## Testes

```bash
npm test
```

## Próximas etapas

1. Criar o PostgreSQL e configurar `DATABASE_URL` apenas no serviço da API.
2. Adicionar Prisma e migrações.
3. Implementar autenticação e autorização.
4. Implementar os módulos do PRD V2.

Nunca coloque `.env`, senhas, tokens ou credenciais no Git.
