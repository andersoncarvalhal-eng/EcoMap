/* ==========================================================================
   1. DADOS DOS ECOPONTOS
   ========================================================================== */
let ecopontos = [];
let materiaisDisponiveis = [];
const API_BASE_URL = String(window.ECOMAP_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
let requisicaoEcopontosAtual = 0;

async function requisicaoPublica(path) {
    if (!API_BASE_URL) {
        throw new Error("A API do EcoMap não está configurada para este endereço.");
    }

    let response;
    try {
        response = await fetch(API_BASE_URL + path, {
            method: "GET",
            headers: { Accept: "application/json" }
        });
    } catch (_error) {
        throw new Error("Não foi possível conectar à API do EcoMap.");
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload.message || "A API não conseguiu concluir a consulta.");
    }
    return payload;
}

function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

function normalizarEcoponto(item) {
    if (!item || typeof item !== "object") return null;

    const lat = Number(item.latitude);
    const lng = Number(item.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    return {
        id: item.id,
        nome: String(item.nome || "Ecoponto"),
        lat,
        lng,
        materiais: Array.isArray(item.materiais) ? item.materiais : [],
        horario: String(item.horario_funcionamento || "Horário não informado"),
        endereco: String(item.endereco || "Endereço não informado"),
        contato: item.contato ?? null,
        avaliacoes: []
    };
}

function atualizarFiltroMateriais(materiais) {
    const select = document.getElementById("filtro-material");
    const valorAnterior = select.value;

    select.replaceChildren(new Option("Mostrar todos os materiais", "todos"));
    materiais.forEach((material) => {
        if (!material || typeof material.codigo !== "string") return;
        select.add(new Option(material.nome || material.codigo, material.codigo));
    });

    const valorExiste = Array.from(select.options).some((option) => option.value === valorAnterior);
    select.value = valorExiste ? valorAnterior : "todos";
}

const ECOPONTOS_CACHE_KEY = "ecomap-ecopontos-cache-v1";
const MATERIAIS_CACHE_KEY = "ecomap-materiais-cache-v1";

function lerCacheJSON(chave) {
    try {
        const conteudo = window.localStorage.getItem(chave);
        return conteudo ? JSON.parse(conteudo) : null;
    } catch (_erro) {
        return null;
    }
}

function salvarCacheJSON(chave, dados) {
    try {
        window.localStorage.setItem(chave, JSON.stringify(dados));
    } catch (erro) {
        console.warn("Não foi possível atualizar o cache local do EcoMap:", erro);
    }
}

function definirEstadoEcopontos(mensagem, tipo = "") {
    const elemento = document.getElementById("estado-ecopontos");
    if (!elemento) return;
    elemento.textContent = mensagem;
    elemento.className = "mensagem-feedback" + (tipo ? " " + tipo : "");
    elemento.hidden = !mensagem;
}

/* ==========================================================================
   2. CONFIGURAÇÃO GLOBAL DO MAPA
   ========================================================================== */
let marcadores = [];
let marcadorUsuario = null;

const mapa = L.map("mapa", {
    zoomControl: false,
    preferCanvas: true,
    zoomSnap: 0.5,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 80
}).setView([-2.53073, -44.30261], 11);

L.control.zoom({ position: "topright" }).addTo(mapa);
L.control.scale({
    position: "bottomright",
    metric: true,
    imperial: false,
    maxWidth: 100
}).addTo(mapa);

// Base cartográfica clara do CARTO (Positron), com créditos mantidos no mapa.
const camadaCartografica = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attribution/">CARTO</a>',
        subdomains: "abcd",
        minZoom: 4,
        maxZoom: 20,
        detectRetina: true,
        updateWhenIdle: true,
        keepBuffer: 3
    }
);

const camadaAlternativa = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        subdomains: "abc",
        maxZoom: 19,
        updateWhenIdle: true,
        keepBuffer: 3
    }
);

let errosCamadaCartografica = 0;
let camadaAlternativaAtivada = false;

camadaCartografica.on("tileload", () => {
    errosCamadaCartografica = 0;
});

