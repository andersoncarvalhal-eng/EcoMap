# Arquitetura EcoMap — transição incremental

## Decisão

Preservar o front-end em HTML5, CSS3 e JavaScript puro. Separar a aplicação
em `frontend/` e `backend/`, com API REST JSON entre as camadas.

## Etapa atual

O backend contém apenas o bootstrap Express e `GET /api/v1/health`.
O endpoint confirma que o processo HTTP está respondendo; não confirma
conexão com banco de dados.

## Próximas entregas

1. PostgreSQL gerenciado no Render.
2. Prisma, schema e migrações.
3. Cadastro/login, hash de senha e JWT.
4. Autorização por perfil COMUM/ADMIN.
5. CRUD de ecopontos e associação de materiais.
6. Notícias e campanhas.
7. Avaliações, comentários e moderação.
8. Integração progressiva do front-end com a API.

## Regras de segurança

- Nunca conectar o navegador diretamente ao PostgreSQL.
- Nunca commitar `.env`, senhas, tokens ou `DATABASE_URL`.
- CORS deve aceitar somente os domínios autorizados.
- O servidor deve validar dados e permissões em todas as operações.
- A autorização administrativa deve ser verificada no backend, não apenas
  ocultando botões na interface.
