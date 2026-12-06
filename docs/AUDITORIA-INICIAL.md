# Auditoria inicial — 06/12/2026
Base de comparação: origin/main, 66e7d1a. A pasta inicialmente aberta era um protótipo React/Vite sem .git, backend ou migrations. Foi preservada. O repositório indicado foi clonado separadamente; status limpo antes da criação da branch entrega/p3-finalizacao.

## Inventário e lacunas antes das mudanças
- Frontend estático HTML/CSS/JS com Leaflet; config local aponta para API :10000. Render em produção. Sem etapa de build do frontend.
- API Express/Node 22+, pg, JWT, scrypt, CORS com allowlist, helmet e rate limiting. Banco PostgreSQL: três migrations versionadas, seed, executor com checksum, transações e trava.
- RF01–04, RF08–10 e RF13–21: telas/rotas presentes; implementação não equivale a aprovação. RF11–12 e RF22–23: fluxos de localização, rota externa, conteúdo educativo e sessão presentes, exigem teste de navegador. Disponibilidade do mapa não deve impedir acesso aos dados.
- RF05–07 ausentes nas rotas e interface, embora a migration 001 já crie publicacoes.
- Sete arquivos de testes Node no backend. Nenhuma suíte de navegador ou evidência PNG no checkout inicial. CI verifica JS e suíte Node. Necessário distinguir doubles de conexão PostgreSQL real.
- README, guia de arquitetura/transição e documentação da API disponíveis. Não foram localizados PRD V2, relatório Sprint 3 ou PDF no checkout. Prioridades originais e distribuição de trabalho não podem ser deduzidas. O log contém Anderson Carvalhal e andersoncarvalhal-dev; não atribuir os demais commits por suposição.
- Node 26.13.1 e npm 11.20.0 presentes. PostgreSQL não está no PATH; localizar/iniciar cluster exclusivo. .env.example indica banco remoto; substituir orientação local. Lockfile em backend.
- Revisar erros HTTP, permissões, histórico de segredos, renderização de entradas externas, teclado/contraste e estados de falha. Ainda sem resultado de homologação nesta linha de base.

## Endpoints iniciais (prefixo /api/v1)
- GET /me/resumo
- GET /me/perfil
- PATCH /me/perfil
- PATCH /me/senha
- GET /me/favoritos
- POST /me/favoritos/:ecopontoId
- DELETE /me/favoritos/:ecopontoId
- GET /me/avaliacoes
- GET /admin/dashboard
- GET /admin/usuarios
- PATCH /admin/usuarios/:id
- GET /admin/comentarios
- PATCH /admin/comentarios/:id
- DELETE /admin/comentarios/:id
- DELETE /admin/comentarios
- GET /admin/avaliacoes
- PATCH /admin/avaliacoes/:id
- POST /registro
- POST /login
- GET /materiais
- GET /ecopontos
- GET /ecopontos/:id
- GET /admin/ecopontos
- POST /ecopontos
- PUT /ecopontos/:id
- PATCH /admin/ecopontos/:id/reativar
- DELETE /ecopontos/:id
- GET / (identificação da API)
- GET /health (estado da API e conexão PostgreSQL)
- GET /me
- GET /ecopontos/:id/avaliacoes
- POST /ecopontos/:id/avaliacoes
