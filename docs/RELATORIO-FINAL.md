# Universidade Federal do Maranhão — UFMA

**Curso:** Engenharia da Computação<br>
**Disciplina:** Desenvolvimento de Sistemas Web (EECP0036)<br>
**Turma:** 24N12 — 2026.2<br>
**Professor:** Renan Sousa Freire

## EcoMap São Luís — Relatório acadêmico da entrega final

**Avaliação:** P3 · **Versão-alvo:** v1.0

Anderson Carvalhal Pimenta<br>
Cauã Gabriel Santos Barros<br>
Deyvison Sousa Nogueira<br>
Wendel Davi Reis Costa

São Luís — MA · 2026

<div style="break-after: page; page-break-after: always;"></div>

## Sumário

1. [Introdução e objetivos](#1-introdução-e-objetivos)
2. [Desenvolvimento da entrega](#2-desenvolvimento-da-entrega)
3. [Dados e arquitetura](#3-dados-e-arquitetura)
4. [Matriz de rastreabilidade](#4-matriz-de-rastreabilidade)
5. [Testes e resultados](#5-testes-e-resultados)
6. [Evidências de interface](#6-evidências-de-interface)
7. [PRD final e declaração de uso de IA](#7-prd-final-e-declaração-de-uso-de-ia)
8. [Conclusão](#8-conclusão)
9. [Referências](#9-referências)

<p align="right">Página 2</p>

<div style="break-after: page; page-break-after: always;"></div>

## 1. Introdução e objetivos

O EcoMap São Luís centraliza informações sobre locais de descarte e respectivos materiais aceitos. Visitantes podem localizar ecopontos, consultar horários e orientações e abrir um trajeto externo. Pessoas cadastradas podem manter favoritos e enviar avaliações. A administração mantém o catálogo, modera contribuições e publica notícias.

O objetivo desta entrega é consolidar os 23 requisitos funcionais da P3, preservar os fluxos já existentes e verificar a interação entre navegador, API e banco, inclusive com entradas inválidas e indisponibilidade de serviços. O escopo e os critérios de aceite constam do [PRD final](PRD-FINAL.md).

<p align="right">Página 3</p>

<div style="break-after: page; page-break-after: always;"></div>

## 2. Desenvolvimento da entrega

A [auditoria inicial](AUDITORIA-INICIAL.md) registrou o ponto de partida: o catálogo, a conta e a administração já tinham fluxos implementados, mas não homologados; RF05–RF07 não tinham rotas ou interface de notícias, embora a tabela de publicações já existisse. Na entrega em desenvolvimento, o backend incorpora rotas públicas e administrativas para notícias. A prova de uso pela interface e a verificação das regras de acesso e persistência são distintas dessa inspeção.

A versão local passou a expor o mural público e a administração de notícias, com criação, atualização e remoção lógica. A interface distingue lista vazia de falha de consulta e oferece nova tentativa. A avaliação acadêmica considera funcionalidade, qualidade técnica e segurança, responsividade e acessibilidade, dados e arquitetura, e documentação. Uma captura registra somente o estado visível; persistência, permissões, tratamento de erros e operação por teclado são verificados pelos procedimentos da matriz de validação.

<p align="right">Página 4</p>

<div style="break-after: page; page-break-after: always;"></div>

## 3. Dados e arquitetura

O navegador executa HTML, CSS e JavaScript sem framework de interface e usa Leaflet para apresentar o mapa. A aplicação consulta uma API REST JSON em Node.js/Express, sob o prefixo `/api/v1`; apenas o servidor se conecta ao PostgreSQL. A localização depende do navegador e a rota é delegada ao Google Maps. Esses serviços não são endpoints próprios da API.

O banco relacional mantém usuários, ecopontos, materiais, vínculos entre ecopontos e materiais, favoritos, avaliações, comentários e publicações. O modelo relacional permite manter integridade entre entidades, preservar vínculos na inativação de um ecoponto e separar o estado de moderação da nota e do comentário. O versionamento do esquema é tratado por migrations. A seção de dados do [PRD final](PRD-FINAL.md) complementa esta descrição.

A aplicação separa consultas públicas de operações autenticadas e administrativas. A sessão usa JWT e o servidor verifica autenticação e perfil nas rotas restritas. O servidor aplica validação de dados e parametrização de consultas; a presença desses controles no código não substitui a execução de testes. Os links publicados nas referências identificam o projeto e não atestam que a versão em produção seja a mesma do checkout P3.

<p align="right">Página 5</p>

<div style="break-after: page; page-break-after: always;"></div>

## 4. Matriz de rastreabilidade

A tabela relaciona cada RF à implementação encontrada. Os critérios de aceite estão no [PRD final](PRD-FINAL.md); procedimento, resultado obtido e status pertencem à [matriz de validação final](VALIDACAO-FINAL.md). Todos os caminhos da tabela são relativos a `/api/v1`.

| RF | Funcionalidade | Implementação / interface de integração | Figuras relacionadas |
| --- | --- | --- | --- |
| RF01 | Cadastrar ecoponto | [Formulário administrativo](../frontend/admin.js) → `POST /ecopontos`. | [23](evidencias/23-cadastro-ecoponto.png) |
| RF02 | Editar ecoponto | `beginEditPoint` e envio do formulário → `PUT /ecopontos/:id`. | [24](evidencias/24-edicao-ecoponto.png) |
| RF03 | Inativar ecoponto | `deactivatePoint` → `DELETE /ecopontos/:id`; `reactivatePoint` → `PATCH /admin/ecopontos/:id/reativar`. | [25](evidencias/25-inativacao-ecoponto.png) |
| RF04 | Listar e visualizar ecopontos | [Mapa](../frontend/script.js): `carregarEcopontos`, `criarConteudoPopup`; `GET /ecopontos` e rota pública de detalhe `GET /ecopontos/:id`. | [01](evidencias/01-mapa.png), [03](evidencias/03-legenda.png), [06](evidencias/06-detalhes.png), [34](evidencias/34-falha-api.png), [35](evidencias/35-mobile.png), [37](evidencias/37-tablet.png) |
| RF05 | Criar notícia | [Rotas de notícias](../backend/src/routes/noticias.routes.js): `save` atende `POST /admin/noticias`. | [31](evidencias/31-cadastro-noticia.png) |
| RF06 | Editar e remover notícia | `save` atende `PUT /admin/noticias/:noticiaId`; remoção em `DELETE /admin/noticias/:noticiaId`. | [32](evidencias/32-edicao-noticia.png), [33](evidencias/33-remocao-noticia.png) |
| RF07 | Exibir notícias | `list` atende `GET /noticias` no modo público. | [29](evidencias/29-noticias-publicas.png), [30](evidencias/30-noticias-vazias.png) |
| RF08 | Cadastrar usuário | [Autenticação](../frontend/auth.js): envio de `registerForm` → `POST /registro`. | [12](evidencias/12-cadastro.png), [14](evidencias/14-validacao.png) |
| RF09 | Buscar ecoponto na administração | `loadPoints` → `GET /admin/ecopontos?busca=…`. | [22](evidencias/22-listagem-ecopontos.png) |
| RF10 | Filtrar por material | `atualizarFiltroMateriais`, `carregarEcopontos` → `GET /materiais` e `GET /ecopontos?material=…`. | [02](evidencias/02-filtro.png), [03](evidencias/03-legenda.png), [35](evidencias/35-mobile.png) |
| RF11 | Localizar o ecoponto mais próximo | `navigator.geolocation.getCurrentPosition`, `selecionarMaisProximo` e `mostrarPosicaoNoMapa`. | [04](evidencias/04-geolocalizacao.png), [05](evidencias/05-geolocalizacao-negada.png) |
| RF12 | Abrir rota | `criarConteudoPopup` monta o destino no Google Maps; sem endpoint próprio de rota. | [07](evidencias/07-rota.png) |
| RF13 | Consultar e enviar avaliações | `abrirAvaliacoes`, `selecionarEstrela` e envio autenticado → `GET/POST /ecopontos/:id/avaliacoes`. | [08](evidencias/08-avaliacoes-visitante.png), [09](evidencias/09-envio-avaliacao.png) |
| RF14 | Gerenciar favoritos | [Conta](../frontend/account.js): `loadFavorites`, `toggleFavorite`, `removeFavorite` → `GET /me/favoritos` e `POST/DELETE /me/favoritos/:ecopontoId`. | [15](evidencias/15-resumo-conta.png), [19](evidencias/19-favoritos.png), [20](evidencias/20-favoritos-vazios.png) |
| RF15 | Consultar e atualizar perfil | `loadProfile` e envio do formulário → `GET/PATCH /me/perfil`. | [15](evidencias/15-resumo-conta.png), [16](evidencias/16-perfil.png) |
| RF16 | Alterar senha | Envio do formulário da conta → `PATCH /me/senha`. | [17](evidencias/17-alteracao-senha.png) |
| RF17 | Consultar histórico de avaliações | `loadReviews` → `GET /me/avaliacoes`. | [15](evidencias/15-resumo-conta.png), [18](evidencias/18-historico-avaliacoes.png) |
| RF18 | Consultar indicadores administrativos | `loadDashboard` → `GET /admin/dashboard`. | [21](evidencias/21-dashboard.png) |
| RF19 | Pesquisar, filtrar e gerenciar usuários | `loadUsers`, `changeUser` → `GET /admin/usuarios`, `PATCH /admin/usuarios/:id`. | [26](evidencias/26-usuarios.png) |
| RF20 | Moderar avaliações | `loadModeration`, `moderateItem` → `GET /admin/avaliacoes`, `PATCH /admin/avaliacoes/:id`. | [27](evidencias/27-moderacao-avaliacoes.png) |
| RF21 | Moderar comentários | `loadModeration`, `moderateItem`, `deleteComment` → `GET /admin/comentarios`, `PATCH/DELETE /admin/comentarios/:id`. | [28](evidencias/28-moderacao-comentarios.png) |
| RF22 | Consultar orientações sobre resíduos | [Conteúdo informativo](../frontend/index.html) da aba Sobre; sem endpoint próprio. | [10](evidencias/10-sobre.png), [37](evidencias/37-tablet.png) |
| RF23 | Login, sessão e logout | Envio de `loginForm` → `POST /login`; `restoreSession` → `GET /me`; `clearSession` encerra a sessão local. | [11](evidencias/11-login.png), [13](evidencias/13-login-invalido.png), [15](evidencias/15-resumo-conta.png), [37](evidencias/37-tablet.png) |

<p align="right">Página 6</p>

<div style="break-after: page; page-break-after: always;"></div>

## 5. Testes e resultados

A [matriz de validação final](VALIDACAO-FINAL.md) consolida critérios, procedimentos, resultados e limitações por RF. Os números abaixo se referem ao ambiente local de testes em 06/12/2026 e não devem ser somados como requisitos aceitos: as suítes descrevem níveis distintos e podem verificar o mesmo comportamento.

- **Navegador — área pública e conta:** 33 de 33 verificações aprovadas, sem reprovações; 24 capturas ([rodada pública](NAVEGADOR.md)).
- **Navegador — administração e notícias:** 25 de 25 verificações aprovadas, sem reprovações; 13 capturas ([rodada administrativa completa](NAVEGADOR-ADMIN.md#execução-todos)).

- **Contrato HTTP com dependências simuladas:** 60 aprovados, 0 reprovados na execução de linha de base (`npm test` em `backend`).
- **Integração HTTP com PostgreSQL real:** 9 cenários e 1 agrupador reportados pelo runner, totalizando 10 aprovados e 0 reprovados (`node --env-file=.env.test --test integration/postgres.mjs` em `backend`). O banco é local; os testes induzem a expiração de sessão e a indisponibilidade do pool.

**Segurança.** A reexecução do Gitleaks não acusou segredos nos 109 commits examinados nem nos arquivos textuais da entrega local. O `npm audit` não apontou vulnerabilidades conhecidas nas dependências do backend ou dos testes de navegador. São resultados limitados aos padrões, revisões e dependências examinados.

**Acessibilidade e responsividade.** O [ensaio complementar de teclado e layout](../e2e/layout-keyboard.mjs) aprovou os três cenários, a **360, 768 e 1280 px**, mais um agrupador do executor (4 registros aprovados, zero falhas). Com Tab e Enter, o ensaio navegou pelo mapa sem tiles, pela lista de ecopontos, por Notícias, pelo login e pelas cinco seções administrativas (painel, ecopontos, usuários, moderação e notícias), e encerrou a sessão. Não houve extravasamento horizontal na página ou nos controles ativos examinados. Esse ensaio é contabilizado separadamente das rodadas pública e administrativa.

Na [amostra de contraste](VALIDACAO-FINAL.md), os seis pares de texto e fundo da navegação e do login ficaram entre **6,25:1 e 13,03:1**. A medição não foi exaustiva; nem a amostra, nem o axe, nem os percursos de teclado testados atestam conformidade integral de acessibilidade. As coordenadas e permissões de geolocalização foram controladas no navegador; falhas de rede e respostas interceptadas são identificadas nos ensaios correspondentes.

<p align="right">Página 7</p>

<div style="break-after: page; page-break-after: always;"></div>

## 6. Evidências de interface

Os endpoints próprios mencionados nas legendas são relativos a `/api/v1`. Cada página corresponde a um PNG do navegador. As quebras são destinadas à diagramação futura; o visor Markdown pode exibir as páginas em sequência.

<p align="right">Página 8</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 01 — Mapa principal

![Interface: Mapa principal](evidencias/01-mapa.png)

*Figura 01 — Inicialização do mapa e consulta do catálogo de ecopontos. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `inicializarMapa` e `carregarEcopontos`; `GET /ecopontos`.

**Rastreabilidade:** RF04 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 9</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 02 — Filtro por material

![Interface: Filtro por material](evidencias/02-filtro.png)

*Figura 02 — Seletor de material aplicado à consulta de ecopontos. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `atualizarFiltroMateriais` e `carregarEcopontos`; `GET /materiais` e `GET /ecopontos?material=…`.

**Rastreabilidade:** RF10 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 10</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 03 — Legenda dos marcadores

![Interface: Legenda dos marcadores](evidencias/03-legenda.png)

*Figura 03 — Legenda expandida com oito tipos de resíduo identificados por nome e cor. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [index.html](../frontend/index.html): `details.legenda-mapa`; [script.js](../frontend/script.js): `criarIconeEcoponto`; sem endpoint próprio de legenda.

**Rastreabilidade:** RF04, RF10 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 11</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 04 — Geolocalização autorizada

![Interface: Geolocalização autorizada](evidencias/04-geolocalizacao.png)

*Figura 04 — Com a posição configurada no Chromium, a interface informa o nome do ecoponto mais próximo e destaca o mesmo ponto na lista. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `navigator.geolocation.getCurrentPosition`, `selecionarMaisProximo` e `mostrarPosicaoNoMapa`; sem endpoint próprio de localização.

**Rastreabilidade:** RF11 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 12</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 05 — Geolocalização negada

![Interface: Geolocalização negada](evidencias/05-geolocalizacao-negada.png)

*Figura 05 — Mensagem da interface ao negar a permissão de geolocalização no Chromium; os ecopontos podem ser consultados sem compartilhar a posição. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `mensagemErroGeolocalizacao` e `definirEstadoLocalizacao`; sem endpoint próprio de localização.

**Rastreabilidade:** RF11 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 13</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 06 — Detalhes do ecoponto

![Interface: Detalhes do ecoponto](evidencias/06-detalhes.png)

*Figura 06 — Informações do ponto selecionado no mapa, com acesso às ações relacionadas. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `criarConteudoPopup` usa dados de `GET /ecopontos`; a API também expõe `GET /ecopontos/:id`.

**Rastreabilidade:** RF04 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 14</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 07 — Rota até o ecoponto

![Interface: Rota até o ecoponto](evidencias/07-rota.png)

*Figura 07 — Ação de rota no cartão do ecoponto. O teste verifica o link acionável, as coordenadas de destino e a configuração para nova aba, sem validar o itinerário externo. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `criarConteudoPopup` gera URL para o Google Maps; sem endpoint de rota próprio.

**Rastreabilidade:** RF12 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 15</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 08 — Avaliações como visitante

![Interface: Avaliações como visitante](evidencias/08-avaliacoes-visitante.png)

*Figura 08 — Consulta pública de avaliações com indicação de login para enviar contribuição. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `abrirAvaliacoes`, `renderizarAvaliacoes` e `atualizarAcessoFormularioAvaliacao`; `GET /ecopontos/:id/avaliacoes`.

**Rastreabilidade:** RF13 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 16</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 09 — Envio autenticado de avaliação

![Interface: Envio autenticado de avaliação](evidencias/09-envio-avaliacao.png)

*Figura 09 — Fluxo da conta autenticada para selecionar a nota e enviar a avaliação. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `selecionarEstrela` e clique de `btn-enviar-avaliacao`; `POST /ecopontos/:id/avaliacoes`.

**Rastreabilidade:** RF13 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 17</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 10 — Área Sobre

![Interface: Área Sobre](evidencias/10-sobre.png)

*Figura 10 — Conteúdo orientativo sobre resíduos e descarte. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [index.html](../frontend/index.html): conteúdo da aba Sobre; [script.js](../frontend/script.js): `mudarAba`; sem endpoint próprio.

**Rastreabilidade:** RF22 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 18</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 11 — Login

![Interface: Login](evidencias/11-login.png)

*Figura 11 — Formulário de acesso por e-mail e senha. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [auth.js](../frontend/auth.js): envio de `loginForm`, `apiRequest` e `saveSession`; `POST /login`.

**Rastreabilidade:** RF23 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 19</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 12 — Cadastro

![Interface: Cadastro](evidencias/12-cadastro.png)

*Figura 12 — Formulário de registro com nome, e-mail e senha. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [auth.js](../frontend/auth.js): envio de `registerForm` e `apiRequest`; `POST /registro`.

**Rastreabilidade:** RF08 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 20</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 13 — Login inválido

![Interface: Login inválido](evidencias/13-login-invalido.png)

*Figura 13 — Retorno da tentativa de acesso com credenciais inválidas. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [auth.js](../frontend/auth.js): envio de `loginForm` e `showMessage`; `POST /login`.

**Rastreabilidade:** RF23 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 21</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 14 — Validação de formulário

![Interface: Validação de formulário](evidencias/14-validacao.png)

*Figura 14 — Retorno oferecido ao usuário para corrigir uma entrada inválida. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [index.html](../frontend/index.html): restrições nativas dos campos de cadastro (`required`, tipo e comprimento mínimo); o bloqueio ocorre antes de `POST /registro`.

**Rastreabilidade:** RF08 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 22</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 15 — Resumo da conta

![Interface: Resumo da conta](evidencias/15-resumo-conta.png)

*Figura 15 — Visão inicial das informações da conta autenticada e dos atalhos para favoritos e avaliações. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [account.js](../frontend/account.js): `refreshDashboard`; `GET /me/resumo`, `GET /me/favoritos`, `GET /me/avaliacoes` e `GET /me/perfil`.

**Rastreabilidade:** RF14, RF15, RF17, RF23 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 23</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 16 — Perfil do usuário

![Interface: Perfil do usuário](evidencias/16-perfil.png)

*Figura 16 — Área de consulta e atualização de dados do titular. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [account.js](../frontend/account.js): `loadProfile` e envio do formulário; `GET/PATCH /me/perfil`.

**Rastreabilidade:** RF15 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 24</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 17 — Alteração de senha

![Interface: Alteração de senha](evidencias/17-alteracao-senha.png)

*Figura 17 — Confirmação de troca de senha na área de segurança. O ensaio também confirmou HTTP 401 para senha atual incorreta e novo login após a troca. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [account.js](../frontend/account.js): manipulador de envio do formulário de senha; `PATCH /me/senha`.

**Rastreabilidade:** RF16, RF23 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 25</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 18 — Histórico de avaliações

![Interface: Histórico de avaliações](evidencias/18-historico-avaliacoes.png)

*Figura 18 — Lista pessoal das avaliações vinculadas aos ecopontos. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [account.js](../frontend/account.js): `loadReviews` e `renderReviews`; `GET /me/avaliacoes`.

**Rastreabilidade:** RF17 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 26</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 19 — Favoritos preenchidos

![Interface: Favoritos preenchidos](evidencias/19-favoritos.png)

*Figura 19 — Lista da conta com ecopontos já favoritados. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [account.js](../frontend/account.js): `loadFavorites`, `renderFavorites` e `removeFavorite`; `GET /me/favoritos` e `DELETE /me/favoritos/:ecopontoId`.

**Rastreabilidade:** RF14 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 27</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 20 — Favoritos vazios

![Interface: Favoritos vazios](evidencias/20-favoritos-vazios.png)

*Figura 20 — Estado da lista pessoal quando não há ecopontos salvos. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [account.js](../frontend/account.js): `loadFavorites`, `renderFavorites` e `emptyState`; `GET /me/favoritos`.

**Rastreabilidade:** RF14 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 28</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 21 — Dashboard administrativo

![Interface: Dashboard administrativo](evidencias/21-dashboard.png)

*Figura 21 — Indicadores apresentados na visão inicial da administração. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `loadDashboard`; `GET /admin/dashboard`.

**Rastreabilidade:** RF18 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 29</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 22 — Listagem administrativa de ecopontos

![Interface: Listagem administrativa de ecopontos](evidencias/22-listagem-ecopontos.png)

*Figura 22 — Lista gerencial de ecopontos com campo de busca por nome ou endereço. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `loadPoints` e `renderPoints`; `GET /admin/ecopontos?busca=…`.

**Rastreabilidade:** RF09 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 30</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 23 — Cadastro de ecoponto

![Interface: Cadastro de ecoponto](evidencias/23-cadastro-ecoponto.png)

*Figura 23 — Formulário administrativo de criação com dados de localização, atendimento e materiais. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `renderMaterials`, `selectedMaterials` e envio do formulário; `GET /materiais` e `POST /ecopontos`.

**Rastreabilidade:** RF01 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 31</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 24 — Edição de ecoponto

![Interface: Edição de ecoponto](evidencias/24-edicao-ecoponto.png)

*Figura 24 — Formulário administrativo preenchido com os dados do ponto selecionado para edição. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `beginEditPoint` e envio do formulário; `PUT /ecopontos/:id`.

**Rastreabilidade:** RF02 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 32</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 25 — Inativação de ecoponto

![Interface: Inativação de ecoponto](evidencias/25-inativacao-ecoponto.png)

*Figura 25 — Fluxo administrativo de retirada de um ponto da consulta pública. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `deactivatePoint`; `DELETE /ecopontos/:id`.

**Rastreabilidade:** RF03 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 33</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 26 — Administração de usuários

![Interface: Administração de usuários](evidencias/26-usuarios.png)

*Figura 26 — Lista de contas com busca, filtros e controles administrativos. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `loadUsers`, `renderUsers` e `changeUser`; `GET /admin/usuarios` e `PATCH /admin/usuarios/:id`.

**Rastreabilidade:** RF19 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 34</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 27 — Moderação de avaliações

![Interface: Moderação de avaliações](evidencias/27-moderacao-avaliacoes.png)

*Figura 27 — Painel de análise e mudança do estado das avaliações. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `setModerationType`, `loadModeration` e `moderateItem`; `GET /admin/avaliacoes` e `PATCH /admin/avaliacoes/:id`.

**Rastreabilidade:** RF20 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 35</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 28 — Moderação de comentários

![Interface: Moderação de comentários](evidencias/28-moderacao-comentarios.png)

*Figura 28 — Comentário pendente selecionado na fila de moderação, antes da aprovação. O ensaio confirmou que cancelar a exclusão mantém o texto público e confirmar a exclusão retira apenas o comentário, preservando a nota. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [admin.js](../frontend/admin.js): `loadModeration`, `moderateItem` e `deleteComment`; `GET /admin/comentarios` e `PATCH/DELETE /admin/comentarios/:id`.

**Rastreabilidade:** RF21 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md). A rodada também verificou que o comentário inativo não retorna à fila administrativa.

<p align="right">Página 36</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 29 — Notícias públicas

![Interface: Notícias públicas](evidencias/29-noticias-publicas.png)

*Figura 29 — Mural público de publicações do EcoMap. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [noticias.js](../frontend/noticias.js): `setupList`, `load` e `renderCard`; `GET /noticias`, atendido por `list`.

**Rastreabilidade:** RF07 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 37</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 30 — Lista de notícias vazia

![Interface: Lista de notícias vazia](evidencias/30-noticias-vazias.png)

*Figura 30 — Estado apresentado quando a consulta não retorna publicações disponíveis. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [noticias.js](../frontend/noticias.js): `setupList` e `load` tratam a lista vazia retornada por `GET /noticias`.

**Rastreabilidade:** RF07 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 38</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 31 — Cadastro administrativo de notícia

![Interface: Cadastro administrativo de notícia](evidencias/31-cadastro-noticia.png)

*Figura 31 — Formulário de publicação com título, resumo e endereço da imagem. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [noticias.js](../frontend/noticias.js): envio do formulário chama `mutate`; `POST /admin/noticias` usa `readFields` e `save`.

**Rastreabilidade:** RF05 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 39</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 32 — Edição de notícia

![Interface: Edição de notícia](evidencias/32-edicao-noticia.png)

*Figura 32 — Fluxo administrativo de alteração dos campos de uma publicação existente. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [noticias.js](../frontend/noticias.js): `editNews`, `setEditing` e `mutate`; `PUT /admin/noticias/:noticiaId` usa `save`.

**Rastreabilidade:** RF06 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 40</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 33 — Remoção de notícia

![Interface: Remoção de notícia](evidencias/33-remocao-noticia.png)

*Figura 33 — Fluxo administrativo de retirada de uma publicação do mural. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [noticias.js](../frontend/noticias.js): `removeNews` e `mutate`; `DELETE /admin/noticias/:noticiaId` inativa o registro.

**Rastreabilidade:** RF06 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR-ADMIN.md).

<p align="right">Página 41</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 34 — Falha de rede ou API

![Interface: Falha de rede ou API](evidencias/34-falha-api.png)

*Figura 34 — Estado de erro apresentado quando a consulta não está disponível. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `requisicaoPublica`, `carregarEcopontos` e `definirEstadoEcopontos`; `GET /ecopontos`.

**Rastreabilidade:** RF04 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 42</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 35 — Interface móvel

![Interface: Interface móvel](evidencias/35-mobile.png)

*Figura 35 — Organização do mapa e controles em viewport estreito. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `checarTamanhoTela`, `alternarGaveta` e `atualizarAcessibilidadeGaveta`; a adaptação da interface não tem endpoint próprio.

**Rastreabilidade:** RF04, RF10 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 43</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 36 — Foco visível com teclado

![Interface: Foco visível com teclado](evidencias/36-teclado.png)

*Figura 36 — Indicador visual no controle alcançado pela navegação por teclado. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [style.css](../frontend/style.css): regra `:focus-visible`; sem endpoint próprio.

**Rastreabilidade:** Acessibilidade transversal · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 44</p>

<div style="break-after: page; page-break-after: always;"></div>

### Figura 37 — Interface em tablet

![Interface: Interface em tablet](evidencias/37-tablet.png)

*Figura 37 — Mapa e navegação em viewport de tablet de 820 × 1180. Fonte: captura da aplicação em ambiente local de testes.*

**Código e integração:** [script.js](../frontend/script.js): `checarTamanhoTela` e `mudarAba`; sem endpoint próprio de responsividade.

**Rastreabilidade:** RF04, RF22, RF23 · [Validação por requisito](VALIDACAO-FINAL.md). **Registro do ensaio:** [Aprovado](NAVEGADOR.md).

<p align="right">Página 45</p>

<div style="break-after: page; page-break-after: always;"></div>

## 7. PRD final e declaração de uso de IA

O [PRD final](PRD-FINAL.md) define como moradores podem encontrar pontos de descarte por material e como a administração mantém o catálogo, modera contribuições e publica notícias. Especifica os 23 requisitos funcionais e seus critérios de aceite, os requisitos não funcionais, os fluxos, o modelo de dados, os riscos e o que fica fora do escopo. Suas metas orientam a homologação; os resultados observados estão na matriz de validação.

A [declaração de uso de IA](USO-DE-IA.md) registra a consulta prévia ao ChatGPT e o apoio do Codex na auditoria, na implementação, nos testes locais e na documentação. As figuras são capturas reais da aplicação, não imagens geradas por IA. A conferência acadêmica e a autorização de publicação permanecem sob responsabilidade da equipe.

**Instrução para a versão em PDF.** Após as referências, incorporar os dois documentos na íntegra no mesmo PDF: **Anexo A — PRD final** e **Anexo B — Declaração de uso de IA**. Incluir os anexos no sumário, dar continuidade à paginação e usar referências internas para que o conteúdo possa ser lido offline, sem depender de links externos.

<p align="right">Página 46</p>

<div style="break-after: page; page-break-after: always;"></div>

## 8. Conclusão

A P3 consolida em um mesmo sistema a orientação ao descarte, a gestão dos pontos, a contribuição de usuários e a comunicação por notícias. A integração com PostgreSQL e as duas rodadas locais de navegador foram aprovadas nos cenários executados (33/33 no público e 25/25 no administrativo). O ensaio complementar de teclado e layout também passou nas três larguras testadas, sem falhas. Os procedimentos e limites constam da [validação final](VALIDACAO-FINAL.md) e dos registros vinculados na seção 5. Captura disponível não equivale a aceite integral de um RF. Não houve homologação em produção ou confirmação municipal dos endereços e horários. A versão v1.0 é a versão-alvo, não uma confirmação de publicação ou de criação da tag.

<p align="right">Página 47</p>

<div style="break-after: page; page-break-after: always;"></div>

## 9. Referências

- ECOMAP SÃO LUÍS. [Repositório do projeto](https://github.com/andersoncarvalhal-eng/EcoMap) e [guia de execução](../README.md).
- ECOMAP SÃO LUÍS. [Frontend publicado](https://ecomap.pimencon.com.br/) e [endereço-base da API publicada](https://ecomap-api-mwce.onrender.com/api/v1).
- EQUIPE ECOMAP. [Auditoria inicial](AUDITORIA-INICIAL.md), [PRD final](PRD-FINAL.md), [validação final](VALIDACAO-FINAL.md) e [declaração de uso de IA](USO-DE-IA.md).
- UFMA. Desenvolvimento de Sistemas Web (EECP0036). Especificação da avaliação P3, seção 7.2, conforme enunciado de finalização.
- LEAFLET. [Documentação da biblioteca](https://leafletjs.com/reference.html).
- POSTGRESQL GLOBAL DEVELOPMENT GROUP. [Documentação do PostgreSQL](https://www.postgresql.org/docs/).

<p align="right">Página 48</p>
