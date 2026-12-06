# EcoMap São Luís — Documento de Requisitos do Produto

**Entrega:** P3 · versão-alvo v1.0 · 06/12/2026<br>
**Instituição:** Universidade Federal do Maranhão (UFMA), Engenharia da Computação<br>
**Disciplina:** Desenvolvimento de Sistemas Web (EECP0036), turma 24N12, 2026.2 · Professor Renan Sousa Freire

Este PRD define o que a entrega deve permitir e como decidir se atende ao objetivo. Não é um laudo de aprovação. A [auditoria inicial](AUDITORIA-INICIAL.md) descreve o ponto de partida; por exemplo, a tabela de publicações já existia, mas as notícias ainda não tinham interface nem rotas na base auditada.

## 1. Visão, problema e público

Antes de sair com um móvel velho ou uma garrafa de óleo usado, o morador precisa saber **qual ponto aceita o material, onde fica e quando funciona**. Um marcador sem endereço ou horário não resolve essa decisão. O EcoMap reúne essas informações em uma consulta pública, permite guardar locais e mantém um canal de atualização administrado. A proposta é evitar deslocamentos inúteis; o sistema não garante que o ponto esteja aberto em tempo real.

| Persona ilustrativa | Situação | Resultado de que precisa |
|---|---|---|
| Rosa, moradora que acessa pelo celular | Tem óleo de cozinha para descartar e não quer criar conta nem compartilhar sua localização. | Encontrar por material, ler o endereço e o horário e abrir a rota. |
| Pedro, morador que descarta recicláveis com frequência | Quer voltar a um ponto conhecido e contar como foi a visita. | Reabrir um favorito e acompanhar sua avaliação sem expor dados da conta. |
| Luana, gestora do cadastro | Um ecoponto mudou o horário; há um aviso a publicar e comentários para revisar. | Atualizar um registro, comunicar a mudança e controlar o que aparece ao público. |

## 2. Objetivos e métricas da entrega

São **metas de aceite**, não métricas já alcançadas. Usar uma base local com dados conhecidos e registrar o cenário e a evidência antes de computar cada resultado.

| Objetivo | Como medir | Meta |
|---|---|---|
| Permitir decidir onde descartar sem conta | Concluir três tarefas: achar ponto para material conhecido, encontrar o mais próximo com permissão e obter um endereço com localização negada. | 3/3 tarefas concluídas por visitante. |
| Manter a consulta pública coerente com a curadoria | Após recarregar a tela pública em outra sessão, comparar o resultado antes/depois de editar um horário, inativar um ponto, remover uma notícia e moderar um comentário. | 4/4 mudanças refletidas; nenhum item ocultado permanece visível. |
| Entregar as funções previstas sem reduzir o escopo | Contar IDs com aceite demonstrado, não arquivos ou testes unitários. Contabilizar falhas, bloqueios e casos não executados à parte. | 23/23 RFs homologados; nenhum aprovado só por inspeção de código. |

## 3. Escopo e prioridades

**Dentro:** catálogo de São Luís, busca e mapa, notícias, conta pessoal e ferramentas administrativas dos RF01–RF23. Visitantes consultam; contas comuns também gerenciam seus dados e contribuem; administradores mantêm o catálogo e moderam o conteúdo.

**Fora:** (1) agendamento ou contratação de coleta domiciliar; (2) navegação curva a curva ou cálculo de itinerário próprio; (3) aplicativo nativo ou mapas offline; (4) gestão de campanhas e avaliações de notícias/campanhas — a previsão dessas entidades no esquema não cria requisito de interface.

**Prioridade para a P3: obrigatória para todos os 23 RFs.** RF01–RF08 vêm do PRD V2 segundo o enunciado. RF09–RF23 foram registrados na Sprint 3 e não são opcionais. A versão integral do V2 não foi localizada no clone: não se atribuem aqui pesos históricos, categorias MoSCoW ou responsáveis retroativos.

## 4. Requisitos funcionais e critérios de aceite

Os critérios abaixo descrevem comportamentos observáveis. Em toda gravação, confirmar a persistência por nova consulta. Em operação privada, repetir sem sessão e com perfil insuficiente quando aplicável: a API deve negar sem alterar dados. Uma falha de rede deve produzir mensagem de erro, não uma confirmação falsa; diferenciar resposta vazia de falha na consulta.

