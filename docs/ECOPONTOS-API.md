# API de ecopontos — EcoMap São Luís

Esta etapa implementa os requisitos RF01–RF04 do PRD V2.

## Consulta pública

- `GET /api/v1/ecopontos`: lista ecopontos ativos.
- `GET /api/v1/ecopontos?material=entulho`: filtra pelo código de material.
- `GET /api/v1/ecopontos?busca=Centro`: busca por nome ou endereço.
- `GET /api/v1/ecopontos/:id`: consulta um ecoponto ativo.
- `GET /api/v1/materiais`: lista os tipos de resíduos ativos.

A resposta de cada ecoponto contém `id`, `nome`, `endereco`, `latitude`,
`longitude`, `horario_funcionamento`, `contato`, `ativo` e `materiais`
(códigos usados pelos filtros do mapa).

## Administração

Todas as rotas administrativas exigem JWT Bearer válido e papel ADMIN
consultado no banco de dados a cada requisição.

- `GET /api/v1/admin/ecopontos`: lista ativos e inativos.
- `POST /api/v1/ecopontos`: cadastra um ecoponto.
- `PUT /api/v1/ecopontos/:id`: atualiza dados e materiais aceitos.
- `DELETE /api/v1/ecopontos/:id`: inativa o registro sem apagá-lo fisicamente.

Campos obrigatórios para cadastro/edição:

```json
{
  "nome": "Ecoponto Exemplo",
  "endereco": "Rua de Exemplo, Centro",
  "latitude": -2.53073,
  "longitude": -44.30261,
  "horario_funcionamento": "Seg a Sáb - 07h às 19h",
  "contato": null,
  "materiais": ["entulho", "poda", "reciclaveis"]
}
```

A lista `materiais` aceita códigos ativos cadastrados na tabela `materiais`.
Coordenadas devem ser números dentro dos limites de latitude/longitude.
A atualização dos dados e da associação de materiais ocorre em transação.

## Primeiro administrador

O cadastro público sempre cria contas COMUM. Para habilitar a gestão, primeiro
cadastre a conta normalmente pelo site e depois execute, na pasta `backend`:

```powershell
npm run db:promote-admin -- seu-email@exemplo.com
```

O comando altera somente o papel de uma conta existente e ativa. Não existe
endpoint público para criar ou promover administradores.

## Dados iniciais

A migração `002_seed_ecopontos.sql` importa os 23 registros e os materiais
associados que já estavam no array do mapa em `frontend/script.js`. Endereços
e horários são preservados como estavam no frontend; a migração não certifica
que esses dados continuam atualizados junto ao órgão responsável.

## Aplicar

```powershell
npm run db:migrate
npm test
```