camadaCartografica.on("tileerror", () => {
    errosCamadaCartografica += 1;

    if (errosCamadaCartografica >= 4 && !camadaAlternativaAtivada) {
        camadaAlternativaAtivada = true;
        if (mapa.hasLayer(camadaCartografica)) {
            mapa.removeLayer(camadaCartografica);
        }
        camadaAlternativa.addTo(mapa);
        console.warn("EcoMap: usando o mapa alternativo do OpenStreetMap.");
    }
});

camadaCartografica.addTo(mapa);

// Pino vetorial próprio: permanece nítido em telas comuns e de alta densidade.
const iconeEcoponto = L.divIcon({
    className: "ecomap-marker-icon",
    html: '<span class="ecomap-marker"><svg viewBox="0 0 44 52" aria-hidden="true" focusable="false"><path d="M22 2C12.1 2 4 10.1 4 20c0 12.1 18 30 18 30s18-17.9 18-30C40 10.1 31.9 2 22 2Z"/></svg><span class="material-symbols-rounded" aria-hidden="true">recycling</span></span>',
    iconSize: [44, 52],
    iconAnchor: [22, 50],
    popupAnchor: [0, -46]
});

function obterEspacamentoEnquadramentoMapa() {
    const painel = document.getElementById("painel");

    if (window.innerWidth <= 600) {
        return {
            paddingTopLeft: [18, 22],
            paddingBottomRight: [18, 112]
        };
    }

    const larguraPainel = Math.ceil(painel?.getBoundingClientRect().width || 420);
    return {
        paddingTopLeft: [larguraPainel + 42, 36],
        paddingBottomRight: [36, 36]
    };
}

function enquadrarEcopontosNoMapa() {
    if (marcadores.length === 0) return;

    if (marcadores.length === 1) {
        mapa.setView(marcadores[0].getLatLng(), 14, { animate: false });
        return;
    }

    const limites = L.featureGroup(marcadores).getBounds();
    if (!limites.isValid()) return;

    const zoomMaximo = marcadores.length <= 4 ? 13.5 : 12.5;
    mapa.fitBounds(limites, {
        ...obterEspacamentoEnquadramentoMapa(),
        maxZoom: zoomMaximo,
        animate: false
    });
}


/* ==========================================================================
   3. RENDERIZAÇÃO DOS PINOS
   ========================================================================== */
function criarConteudoPopup(ponto, index) {
    const linkRotaDinamico = `https://www.google.com/maps/dir/?api=1&destination=${ponto.lat},${ponto.lng}`;
    const nome = escaparHtml(ponto.nome);
    const endereco = escaparHtml(ponto.endereco);
    const horario = escaparHtml(ponto.horario);
    const id = escaparHtml(ponto.id);
    const favorito = window.EcoMapAuth?.isFavorite?.(ponto.id) === true;

    return `
        <div class="popup-moderno">
            <h3>${nome}</h3>
            <div class="info-linha"><span class="material-symbols-rounded">location_on</span> <span>${endereco}</span></div>
            <div class="info-linha"><span class="material-symbols-rounded">schedule</span> <span>${horario}</span></div>

            <div class="botoes-popup">
                <a href="${linkRotaDinamico}" target="_blank" rel="noopener noreferrer" class="btn-rota">
                    <span class="material-symbols-rounded">directions_car</span> Traçar Rota
                </a>
                <button class="btn-secundario btn-favorito" style="height: 44px;" onclick="window.EcoMapAuth && window.EcoMapAuth.toggleFavorite('${id}')">
                    <span class="material-symbols-rounded">${favorito ? "favorite" : "favorite_border"}</span>
                    ${favorito ? "Remover dos favoritos" : "Salvar favorito"}
                </button>
                <button class="btn-secundario" style="height: 44px;" onclick="abrirAvaliacoes(${index})">
                    <span class="material-symbols-rounded">star</span> Ver Avaliações
                </button>
            </div>
        </div>
    `;
}