| ID | Requisito | Critério de aceite da P3 |
|---|---|---|
| RF01 | Cadastrar ecoponto (admin) | Informar nome, endereço, coordenadas, horário e materiais válidos; o novo ponto aparece com os mesmos dados. Nome em branco ou latitude fora de −90 a 90 não cria registro. |
| RF02 | Editar ecoponto (admin) | Alterar horário e materiais de um ponto e consultar novamente o mesmo ID; os demais dados permanecem. Edição inválida preserva a versão anterior. |
| RF03 | Inativar ecoponto (admin) | Inativar retira o ponto das consultas públicas sem apagar seu cadastro; a administração ainda o encontra e pode reativá-lo. |
| RF04 | Listar e visualizar ecopontos | Sem login, abrir um ponto ativo e conferir endereço, horário e materiais. Se a camada cartográfica falhar mas houver dados disponíveis, continuar a consulta sem depender dos marcadores. |
| RF05 | Criar notícia (admin) | Com título, resumo e URL válida de imagem, salvar uma publicação visível na consulta pública. Rejeitar título vazio, campos acima dos limites e URL inválida, sem registro parcial. |
| RF06 | Editar e remover notícia (admin) | Editar título ou resumo e verificar a alteração; cancelar a confirmação de remoção mantém a notícia, confirmar a retira da consulta pública. |
| RF07 | Consultar notícias | Sem login, ler título, resumo, imagem e data de cada publicação visível. Diferenciar carregamento, ausência de notícias e erro com nova tentativa; imagem quebrada não impede ler o texto. |
| RF08 | Cadastrar usuário | Nome, e-mail e senha válidos criam conta comum. E-mail já cadastrado, inclusive com caixa diferente, não cria outra; campos vazios e senha fora de 8–128 caracteres são rejeitados. |
| RF09 | Buscar ecopontos na administração | Buscar parte de nome e depois parte de endereço conhecido; cada resultado corresponde ao termo. Sem correspondência, mostrar estado vazio; limpar a busca restaura a lista. |
| RF10 | Filtrar por resíduo | Com dois pontos que aceitam materiais distintos, aplicar filtro e conferir que só o compatível aparece; retirar filtro restaura o conjunto. Nenhum resultado não é erro de API. |
| RF11 | Encontrar o mais próximo | Com posição autorizada e dois pontos ativos a distâncias diferentes, destacar o mais próximo pela distância geográfica, não pelo tempo de viagem. Se o usuário negar permissão ou não houver posição, informar e manter a consulta manual. |
| RF12 | Traçar rota | Ao acionar a rota nos detalhes, abrir o serviço externo com as coordenadas do ponto escolhido como destino, sem exigir login. Não prometer instruções de trajeto sem o provedor externo. |
| RF13 | Consultar e enviar avaliação | Visitante lê avaliações públicas, mas não envia. Conta ativa envia nota inteira de 1 a 5, com ou sem comentário; rejeitar 0 e 6. Nova nota do mesmo usuário para o mesmo local não duplica o voto. |
| RF14 | Gerenciar favoritos | Adicionar, consultar após entrar novamente e remover um ponto; adicioná-lo duas vezes não duplica o favorito. A lista de outra conta permanece inalterada. |
| RF15 | Consultar e atualizar perfil | A conta vê os próprios dados, atualiza nome ou telefone e lê a alteração após recarregar. Nome inválido não sobrescreve o anterior. O formulário não concede perfil ADMIN. |
| RF16 | Alterar senha | Exigir senha atual correta e nova senha válida; após sucesso, a nova permite login e a anterior não. Senha atual incorreta não modifica a credencial. |
| RF17 | Consultar histórico de avaliações | A conta vê as próprias notas associadas aos respectivos pontos, inclusive após nova sessão; outra conta sem avaliações recebe histórico vazio, não dados alheios. |
| RF18 | Consultar indicadores (admin) | Com totais conhecidos de usuários, pontos ativos/inativos e avaliações pendentes, o painel exibe os números da base; usuário comum não acessa os indicadores pela API. |
| RF19 | Gerenciar usuários (admin) | Buscar por nome ou e-mail, filtrar por perfil e situação, alterar perfil ou ativação de outra conta e conferir a persistência. Impedir alteração do próprio perfil administrativo e preservar pelo menos um administrador ativo. |
| RF20 | Moderar avaliações (admin) | Listar por estado e aprovar ou rejeitar nota pendente. Em nova consulta pública, apenas aprovadas participam da listagem e da média. |
| RF21 | Moderar comentários (admin) | Aprovar, rejeitar ou ocultar comentário; somente texto aprovado e ativo pode aparecer publicamente, vinculado a uma avaliação também visível quando for de ecoponto. Exclusão lógica preserva o registro. |
| RF22 | Consultar informações sobre resíduos | Visitante acessa a área informativa e identifica tipos de resíduos e orientações de descarte sem dar permissão de localização. |
| RF23 | Login, sessão e logout | Credenciais válidas abrem a conta e a sessão sobrevive ao recarregamento da aba. Login incorreto ou conta inativa não inicia sessão. Token expirado exige novo login; sair remove a sessão local e o acesso pela interface. |

