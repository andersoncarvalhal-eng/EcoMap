# EcoMap API — Backend

API REST do EcoMap São Luís, construída com Node.js 22+, Express e PostgreSQL.

## Requisitos

- Node.js 22 ou superior
- npm
- PostgreSQL acessível pela variável \`DATABASE_URL\`

## Instalação

\`\`\`bash
npm install
\`\`\`

Crie o arquivo \`.env\` na pasta \`backend\` e configure a conexão:

\`\`\`env
PORT=10000
DATABASE_URL=postgresql://USUARIO:SENHA@HOST:5432/NOME_DO_BANCO?sslmode=require
JWT_SECRET=CHAVE_ALEATORIA_FORTE_COM_PELO_MENOS_32_BYTES
FRONTEND_ORIGINS=http://localhost:5500,http://127.0.0.1:5500
\`\`\`

Gere uma chave JWT forte com:

\`\`\`bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
\`\`\`

Nunca envie o arquivo \`.env\` ao GitHub nem compartilhe a URL de conexão ou a chave JWT.

## Executar localmente

\`\`\`bash
npm run dev
\`\`\`

Verifique \`http://localhost:10000/api/v1/health\`.

## Migrações do banco

As migrações ficam em \`src/db/migrations\`, são versionadas e executadas em ordem.
O runner registra cada arquivo em \`schema_migrations\`, verifica seu checksum,
usa transação e bloqueio consultivo para evitar duas execuções simultâneas.

Depois de configurar \`DATABASE_URL\`, execute:

\`\`\`bash
npm run db:migrate
\`\`\`

Uma migração já aplicada não é executada novamente. Não edite uma migração
que já tenha sido aplicada; crie outro arquivo numerado.

## Autenticação

- \`POST /api/v1/registro\`: recebe \`nome\`, \`email\` e \`senha\`; cria sempre usuário \`COMUM\`.
- \`POST /api/v1/login\`: recebe \`email\` e \`senha\`; retorna token JWT Bearer válido por 2 horas.
- Senhas são armazenadas com Scrypt e salt aleatório; nunca são retornadas pela API.
- Rotas privadas devem usar \`createRequireAuth()\`; o middleware consulta a conta no banco em cada requisição para respeitar contas inativas e alterações de papel.
- Rotas administrativas devem combinar autenticação com \`requireAdmin\`.
- O login limita tentativas inválidas a 10 por IP em 15 minutos.
- A chave \`JWT_SECRET\` é obrigatória para emitir e validar tokens.

Exemplo de cabeçalho em rotas privadas:

\`\`\`http
Authorization: Bearer SEU_TOKEN
\`\`\`

O cadastro público não permite escolher o papel ADMIN. A criação do primeiro administrador deve ser feita por procedimento operacional seguro, nunca por um campo enviado pelo cliente.

## Testes

\`\`\`bash
npm test
\`\`\`

## Segurança

- Senhas devem ser armazenadas somente como hash.
- Rotas privadas devem exigir JWT.
- Apenas administradores podem gerenciar ecopontos, publicações e campanhas.
- Comentários começam como pendentes e só devem ser exibidos após aprovação.
- Não coloque senhas, tokens ou credenciais no Git.
