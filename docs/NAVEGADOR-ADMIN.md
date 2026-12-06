# Validação de navegador — administração e notícias

<!-- todos -->

## Execução: todos

Comando na raiz: `node --env-file=.env.e2e e2e/browser-admin.mjs todos`.

Chrome/Chromium, 1440 × 900. Frontend 127.0.0.1:5500, API localhost:10000 e PostgreSQL ecomap_test.
Os registros são fictícios. Cadastro da conta e envio inicial da avaliação são fixtures da API local; as ações administrativas são pelo navegador.
As simulações, quando usadas, são identificadas no cenário correspondente. axe não substitui revisão manual.

| Cenário | Resultado | Evidência | Observação |
| --- | --- | --- | --- |
| Acesso administrativo pelo navegador | Aprovado | — | — |
| RF18 — dashboard e indicadores reais | Aprovado | [21-dashboard](./evidencias/21-dashboard.png) | — |
| axe — dashboard | Aprovado | — | 3 regra(s) com revisão manual. |
| RF09 — listagem, busca vazia e recuperação | Aprovado | [22-listagem-ecopontos](./evidencias/22-listagem-ecopontos.png) | — |
| axe — ecopontos | Aprovado | — | 3 regra(s) com revisão manual. |
| RF01 — cadastro, formulário inválido e ecoponto público | Aprovado | [23-cadastro-ecoponto](./evidencias/23-cadastro-ecoponto.png) | — |
| RF02/RF09 — edição, busca por endereço e persistência pública | Aprovado | [24-edicao-ecoponto](./evidencias/24-edicao-ecoponto.png) | — |
| RF03 — cancelar, inativar e reativar com reflexo público | Aprovado | [25-inativacao-ecoponto](./evidencias/25-inativacao-ecoponto.png) | — |
| RF19 — busca, filtro e gestão de conta fictícia | Aprovado | [26-usuarios](./evidencias/26-usuarios.png) | — |
| axe — usuários | Aprovado | — | 3 regra(s) com revisão manual. |
| RF20 — cancelar e aprovar avaliação, nota pública após recarregar | Aprovado | [27-moderacao-avaliacoes](./evidencias/27-moderacao-avaliacoes.png) | — |
| axe — moderação de avaliações | Aprovado | — | 3 regra(s) com revisão manual. |
| RF21 — aprovar, cancelar exclusão e excluir só o comentário | Aprovado | [28-moderacao-comentarios](./evidencias/28-moderacao-comentarios.png) | — |
| RF21 — comentário inativo não aparece na fila administrativa | Aprovado | — | — |
| axe — moderação de comentários | Aprovado | — | 3 regra(s) com revisão manual. |
| Limpeza — inativar apenas o ecoponto fictício desta execução | Aprovado | — | — |
| RF05 — validar campos e cadastrar notícia | Aprovado | [31-cadastro-noticia](./evidencias/31-cadastro-noticia.png) | URL da imagem atendida por fixture local; cadastro e listagem na API real. |
| axe — notícias administrativas | Aprovado | — | 3 regra(s) com revisão manual. |
| RF07 — notícia pública persistida com imagem, resumo e data | Aprovado | [29-noticias-publicas](./evidencias/29-noticias-publicas.png) | Dados consultados na API real por visitante sem sessão; apenas a imagem é uma fixture local. |
| axe — notícias públicas preenchidas | Aprovado | — | 2 regra(s) com revisão manual. |
| RF06/RF07 — edição, cancelamento de edição e persistência pública | Aprovado | [32-edicao-noticia](./evidencias/32-edicao-noticia.png) | — |
| RF07 — imagem indisponível, erro de rede e recuperação | Aprovado | — | Falhas de imagem e GET induzidas no navegador; recuperação consultou a API real. |
| RF06/RF07 — cancelar e confirmar remoção, verificar ausência pública | Aprovado | [33-remocao-noticia](./evidencias/33-remocao-noticia.png) | — |
| RF07 — estado público vazio | Aprovado | [30-noticias-vazias](./evidencias/30-noticias-vazias.png) | API real vazia após remoção. |
| axe — notícias públicas vazias | Aprovado | — | 2 regra(s) com revisão manual. |

25 aprovados, 0 reprovados.


Nota de reexecução: a asserção inicial de RF21 falhou porque esperava ver o comentário excluído na fila “Todas as situações”.
A regra é preservar o registro inativo no banco, sem exibi-lo na fila ou na API pública.
A expectativa foi corrigida no teste, sem mudança na aplicação.
A persistência do registro é verificada pela [integração PostgreSQL](../backend/integration/postgres.mjs).

<!-- /todos -->