## 5. Requisitos não funcionais

| ID | Meta mensurável e método de verificação |
|---|---|
| RNF01 · Contraste | Em cada par de cor de texto comum/fundo das telas públicas, de conta e administrativas, medir razão de pelo menos 4,5:1, inclusive para erros. |
| RNF02 · Semântica | Em todas as telas da P3: 100% dos campos com rótulo associado, das imagens informativas com alternativa textual e das mensagens de erro com identificação além de cor. Inspecionar a árvore de acessibilidade e conferir os nomes em contexto. |
| RNF03 · Teclado | Nos três fluxos da seção 7, completar todas as etapas com teclado, sem perda de foco visível, aprisionamento em modal nem controle essencial inalcançável; ao fechar diálogo o foco deve voltar a um controle útil. |
| RNF04 · Responsividade | Conferir mapa/lista, conta, notícias e painel em larguras de 360, 768 e 1280 px: nenhuma rolagem horizontal da página nem botão essencial cortado. |
| RNF05 · Autorização e sigilo | Para cada rota privada testar ausência/expiração do token; para cada rota administrativa repetir com conta comum. Zero operações não autorizadas bem-sucedidas e zero senhas, tokens ou URLs com credenciais em arquivos entregues e no histórico revisado. |
| RNF06 · Integridade | Em banco local vazio, aplicar todas as migrações; na segunda execução, zero migrações reaplicadas e zero duplicatas do seed. E-mail e pares usuário/ponto sujeitos à unicidade devem continuar únicos após repetição da operação. |
| RNF07 · Falhas externas | Simular (1) tiles indisponíveis com API acessível, (2) localização negada e (3) API desconectada: 3/3 cenários com mensagem ou alternativa adequada e zero gravações apresentadas falsamente como salvas. |

## 6. Histórias de usuário

| História | RFs | Aceite da história |
|---|---|---|
| Como Rosa, quero saber onde levar óleo antes de sair de casa. | RF04, RF10, RF22 | Ler a orientação, selecionar o material e obter endereço e horário de um ponto compatível sem autenticar. |
| Como visitante em um bairro desconhecido, quero sair em direção ao ponto mais próximo. | RF11, RF12 | Autorizar a posição e abrir a rota para o ponto destacado; se negar, ainda conseguir selecionar o destino manualmente. |
| Como Pedro, quero entrar na minha conta sem deixar meus dados acessíveis após sair. | RF08, RF23 | Cadastrar conta comum, entrar, sair e verificar que a interface da conta não reabre os dados sem autenticação. |
| Como morador frequente, quero guardar e depois retirar um local da minha lista. | RF14 | O ponto aparece uma só vez na nova sessão; após remoção, não aparece mais. |
| Como morador, quero avaliar minha visita mesmo sem escrever um comentário. | RF13, RF17 | Enviar nota válida sem texto e encontrá-la no próprio histórico; o visitante não publica em nome de outro. |
| Como titular, quero corrigir meu contato e trocar minha senha. | RF15, RF16 | Consultar telefone atualizado em nova leitura e autenticar com a nova senha somente após confirmar a atual. |
| Como gestora, quero manter localização e horário corretos sem perder registros antigos. | RF01, RF02, RF03, RF09 | Criar, localizar por endereço, editar e inativar; o público deixa de ver o ponto e a gestora ainda o encontra. |
| Como gestora, quero que um aviso corrigido chegue ao público e saia do ar quando não for mais válido. | RF05, RF06, RF07 | Criar e editar o aviso, conferir o texto como visitante e confirmar que a remoção o retira do mural. |
| Como moderadora, quero decidir separadamente sobre notas e textos antes da exibição. | RF18, RF20, RF21 | Conferir a pendência no painel, aprovar a nota e rejeitar o comentário; o público vê a nota, não o texto. |
| Como administradora, quero impedir que uma conta inativa continue usando operações restritas. | RF19, RF23 | Encontrar a conta pelo e-mail, inativá-la e verificar que não obtém acesso à operação autenticada. |

