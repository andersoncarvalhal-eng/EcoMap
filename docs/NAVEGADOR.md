# Validação no navegador — área pública e conta

Playwright/Chromium, frontend em http://127.0.0.1:5500 e API em http://localhost:10000/api/v1 com PostgreSQL local de testes. Conta e dados fictícios por execução. Não usa credenciais administrativas. Veja os fluxos 21–33 no [relatório administrativo](./NAVEGADOR-ADMIN.md).

**Execução (2026-12-06T18:57:04.669Z):** 33 verificações, 33 aprovadas, 0 reprovadas; 24 capturas. Capturas de casos reprovados registram o estado observado, não o aceite.

Coordenadas e permissão de localização configuradas no Chromium; falhas de rede e expiração induzidas no navegador. Em RF12 foi verificado o link acionável e seu destino, sem depender do carregamento do Google Maps. Os fluxos internos usam a API real. A verificação de teclado cobre a abertura da seção Sobre, não toda a interface.

    npm ci --prefix e2e
    $env:E2E_CHROMIUM = "$env:LOCALAPPDATA/ms-playwright/chromium-1194/chrome-win/chrome.exe"
    node e2e/browser-public.mjs

| Verificação | Status | Resultado observado | Evidência |
| --- | --- | --- | --- |
| RF04 — mapa e marcadores reais | Aprovado | 23 marcadores, aba Notícias presente e cobertura de tiles conferida antes da captura. | [01-mapa.png](./evidencias/01-mapa.png) |
| axe — mapa desktop | Aprovado | Sem violações automáticas; 2 regras com revisão manual. | — |
| RF10 — filtro por material | Aprovado | 4 marcadores compatíveis com eletronicos. | [02-filtro.png](./evidencias/02-filtro.png) |
| RF04/RF10 — legenda textual | Aprovado | Comportamento esperado observado. | [03-legenda.png](./evidencias/03-legenda.png) |
| RF11 — localização autorizada e ponto mais próximo | Aprovado | Comportamento esperado observado. | [04-geolocalizacao.png](./evidencias/04-geolocalizacao.png) |
| RF11 — localização negada | Aprovado | Comportamento esperado observado. | [05-geolocalizacao-negada.png](./evidencias/05-geolocalizacao-negada.png) |
| RF04 — lista acessível sem biblioteca cartográfica | Aprovado | Falha induzida no script da Leaflet; a lista permaneceu alimentada pela API real. | — |
| RF04 — detalhes do ecoponto | Aprovado | Comportamento esperado observado. | [06-detalhes.png](./evidencias/06-detalhes.png) |
| RF12 — ação de rota e destino | Aprovado | Link acionável, coordenadas conferidas, nova aba configurada; entrega do itinerário pelo provedor não validada. | [07-rota.png](./evidencias/07-rota.png) |
| RF13 — consulta como visitante | Aprovado | Comportamento esperado observado. | [08-avaliacoes-visitante.png](./evidencias/08-avaliacoes-visitante.png) |
| RF22 — Sobre e informações sobre resíduos | Aprovado | Comportamento esperado observado. | [10-sobre.png](./evidencias/10-sobre.png) |
| axe — Sobre desktop | Aprovado | Sem violações automáticas; 2 regras com revisão manual. | — |
| RF23 — formulário de login | Aprovado | Comportamento esperado observado. | [11-login.png](./evidencias/11-login.png) |
| axe — login desktop | Aprovado | Sem violações automáticas; 2 regras com revisão manual. | — |
| RF23 — login inválido | Aprovado | Comportamento esperado observado. | [13-login-invalido.png](./evidencias/13-login-invalido.png) |
| RF08 — formulário de cadastro | Aprovado | Comportamento esperado observado. | [12-cadastro.png](./evidencias/12-cadastro.png) |
| RF08 — campos vazios, e-mail inválido e senha curta | Aprovado | Comportamento esperado observado. | [14-validacao.png](./evidencias/14-validacao.png) |
| RF08 — cadastro real e duplicidade | Aprovado | Comportamento esperado observado. | — |
| RF23 — login real, resumo e sessão após recarga | Aprovado | Comportamento esperado observado. | [15-resumo-conta.png](./evidencias/15-resumo-conta.png) |
| RF23 — acesso administrativo negado à conta comum | Aprovado | API real respondeu HTTP 403. | — |
| RF15 — perfil editado e persistente | Aprovado | Comportamento esperado observado. | [16-perfil.png](./evidencias/16-perfil.png) |
| RF16/RF23 — validações, troca de senha e logout | Aprovado | Senha atual incorreta: HTTP 401; alteração: HTTP 200; novo login confirmado. | [17-alteracao-senha.png](./evidencias/17-alteracao-senha.png) |
| RF14 — salvar e consultar favorito | Aprovado | Comportamento esperado observado. | [19-favoritos.png](./evidencias/19-favoritos.png) |
| RF14 — remover favorito e exibir estado vazio | Aprovado | Comportamento esperado observado. | [20-favoritos-vazios.png](./evidencias/20-favoritos-vazios.png) |
| RF13 — rejeitar ausência de nota e enviar avaliação | Aprovado | Comportamento esperado observado. | [09-envio-avaliacao.png](./evidencias/09-envio-avaliacao.png) |
| RF17 — avaliação persistida no histórico | Aprovado | Comportamento esperado observado. | [18-historico-avaliacoes.png](./evidencias/18-historico-avaliacoes.png) |
| RF23 — expiração local de sessão | Aprovado | Expiração induzida no navegador; JWT no servidor não alterado. | — |
| RF04 — falha de API, cache e recuperação | Aprovado | Falha induzida no GET de ecopontos; cache e recuperação observados. | [34-falha-api.png](./evidencias/34-falha-api.png) |
| Responsividade — celular 390×844 | Aprovado | Mapa, Sobre e login navegáveis, sem rolagem horizontal no documento. | [35-mobile.png](./evidencias/35-mobile.png) |
| axe — mapa celular | Aprovado | Sem violações automáticas; 2 regras com revisão manual. | — |
| Responsividade — tablet 820×1180 | Aprovado | Mapa, Sobre e login navegáveis, sem rolagem horizontal no documento. | [37-tablet.png](./evidencias/37-tablet.png) |
| Responsividade — desktop 1440×900 | Aprovado | Mapa, Sobre e login navegáveis, sem rolagem horizontal no documento. | — |
| Teclado — aba Sobre, Enter e foco visível | Aprovado | Comportamento esperado observado. | [36-teclado.png](./evidencias/36-teclado.png) |

## Axe (WCAG 2.0/2.1 A e AA)

A rodada inicial sinalizou a região rolável de Sobre sem foco por teclado (scrollable-region-focusable em #aba-info). A correção de foco foi integrada durante a homologação; os resultados acima são da nova rodada.

| Tela | Regra | Impacto | Nós | Seletores (até 8) |
| --- | --- | --- | ---: | --- |

## Observação sobre RF15

Em uma rodada anterior, uma edição imediata após abrir Perfil recebeu confirmação, mas o nome original permaneceu após recarga. A interface agora impede a edição nessa janela. O teste atrasa a consulta real sem substituir o resultado, confirma que o campo e o botão não permitem salvar, libera o GET e confere o conteúdo do PATCH e a persistência após recarga.