async function carregarEcopontos(filtro = "todos") {
    const numeroRequisicao = ++requisicaoEcopontosAtual;
    definirEstadoEcopontos("Carregando ecopontos...");

    try {
        let dadosRecebidos;
        let usandoCache = false;

        try {
            const payload = await requisicaoPublica("/ecopontos");
            if (!Array.isArray(payload.ecopontos)) {
                throw new Error("A API retornou uma lista de ecopontos inválida.");
            }
            dadosRecebidos = payload.ecopontos;
            salvarCacheJSON(ECOPONTOS_CACHE_KEY, dadosRecebidos);
        } catch (erroApi) {
            const cache = lerCacheJSON(ECOPONTOS_CACHE_KEY);
            if (!Array.isArray(cache)) throw erroApi;
            dadosRecebidos = cache;
            usandoCache = true;
        }

        if (numeroRequisicao !== requisicaoEcopontosAtual) return;

        const todosEcopontos = dadosRecebidos
            .map(normalizarEcoponto)
            .filter(Boolean);
        const novosEcopontos = filtro === "todos"
            ? todosEcopontos
            : todosEcopontos.filter((ponto) => ponto.materiais.includes(filtro));

        marcadores.forEach((marcador) => mapa.removeLayer(marcador));
        marcadores = [];
        ecopontos = novosEcopontos;

        ecopontos.forEach((ponto, index) => {
            const marcador = L.marker([ponto.lat, ponto.lng], {
                icon: iconeEcoponto,
                title: ponto.nome,
                alt: ponto.nome,
                riseOnHover: true,
                keyboard: true,
                autoPanOnFocus: false
            }).addTo(mapa);

            ponto.marcador = marcador;
            marcador.bindPopup(criarConteudoPopup(ponto, index), {
                maxWidth: 290,
                minWidth: 220,
                autoPan: true,
                keepInView: true
            });
            marcador.on("popupopen", () => {
                marcador.getElement()?.classList.add("ecomap-marker-aberto");
            });
            marcador.on("popupclose", () => {
                marcador.getElement()?.classList.remove("ecomap-marker-aberto");
            });
            marcadores.push(marcador);
        });

        enquadrarEcopontosNoMapa();

        if (usandoCache) {
            definirEstadoEcopontos(
                "API indisponível. Exibindo a última lista salva.",
                "erro"
            );
        } else if (ecopontos.length === 0) {
            definirEstadoEcopontos(
                filtro === "todos"
                    ? "Nenhum ecoponto ativo foi encontrado."
                    : "Nenhum ecoponto encontrado para este material."
            );
        } else {
            definirEstadoEcopontos("");
        }
    } catch (erro) {
        if (numeroRequisicao !== requisicaoEcopontosAtual) return;
        console.error("Erro ao carregar ecopontos da API:", erro);
        definirEstadoEcopontos(
            "Não foi possível carregar os ecopontos. Verifique sua conexão e tente novamente.",
            "erro"
        );
    }
}


/* ==========================================================================
   4. INTERFACE E CONTROLES DE NAVEGAÇÃO
   ========================================================================== */
const elementosPainel = {
    painel: document.getElementById('painel'),
    btnTogglePainel: document.getElementById('btn-toggle-painel'),
    selectFiltro: document.getElementById('filtro-material'),
    btnLocalizacao: document.getElementById('btn-localizacao')
};

// Alternância de Abas (Tabs)
function mudarAba(abaId) {
    document.querySelectorAll('.aba-btn').forEach(btn => btn.classList.remove('ativo'));
    document.querySelectorAll('.conteudo-aba').forEach(aba => aba.classList.remove('ativa'));

    document.querySelector(`.aba-btn[onclick="mudarAba('${abaId}')"]`).classList.add('ativo');
    document.getElementById(`aba-${abaId}`).classList.add('ativa');

    if (window.innerWidth <= 600 && elementosPainel.painel.classList.contains('painel-recolhido')) {
        alternarGaveta();
    }
}

// Interações do Filtro
elementosPainel.selectFiltro.addEventListener('change', (e) => {
    carregarEcopontos(e.target.value);
    
    if (window.innerWidth <= 600 && !elementosPainel.painel.classList.contains('painel-recolhido')) {
        alternarGaveta();
    }
});

// Alternância entre telas de Login e Cadastro
function alternarFormulario(tela) {
    const telaLogin = document.getElementById('tela-login');
    const telaCadastro = document.getElementById('tela-cadastro');

    if (tela === 'cadastro') {
        telaLogin.style.display = 'none';
        telaCadastro.style.display = 'block';
    } else {
        telaCadastro.style.display = 'none';
        telaLogin.style.display = 'block';
    }
}
/* ==========================================================================
   5. LÓGICA DE GEOLOCALIZAÇÃO E ROTAS
   ========================================================================== */