## 7. Fluxos principais

**Escolher ecoponto e iniciar rota**

```mermaid
flowchart TD
    A[Consultar ecopontos ativos] --> B[Filtrar por material]
    B --> C{Usar localização?}
    C -->|Autorizada e disponível| D[Destacar o mais próximo]
    C -->|Não ou indisponível| E[Escolher manualmente]
    D --> F[Ler endereço e horário]
    E --> F
    F --> G[Abrir rota para o destino]
```

**Avaliar e moderar**

```mermaid
flowchart TD
    A[Abrir avaliações do ponto] --> B{Sessão ativa?}
    B -->|Não| C[Ler avaliações públicas ou entrar]
    C -->|Login válido| D[Informar nota e comentário opcional]
    B -->|Sim| D
    D --> E[API valida e grava como pendente]
    E --> F[Admin decide sobre nota e texto]
    F --> G[Consulta pública mostra apenas conteúdo aprovado e ativo]
```

**Publicar e retirar notícia**

```mermaid
flowchart LR
    A[Admin preenche notícia] --> B{Campos válidos?}
    B -->|Não| A
    B -->|Sim| C[Gravar publicação]
    C --> D[Visitante consulta o mural]
    C --> E[Admin edita ou pede remoção]
    E -->|Edição salva| D
    E -->|Remoção confirmada| F[Notícia fora da consulta pública]
```

## 8. Dados e armazenamento

O PostgreSQL é a fonte de verdade. O navegador apresenta o resultado da API e mantém a sessão na aba; não decide o papel do usuário nem substitui o banco para favoritos e avaliações. O esquema físico está nas [migrações SQL](../backend/src/db/migrations/).

| Entidade | Campos e relações relevantes |
|---|---|
| usuarios | UUID, nome, email único ignorando caixa, senha_hash, telefone, tipo COMUM/ADMIN, ativo e datas. |
| ecopontos | UUID, nome, endereco, latitude, longitude, horario_funcionamento, contato, ativo, criado_por, atualizado_por e datas. A inativação preserva referências. |
| materiais / ecoponto_materiais | Código único, nome, descrição, ícone e situação do material; chave composta ecoponto_id/material_id representa a relação N:N. |
| publicacoes | UUID, titulo (até 200), resumo (até 500), conteudo, imagem_url, ativo, data_publicacao, autoria e datas. A imagem é referenciada por URL. |
| ecopontos_favoritos | Chave composta usuario_id/ecoponto_id e data_cadastro. Favoritar não cria outra cópia do ponto. |
| avaliacoes_ecoponto | UUID, usuario_id, ecoponto_id, nota 1–5, datas, status, moderado_por e moderado_em. Um voto por usuário/ponto. |
| comentarios | UUID, usuario_id, conteudo, um alvo (ecoponto_id ou publicacao_id), status, ativo, moderador e datas. Texto e nota têm estados de moderação próprios. |
| campanhas / avaliacoes_conteudo | Tabelas previstas no modelo: período, título e descrição da campanha; avaliação ligada a uma publicação ou campanha. Não implicam interface de campanha na P3. |
| schema_migrations | Arquivo aplicado e checksum preservam a ordem e permitem detectar alteração de uma migração executada. |

## 9. Arquitetura e decisões

