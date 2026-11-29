# Render — transição sem interromper o Static Site

## O que já existe

- Static Site publicado, segundo informação do responsável.
- Branch de publicação informada: `main`.
- PostgreSQL ainda não criado.

## Antes de qualquer deploy

Conferir no painel do Static Site:
- Repository e Branch;
- Root Directory;
- Build Command;
- Publish Directory;
- Auto-Deploy;
- domínio associado.

A configuração exata do serviço atual não foi obtida via painel. Não presumir
que o Publish Directory seja `.`.

## Configuração de destino

Static Site existente:
- Branch `main`;
- Root Directory vazio;
- Build Command vazio;
- Publish Directory `frontend`.

Novo Web Service:
- mesmo repositório;
- Branch `main`;
- Root Directory `backend`;
- Build `npm install`;
- Start `npm start`;
- Health Check `/api/v1/health`.

PostgreSQL:
- criar somente na etapa de banco;
- preferir a mesma região do Web Service;
- usar a URL interna na variável `DATABASE_URL` do backend.

## Proteção de produção

- Trabalhar em branch de funcionalidade.
- Não enviar diretamente para `main`.
- Validar preview e smoke tests antes do merge.
- Não criar Blueprint `render.yaml` até revisar a configuração existente.
- Não colocar arquivos `.env` no Git.