function centralizarRotaMaisProxima(posicaoUsuario) {
    let menorDistancia = Infinity;
    let ecopontoMaisProximo = null;

    // Busca matemática do Ecoponto ativo mais próximo
    ecopontos.forEach(ponto => {
        if (ponto.marcador && mapa.hasLayer(ponto.marcador)) {
            const posicaoEcoponto = L.latLng(ponto.lat, ponto.lng);
            const distancia = posicaoUsuario.distanceTo(posicaoEcoponto);

            if (distancia < menorDistancia) {
                menorDistancia = distancia;
                ecopontoMaisProximo = ponto;
            }
        }
    });

    if (ecopontoMaisProximo) {
        const areaVisivel = L.latLngBounds([posicaoUsuario, [ecopontoMaisProximo.lat, ecopontoMaisProximo.lng]]);
        
        const painel = document.getElementById("painel");
        const compensacaoTela = window.innerWidth > 600
            ? {
                paddingTopLeft: [Math.ceil((painel?.getBoundingClientRect().width || 420) + 42), 48],
                paddingBottomRight: [36, 36],
                maxZoom: 14
            }
            : {
                paddingTopLeft: [20, 24],
                paddingBottomRight: [20, 112],
                maxZoom: 14
            };

        mapa.fitBounds(areaVisivel, compensacaoTela);

        setTimeout(() => ecopontoMaisProximo.marcador.openPopup(), 500);
    } else {
        mapa.setView(posicaoUsuario, 14);
        marcadorUsuario.openPopup();
    }
}

elementosPainel.btnLocalizacao.addEventListener('click', function() {
    const btn = this;
    const estadoOriginal = btn.innerHTML;
    btn.innerHTML = '<span class="material-symbols-rounded">hourglass_empty</span> Buscando...';

    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
            (posicao) => {
                const posicaoUsuario = L.latLng(posicao.coords.latitude, posicao.coords.longitude);

                // Gerenciamento do Marcador do Usuário
                if (marcadorUsuario) mapa.removeLayer(marcadorUsuario);
                marcadorUsuario = L.circleMarker(posicaoUsuario, {
                    radius: 9,
                    fillColor: "#245d48",
                    color: "#ffffff",
                    weight: 3,
                    opacity: 1,
                    fillOpacity: 1
                }).addTo(mapa).bindPopup("<strong>Você está aqui</strong>");

                centralizarRotaMaisProxima(posicaoUsuario);

                // Restauração da Interface
                btn.innerHTML = estadoOriginal;
                if (window.innerWidth <= 600) alternarGaveta();
            },
            (erro) => {
                alert("Não foi possível acessar seu GPS. Verifique as permissões de localização do navegador.");
                btn.innerHTML = estadoOriginal;
            }
        );
    } else {
        alert("Seu navegador não suporta geolocalização.");
        btn.innerHTML = estadoOriginal;
    }
});


/* ==========================================================================
   6. RESPONSIVIDADE MOBILE (Gaveta Deslizante)
   ========================================================================== */
function atualizarAcessibilidadeGaveta() {
    const recolhido = elementosPainel.painel.classList.contains('painel-recolhido');
    elementosPainel.btnTogglePainel.setAttribute('aria-expanded', String(!recolhido));
    elementosPainel.btnTogglePainel.setAttribute(
        'aria-label',
        recolhido ? 'Expandir painel' : 'Recolher painel'
    );
}

function alternarGaveta() {
    if (window.innerWidth <= 600) {
        elementosPainel.painel.classList.toggle('painel-recolhido');
        document.body.classList.toggle('is-recolhido');
        atualizarAcessibilidadeGaveta();
    }
}

function checarTamanhoTela() {
    const mobile = window.innerWidth <= 600;
    elementosPainel.painel.classList.toggle('painel-recolhido', mobile);
    document.body.classList.toggle('is-recolhido', mobile);
    atualizarAcessibilidadeGaveta();

    window.requestAnimationFrame(() => {
        mapa.invalidateSize({ pan: false });
    });
}

elementosPainel.btnTogglePainel.addEventListener('click', alternarGaveta);