| Decisão preservada | Justificativa e implicação |
|---|---|
| Frontend estático HTML/CSS/JavaScript | Preserva as telas existentes sem criar um segundo app nem exigir compilação. Leaflet exibe o mapa, OpenStreetMap fornece a cartografia; o destino é enviado ao Google Maps para traçar a rota. Consultar dados não deve depender da disponibilidade dos tiles. |
| API REST JSON em Node.js 22+ / Express, prefixo /api/v1 | Um único servidor valida entradas e permissões das telas pública, pessoal e administrativa. O navegador nunca recebe acesso direto ao PostgreSQL. |
| PostgreSQL com driver pg e SQL parametrizado | Relações entre pontos, materiais e usuários exigem integridade e consultas conjuntas; chaves únicas e transações protegem as gravações. As migrações versionadas tornam o ambiente local reproduzível sem copiar produção. |
| JWT Bearer e senhas com scrypt e salt | O servidor verifica token, situação e permissão da conta; esconder controles não substitui autorização. O frontend usa sessionStorage para a sessão da aba. |
| Site estático, API e banco separados | Permite atualizar as camadas sem redistribuir todo o sistema. Impõe configuração explícita de origem (CORS), URL da API e segredos por ambiente. |

## 10. Plano de sprints e responsabilidades

Os recortes abaixo orientam a entrega; não reconstituem um cronograma individual que não consta do clone.

| Recorte | Trabalho e critério de saída | Responsabilidade |
|---|---|---|
| Base do PRD V2 | Revisar RF01–RF08, modelo relacional e operações de catálogo. Mapear lacunas entre especificação e código. | Equipe EcoMap; divisão histórica por pessoa não confirmada. |
| Sprint 3 | Preservar RF09–RF23 (mapa, conta e administração); conferir compatibilidade das telas e regras de acesso. | Equipe EcoMap; ver contribuições identificáveis abaixo. |
| Finalização P3 | Completar notícias e revisão transversal; testar os 23 RFs com browser/API/banco local e documentar resultados, inclusive falhas. | Equipe EcoMap; indicar donos de correções e revisão na homologação. |
| Fechamento da v1.0 | Revisar evidências e PDF, conferir composição do pacote e fixar a revisão entregue somente após homologação e autorização. | Equipe EcoMap; responsável pela liberação a confirmar. |

**Equipe atual e atribuições identificáveis:**

- **Anderson Carvalhal Pimenta** — o histórico sob o nome “Anderson Carvalhal” registra, entre outros, CI de testes (`2ad7ef6`), exclusão administrativa de comentários (`9eedb9a`), correção do painel (`bda2a2a`) e documentação (`90b83fe`).
- **Cauã Gabriel Santos Barros**, **Deyvison Sousa Nogueira** e **Wendel Davi Reis Costa** — integrantes informados pela missão. O histórico disponível não permite individualizar suas frentes; confirmar com a equipe, sem inferir ausência de contribuição.

O identificador Git `andersoncarvalhal-dev` também aparece no histórico; não se atribui automaticamente essa conta a uma pessoa.

## 11. Riscos e mitigação

| Risco | Mitigação e verificação |
|---|---|
| Permissão de localização negada ou cartografia externa indisponível | Manter lista/endereço, informar o que falhou e permitir seleção manual; homologar com permissão negada e tiles bloqueados separadamente. |
| Base inacessível ou API mal configurada | Testar conexão local e origem permitida, diferenciar falha de lista vazia e permitir nova consulta. Nunca usar o banco publicado para ensaios. |
| Dados ou comandos administrativos expostos | Autorizar na API, validar entradas, manter segredos fora do Git e revisar o histórico sem revelar valores; se houver exposição, revogar e rotacionar. |
| Conteúdo impróprio ou informação desatualizada | Moderar notas e textos e permitir edição/inativação do catálogo; verificar a visão pública após cada alteração. |
| Demonstração não reproduzível ou atribuída à versão errada | Relacionar cada RF a um teste e ambiente, separar mocks de integração real e conferir o pacote com a revisão homologada antes de autorizar a tag. |

## 12. Histórico de versões e referências

| Marco | Referência e alcance |
|---|---|
| PRD V2 | RF01–RF08 conforme missão acadêmica; documento original não localizado na auditoria. |
| Sprint 3 | Extensão com RF09–RF23 conforme missão. Não há aqui reclassificação das prioridades originais. |
| Base auditada | `66e7d1a` (29/11/2026), revisão de origem registrada na auditoria. |
| PRD final da P3 | 06/12/2026. Consolida o escopo e o aceite para a **versão pretendida** v1.0; não representa publicação de tag, pacote ou aprovação. |

[Repositório EcoMap](https://github.com/andersoncarvalhal-eng/EcoMap) · [site público](https://ecomap.pimencon.com.br/) · [saúde da API publicada](https://ecomap-api-mwce.onrender.com/api/v1/health) · [execução local e documentação](../README.md)
