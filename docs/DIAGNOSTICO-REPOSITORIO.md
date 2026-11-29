# Diagnóstico do repositório EcoMap

Repositório analisado: https://github.com/andersoncarvalhal-eng/EcoMap
Branch analisada: `main`

## Estado encontrado no GitHub

A árvore pública observada contém `README.md`, `index.html`, `script.js`
e `style.css` na raiz. Não foi identificado back-end Node/Express,
`package.json`, esquema PostgreSQL ou configuração `render.yaml`.

O README descreve o projeto como HTML/CSS/JavaScript puro e caracteriza
avaliações como interface (UI). Também lista backend/banco de dados e
autenticação como próximos passos.

No código da branch `main`:
- Os dados dos ecopontos estão definidos diretamente em um array JavaScript.
- O login e o cadastro exibem mensagens de funcionalidade em construção.
- As avaliações são adicionadas ao array em memória.
- Não há integração com PostgreSQL nem API própria.

## Relação com a revisão DSW anterior

O pacote de revisão de usabilidade/acessibilidade produzido anteriormente
não aparece na branch `main` consultada. Por isso, o diretório `frontend/`
deste pacote utiliza os arquivos da versão revisada como base de trabalho.
É necessário validar visualmente e funcionalmente essa versão antes do merge.

## Limite do diagnóstico Render

O usuário informou que o serviço atual é um Static Site ligado à branch
`main`. O painel privado do Render não foi acessado; portanto, Root Directory,
Build Command, Publish Directory, região, auto-deploy e domínio não foram
verificados diretamente.
