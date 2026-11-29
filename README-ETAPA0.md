# EcoMap São Luís — pacote de preparação (Etapa 0)

## O que este pacote contém

- `frontend/`: versão revisada da interface EcoMap, mantendo HTML, CSS e
  JavaScript puros e as funcionalidades já existentes.
- `backend/`: esqueleto inicial Node.js + Express com endpoint de saúde,
  CORS por lista de origens e cabeçalhos de segurança.
- `docs/`: diagnóstico do repositório, arquitetura e instruções de transição.

## Importante: ainda não publicar

Este pacote é uma preparação para ser aplicado em uma branch de trabalho.
Não faça merge para `main` nem altere o Render até conferir o campo
**Publish Directory** do Static Site atual.

A estrutura proposta passa a publicar somente `frontend/`. O back-end fica
em `backend/` e será criado como um Web Service separado. O PostgreSQL ainda
não foi criado nem é necessário para executar o endpoint de saúde.

## Aplicação segura ao repositório

1. Faça backup/clonagem do repositório atual.
2. Crie uma branch, por exemplo `feature/etapa-0-estrutura`.
3. Copie `frontend/`, `backend/`, `docs/` e `.gitignore` para a raiz do clone.
4. Preserve o `README.md` atual e use `README-ETAPA0.md` como guia de migração.
5. Instale as dependências em `backend/` e execute os testes.
6. Só depois de conferir o Render, prepare um Pull Request para `main`.

## Configuração Render prevista (quando autorizada)

**Static Site**
- Branch: `main`
- Root Directory: vazio
- Build Command: vazio
- Publish Directory: `frontend`

**Novo Web Service**
- Branch: `main`
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check Path: `/api/v1/health`

Não foi incluído `render.yaml` nesta etapa para evitar que um Blueprint
altere ou recrie acidentalmente o Static Site já existente.