window.addEventListener('load', checarTamanhoTela);
window.addEventListener('resize', checarTamanhoTela);

// Carrega materiais e ecopontos diretamente da API/PostgreSQL.
async function inicializarMapa() {
    let materiaisCarregados = false;

    try {
        const payload = await requisicaoPublica("/materiais");
        if (!Array.isArray(payload.materiais)) {
            throw new Error("A API retornou uma lista de materiais inválida.");
        }

        materiaisDisponiveis = payload.materiais;
        atualizarFiltroMateriais(materiaisDisponiveis);
        salvarCacheJSON(MATERIAIS_CACHE_KEY, materiaisDisponiveis);
        materiaisCarregados = true;
    } catch (erro) {
        console.error("Erro ao carregar materiais da API:", erro);
        const cacheMateriais = lerCacheJSON(MATERIAIS_CACHE_KEY);
        if (Array.isArray(cacheMateriais)) {
            materiaisDisponiveis = cacheMateriais;
            atualizarFiltroMateriais(materiaisDisponiveis);
            materiaisCarregados = true;
        }
    }

    await carregarEcopontos(elementosPainel.selectFiltro.value || "todos");

    if (!materiaisCarregados && ecopontos.length > 0) {
        definirEstadoEcopontos(
            "Os ecopontos foram carregados, mas não foi possível carregar os filtros de materiais.",
            "erro"
        );
    }
}

inicializarMapa();
/* ==========================================================================
   7. LÓGICA DE AVALIAÇÕES E COMENTÁRIOS
   ========================================================================== */
let ecopontoEmAvaliacao = null;
let notaSelecionada = 0;
const CHAVE_AVALIACOES = 'ecomap-avaliacoes-v1';
let requisicaoAvaliacoesAtual = 0;

// Os comentários iniciais permanecem no código. Novas avaliações são salvas
// no navegador do visitante (localStorage), não em um servidor compartilhado.
function lerAvaliacoesSalvas() {
    const conteudo = window.localStorage.getItem(CHAVE_AVALIACOES);
    if (!conteudo) return {};

    const dados = JSON.parse(conteudo);
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        throw new Error('O armazenamento de avaliações possui um formato inválido.');
    }
    return dados;
}

function obterAvaliacoesDoPonto(ponto) {
    const dadosSalvos = lerAvaliacoesSalvas();
    const avaliacoesSalvas = dadosSalvos[ponto.nome] ?? [];

    if (!Array.isArray(avaliacoesSalvas)) {
        throw new Error('A lista de avaliações deste ecoponto está inválida.');
    }

    return [...(ponto.avaliacoes ?? []), ...avaliacoesSalvas];
}

function criarMensagemEstado(texto, classe = 'estado-avaliacoes') {
    const mensagem = document.createElement('p');
    mensagem.className = classe;
    mensagem.textContent = texto;
    return mensagem;
}

function renderizarAvaliacoes(ponto, avaliacoes, container) {
    container.replaceChildren();
    container.setAttribute('aria-busy', 'false');

    if (avaliacoes.length === 0) {
        container.appendChild(
            criarMensagemEstado('Nenhuma avaliação ainda. Seja o primeiro!')
        );
        return;
    }

    [...avaliacoes].reverse().forEach((avaliacao) => {
        const card = document.createElement('article');
        card.className = 'comentario-card';

        const cabecalho = document.createElement('div');
        cabecalho.className = 'comentario-header';

        const autor = document.createElement('span');
        autor.className = 'comentario-autor';
        autor.textContent = avaliacao.autor || 'Visitante';

        const data = document.createElement('span');
        data.className = 'comentario-data';
        const dataAvaliacao = avaliacao.data || '';
        const dataConvertida = dataAvaliacao ? new Date(dataAvaliacao) : null;
        data.textContent = dataConvertida && !Number.isNaN(dataConvertida.getTime())
            ? dataConvertida.toLocaleDateString('pt-BR')
            : dataAvaliacao;

        cabecalho.append(autor, data);

        const estrelas = document.createElement('div');
        estrelas.className = 'estrelas-exibicao';
        estrelas.setAttribute('role', 'img');
        estrelas.setAttribute('aria-label', `Avaliação: ${avaliacao.nota} de 5 estrelas`);

        for (let i = 1; i <= 5; i++) {
            const estrela = document.createElement('span');
            estrela.className = `material-symbols-rounded${i <= avaliacao.nota ? '' : ' vazia'}`;
            estrela.setAttribute('aria-hidden', 'true');
            estrela.textContent = 'star';
            estrelas.appendChild(estrela);
        }

        const texto = document.createElement('p');
        texto.className = 'comentario-texto';
        // textContent evita que comentários digitados sejam interpretados como HTML.
        texto.textContent = avaliacao.texto || 'Sem comentários adicionais.';

        card.append(cabecalho, estrelas, texto);
        container.appendChild(card);
    });
}

function mostrarErroCarregamento(container, indexEcoponto) {
    container.replaceChildren();
    container.setAttribute('aria-busy', 'false');
    container.appendChild(
        criarMensagemEstado(
            'Não foi possível carregar as avaliações. Verifique o armazenamento do navegador e tente novamente.',
            'estado-avaliacoes estado-erro'
        )
    );

    const botaoTentarNovamente = document.createElement('button');
    botaoTentarNovamente.type = 'button';
    botaoTentarNovamente.className = 'btn-secundario btn-tentar-novamente';
    botaoTentarNovamente.textContent = 'Tentar novamente';
    botaoTentarNovamente.addEventListener('click', () => abrirAvaliacoes(indexEcoponto));
    container.appendChild(botaoTentarNovamente);
}

function mostrarMensagemAvaliacao(texto, tipo = '') {
    const mensagem = document.getElementById('mensagem-avaliacao');
    mensagem.textContent = texto;
    mensagem.className = `mensagem-feedback${tipo ? ` ${tipo}` : ''}`;
    mensagem.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
}

async function abrirAvaliacoes(indexEcoponto) {
    const ponto = ecopontos[indexEcoponto];
    if (!ponto) return;

    ecopontoEmAvaliacao = indexEcoponto;
    document.getElementById('titulo-avaliacoes').innerText = ponto.nome;
    document.getElementById('texto-avaliacao').value = '';
    mostrarMensagemAvaliacao('');
    selecionarEstrela(0);

    const container = document.getElementById('container-comentarios');
    const numeroRequisicao = ++requisicaoAvaliacoesAtual;
    container.setAttribute('aria-busy', 'true');
    container.replaceChildren(criarMensagemEstado('Carregando avaliações...'));

    document.querySelectorAll('.aba-btn').forEach(btn => btn.classList.remove('ativo'));
    document.querySelectorAll('.conteudo-aba').forEach(aba => aba.classList.remove('ativa'));
    document.getElementById('aba-avaliacoes').classList.add('ativa');

    if (window.innerWidth <= 600 && elementosPainel.painel.classList.contains('painel-recolhido')) {
        alternarGaveta();
    }

    try {
        const payload = await requisicaoPublica(
            '/ecopontos/' + encodeURIComponent(ponto.id) + '/avaliacoes'
        );
        if (numeroRequisicao !== requisicaoAvaliacoesAtual) return;

        if (!Array.isArray(payload.avaliacoes)) {
            throw new Error('A API retornou uma lista de avaliações inválida.');
        }

        const avaliacoesLocais = obterAvaliacoesDoPonto(ponto);
        renderizarAvaliacoes(ponto, [...payload.avaliacoes, ...avaliacoesLocais], container);
    } catch (erro) {
        if (numeroRequisicao !== requisicaoAvaliacoesAtual) return;
        console.error('Erro ao carregar avaliações:', erro);

        try {
            const avaliacoesLocais = obterAvaliacoesDoPonto(ponto);
            if (avaliacoesLocais.length > 0) {
                renderizarAvaliacoes(ponto, avaliacoesLocais, container);
                return;
            }
        } catch (_erroLocal) {
            // A mensagem abaixo cobre falha na API e no armazenamento local.
        }

        mostrarErroCarregamento(container, indexEcoponto);
    }
}

// As estrelas são botões reais: funcionam com Tab, Enter e Espaço.
function selecionarEstrela(nota) {
    notaSelecionada = nota;
    const estrelas = document.querySelectorAll('#seletor-estrelas .estrela');

    estrelas.forEach((estrela, index) => {
        const selecionada = index < nota;
        estrela.classList.toggle('ativa', selecionada);
        estrela.setAttribute('aria-pressed', String(index + 1 === nota));
    });

    if (nota > 0) mostrarMensagemAvaliacao('');
}

// Usuários autenticados gravam a avaliação no PostgreSQL. Visitantes preservam o modo local legado.
document.getElementById('btn-enviar-avaliacao').addEventListener('click', async (event) => {
    if (ecopontoEmAvaliacao === null) {
        mostrarMensagemAvaliacao('Selecione um ecoponto antes de enviar sua avaliação.', 'erro');
        return;
    }

    if (notaSelecionada === 0) {
        mostrarMensagemAvaliacao('Selecione uma nota de 1 a 5 estrelas antes de enviar.', 'erro');
        document.querySelector('#seletor-estrelas .estrela')?.focus();
        return;
    }

    const ponto = ecopontos[ecopontoEmAvaliacao];
    const texto = document.getElementById('texto-avaliacao').value.trim();
    const auth = window.EcoMapAuth;

    if (auth?.isAuthenticated()) {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const result = await auth.request(
                '/ecopontos/' + encodeURIComponent(ponto.id) + '/avaliacoes',
                {
                    method: 'POST',
                    body: JSON.stringify({ nota: notaSelecionada, comentario: texto })
                }
            );

            const indexAtual = ecopontoEmAvaliacao;
            await abrirAvaliacoes(indexAtual);
            mostrarMensagemAvaliacao(result.message || 'Sua avaliação foi registrada.', 'sucesso');
            window.dispatchEvent(new Event('ecomap:reviews-updated'));
        } catch (erro) {
            mostrarMensagemAvaliacao(erro.message || 'Não foi possível enviar sua avaliação.', 'erro');
        } finally {
            button.disabled = false;
        }
        return;
    }

    const novaAvaliacao = {
        autor: 'Visitante',
        nota: notaSelecionada,
        texto: texto || 'Sem comentários adicionais.',
        data: new Date().toLocaleDateString('pt-BR')
    };

    try {
        const dadosSalvos = lerAvaliacoesSalvas();
        const avaliacoesDoPonto = dadosSalvos[ponto.nome] ?? [];

        if (!Array.isArray(avaliacoesDoPonto)) {
            throw new Error('A lista de avaliações deste ecoponto está inválida.');
        }

        dadosSalvos[ponto.nome] = [...avaliacoesDoPonto, novaAvaliacao];
        window.localStorage.setItem(CHAVE_AVALIACOES, JSON.stringify(dadosSalvos));

        const container = document.getElementById('container-comentarios');
        const avaliacoesAtualizadas = [
            ...(ponto.avaliacoes ?? []),
            ...dadosSalvos[ponto.nome]
        ];
        renderizarAvaliacoes(ponto, avaliacoesAtualizadas, container);

        document.getElementById('texto-avaliacao').value = '';
        selecionarEstrela(0);
        mostrarMensagemAvaliacao('Esta avaliação foi salva somente neste navegador. Entre na sua conta para registrar no EcoMap.', 'sucesso');
    } catch (erro) {
        console.error('Erro ao salvar avaliação:', erro);
        mostrarMensagemAvaliacao(
            'Não foi possível salvar sua avaliação neste navegador. Verifique o armazenamento e tente novamente.',
            'erro'
        );
    }
});

function atualizarPopupsEcopontos() {
    ecopontos.forEach((ponto, index) => {
        if (ponto.marcador) {
            ponto.marcador.setPopupContent(criarConteudoPopup(ponto, index));
        }
    });
}

window.EcoMapMap = {
    refreshFavoritePopups: atualizarPopupsEcopontos,
    async refreshEcopontos() {
        return carregarEcopontos(elementosPainel.selectFiltro.value || "todos");
    },
    async focusEcoponto(ecopontoId) {
        elementosPainel.selectFiltro.value = 'todos';
        await carregarEcopontos('todos');
        const ponto = ecopontos.find((item) => item.id === ecopontoId);
        if (!ponto) return;

        mudarAba('mapa');
        mapa.setView([ponto.lat, ponto.lng], 15);
        if (ponto.marcador) ponto.marcador.openPopup();
    }
};
