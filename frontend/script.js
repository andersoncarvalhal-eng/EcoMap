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
let circuloPrecisaoUsuario = null;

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

// Camada cartográfica pública do OpenStreetMap.
// A URL oficial evita o endpoint CARTO que passou a devolver tiles "API KEY REQUIRED".
const camadaCartografica = L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        minZoom: 4,
        maxZoom: 19,
        updateWhenIdle: true,
        keepBuffer: 2
    }
);

camadaCartografica.addTo(mapa);

// Pino vetorial EcoMap com símbolo Unicode: não depende da fonte de ícones.
const ESTILOS_MATERIAIS = Object.freeze({
    reciclaveis: { cor: "#16866f", simbolo: "♻", nome: "Recicláveis" },
    eletronicos: { cor: "#3978bd", simbolo: "⚡", nome: "Eletrônicos" },
    entulho: { cor: "#bd7740", simbolo: "▦", nome: "Construção e entulho" },
    madeiras: { cor: "#93613f", simbolo: "▤", nome: "Madeiras" },
    oleo_cozinha: { cor: "#c58a24", simbolo: "◉", nome: "Óleo de cozinha" },
    pneus: { cor: "#657487", simbolo: "◎", nome: "Pneus" },
    volumosos: { cor: "#8968ad", simbolo: "▣", nome: "Resíduos volumosos" },
    poda: { cor: "#628f43", simbolo: "❧", nome: "Restos de poda" }
});

function criarIconeEcoponto(ponto) {
    const filtroAtual = document.getElementById("filtro-material")?.value || "todos";
    const codigoMaterial = filtroAtual !== "todos"
        ? filtroAtual
        : (ponto.materiais[0] || "reciclaveis");
    const estilo = ESTILOS_MATERIAIS[codigoMaterial] || ESTILOS_MATERIAIS.reciclaveis;
    const html = '<span class="ecomap-marker" style="--cor-marcador:' + estilo.cor
        + '" title="' + estilo.nome + '"><svg viewBox="0 0 44 52" aria-hidden="true" focusable="false">'
        + '<path d="M22 2C12.1 2 4 10.1 4 20c0 12.1 18 30 18 30s18-17.9 18-30C40 10.1 31.9 2 22 2Z"/>'
        + '</svg><span class="ecomap-marker-symbol" aria-hidden="true">' + estilo.simbolo
        + '</span></span>';

    return L.divIcon({
        className: "ecomap-marker-icon",
        html,
        iconSize: [44, 52],
        iconAnchor: [22, 50],
        popupAnchor: [0, -46]
    });
}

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
                icon: criarIconeEcoponto(ponto),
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

function definirEstadoLocalizacao(mensagem, tipo = "") {
    const elemento = document.getElementById("estado-localizacao");
    if (!elemento) return;
    elemento.textContent = mensagem || "";
    elemento.className = "mensagem-feedback estado-localizacao" + (tipo ? " " + tipo : "");
    elemento.hidden = !mensagem;
}

function restaurarBotaoLocalizacao(botao, htmlOriginal) {
    botao.disabled = false;
    botao.removeAttribute("aria-busy");
    botao.innerHTML = htmlOriginal;
}

function politicaBloqueiaGeolocalizacao() {
    const politica = document.permissionsPolicy || document.featurePolicy;
    if (!politica || typeof politica.allowsFeature !== "function") return false;

    try {
        return !politica.allowsFeature("geolocation");
    } catch (_erro) {
        return false;
    }
}

async function consultarPermissaoGeolocalizacao() {
    if (!navigator.permissions || typeof navigator.permissions.query !== "function") {
        return null;
    }

    try {
        const permissao = await navigator.permissions.query({ name: "geolocation" });
        return permissao.state || null;
    } catch (_erro) {
        return null;
    }
}

function mensagemErroGeolocalizacao(erro) {
    if (erro?.code === 1) {
        return "O acesso à localização foi negado. No Chrome ou Edge, clique no ícone à esquerda do endereço do site, abra Configurações do site, altere Localização para Permitir e recarregue a página. Confira também se a Localização do Windows está ativada.";
    }
    if (erro?.code === 2) {
        return "O Windows ou o dispositivo não conseguiu determinar sua posição. Ative Configurações > Privacidade e segurança > Localização no Windows e tente novamente.";
    }
    if (erro?.code === 3) {
        return "A localização demorou mais que o esperado. Confira a conexão, os serviços de localização do Windows e tente novamente.";
    }
    return "Não foi possível obter sua localização. Confira as permissões do navegador, o HTTPS e os serviços de localização do dispositivo.";
}

elementosPainel.btnLocalizacao.addEventListener("click", async function() {
    const botao = this;
    const htmlOriginal = botao.innerHTML;

    if (window.isSecureContext === false
        && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
        definirEstadoLocalizacao(
            "O navegador bloqueia a localização em endereços HTTP. Abra o EcoMap usando HTTPS ou localhost.",
            "erro"
        );
        return;
    }

    if (!navigator.geolocation
        || typeof navigator.geolocation.getCurrentPosition !== "function") {
        definirEstadoLocalizacao(
            "Este navegador não disponibiliza localização. Atualize o Chrome ou Edge e tente novamente.",
            "erro"
        );
        return;
    }

    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    botao.innerHTML = '<span class="material-symbols-rounded">hourglass_empty</span> Localizando...';
    definirEstadoLocalizacao("Verificando a permissão do navegador...");

    try {
        if (politicaBloqueiaGeolocalizacao()) {
            definirEstadoLocalizacao(
                "A política de segurança do servidor que hospeda esta página está bloqueando a geolocalização. É necessário permitir geolocation para a origem do EcoMap no cabeçalho Permissions-Policy do site.",
                "erro"
            );
            restaurarBotaoLocalizacao(botao, htmlOriginal);
            return;
        }

        const estadoPermissao = await consultarPermissaoGeolocalizacao();
        if (estadoPermissao === "denied") {
            definirEstadoLocalizacao(
                "O Chrome ou Edge está com a localização bloqueada para este site. Clique no ícone ao lado do endereço, abra Configurações do site, mude Localização para Permitir e recarregue o EcoMap.",
                "erro"
            );
            restaurarBotaoLocalizacao(botao, htmlOriginal);
            return;
        }

        definirEstadoLocalizacao("Aguardando a localização do dispositivo...");

        navigator.geolocation.getCurrentPosition(
            (posicao) => {
                const latitude = Number(posicao.coords.latitude);
                const longitude = Number(posicao.coords.longitude);
                const precisao = Number(posicao.coords.accuracy);

                if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
                    definirEstadoLocalizacao(
                        "O navegador retornou uma localização inválida. Tente novamente.",
                        "erro"
                    );
                    restaurarBotaoLocalizacao(botao, htmlOriginal);
                    return;
                }

                const posicaoUsuario = L.latLng(latitude, longitude);

                if (marcadorUsuario) mapa.removeLayer(marcadorUsuario);
                if (circuloPrecisaoUsuario) mapa.removeLayer(circuloPrecisaoUsuario);

                if (Number.isFinite(precisao) && precisao > 0 && precisao <= 5000) {
                    circuloPrecisaoUsuario = L.circle(posicaoUsuario, {
                        radius: precisao,
                        color: "#3978bd",
                        weight: 1.5,
                        opacity: 0.7,
                        fillColor: "#3978bd",
                        fillOpacity: 0.09,
                        interactive: false
                    }).addTo(mapa);
                }

                marcadorUsuario = L.circleMarker(posicaoUsuario, {
                    radius: 8,
                    fillColor: "#3978bd",
                    color: "#ffffff",
                    weight: 3,
                    opacity: 1,
                    fillOpacity: 1
                }).addTo(mapa).bindPopup("<strong>Você está aqui</strong>");

                try {
                    centralizarRotaMaisProxima(posicaoUsuario);
                } catch (erroMapa) {
                    console.error("EcoMap: não foi possível enquadrar o ecoponto mais próximo.", erroMapa);
                    mapa.setView(posicaoUsuario, 14);
                    marcadorUsuario.openPopup();
                }

                const precisaoTexto = Number.isFinite(precisao) && precisao > 0
                    ? " (precisão aproximada de " + Math.round(precisao) + " m)"
                    : "";
                const tipoEstado = Number.isFinite(precisao) && precisao > 1500
                    ? "aviso"
                    : "sucesso";

                definirEstadoLocalizacao(
                    "Localização encontrada" + precisaoTexto + ". O ecoponto mais próximo foi destacado.",
                    tipoEstado
                );

                restaurarBotaoLocalizacao(botao, htmlOriginal);
                if (window.innerWidth <= 600 && !elementosPainel.painel.classList.contains("painel-recolhido")) {
                    alternarGaveta();
                }
            },
            (erro) => {
                console.warn("EcoMap: falha ao obter localização do dispositivo.", {
                    code: erro?.code,
                    message: erro?.message
                });
                definirEstadoLocalizacao(mensagemErroGeolocalizacao(erro), "erro");
                restaurarBotaoLocalizacao(botao, htmlOriginal);
            },
            {
                enableHighAccuracy: false,
                timeout: 30000,
                maximumAge: 30000
            }
        );
    } catch (erro) {
        console.error("EcoMap: erro ao verificar ou iniciar geolocalização.", erro);
        definirEstadoLocalizacao(
            "O navegador não conseguiu iniciar a localização. Recarregue a página, confira as permissões e tente novamente.",
            "erro"
        );
        restaurarBotaoLocalizacao(botao, htmlOriginal);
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
let requisicaoAvaliacoesAtual = 0;
let retornarParaAvaliacaoAposLogin = false;

// Remove os registros legados que eram armazenados apenas no navegador do visitante.
try {
    window.localStorage.removeItem("ecomap-avaliacoes-v1");
} catch (erro) {
    console.warn("EcoMap: não foi possível limpar avaliações locais antigas.", erro);
}

function criarMensagemEstado(texto, classe = "estado-avaliacoes") {
    const mensagem = document.createElement("p");
    mensagem.className = classe;
    mensagem.textContent = texto;
    return mensagem;
}

function atualizarAcessoFormularioAvaliacao() {
    const autenticado = window.EcoMapAuth?.isAuthenticated?.() === true;
    const formulario = document.getElementById("avaliacao-autenticada");
    const convite = document.getElementById("avaliacao-visitante");

    if (formulario) formulario.hidden = !autenticado;
    if (convite) convite.hidden = autenticado;
}

function renderizarAvaliacoes(ponto, avaliacoes, container) {
    container.replaceChildren();
    container.setAttribute("aria-busy", "false");

    if (avaliacoes.length === 0) {
        container.appendChild(
            criarMensagemEstado("Nenhuma avaliação publicada ainda.")
        );
        return;
    }

    avaliacoes.forEach((avaliacao) => {
        const card = document.createElement("article");
        card.className = "comentario-card";

        const cabecalho = document.createElement("div");
        cabecalho.className = "comentario-header";

        const autor = document.createElement("span");
        autor.className = "comentario-autor";
        autor.textContent = avaliacao.autor || "Usuário";

        const data = document.createElement("span");
        data.className = "comentario-data";
        const dataAvaliacao = avaliacao.data || "";
        const dataConvertida = dataAvaliacao ? new Date(dataAvaliacao) : null;
        data.textContent = dataConvertida && !Number.isNaN(dataConvertida.getTime())
            ? dataConvertida.toLocaleDateString("pt-BR")
            : dataAvaliacao;

        cabecalho.append(autor, data);

        const estrelas = document.createElement("div");
        estrelas.className = "estrelas-exibicao";
        estrelas.setAttribute("role", "img");
        estrelas.setAttribute("aria-label", "Avaliação: " + avaliacao.nota + " de 5 estrelas");

        for (let i = 1; i <= 5; i++) {
            const estrela = document.createElement("span");
            estrela.className = "material-symbols-rounded" + (i <= avaliacao.nota ? "" : " vazia");
            estrela.setAttribute("aria-hidden", "true");
            estrela.textContent = "star";
            estrelas.appendChild(estrela);
        }

        card.append(cabecalho, estrelas);

        if (typeof avaliacao.texto === "string" && avaliacao.texto.trim()) {
            const texto = document.createElement("p");
            texto.className = "comentario-texto";
            texto.textContent = avaliacao.texto.trim();
            card.appendChild(texto);
        }

        container.appendChild(card);
    });
}

function mostrarErroCarregamento(container, indexEcoponto) {
    container.replaceChildren();
    container.setAttribute("aria-busy", "false");
    container.appendChild(
        criarMensagemEstado(
            "Não foi possível carregar as avaliações. Verifique sua conexão e tente novamente.",
            "estado-avaliacoes estado-erro"
        )
    );

    const botaoTentarNovamente = document.createElement("button");
    botaoTentarNovamente.type = "button";
    botaoTentarNovamente.className = "btn-secundario btn-tentar-novamente";
    botaoTentarNovamente.textContent = "Tentar novamente";
    botaoTentarNovamente.addEventListener("click", () => abrirAvaliacoes(indexEcoponto));
    container.appendChild(botaoTentarNovamente);
}

function mostrarMensagemAvaliacao(texto, tipo = "") {
    const mensagem = document.getElementById("mensagem-avaliacao");
    mensagem.textContent = texto;
    mensagem.className = "mensagem-feedback" + (tipo ? " " + tipo : "");
    mensagem.setAttribute("role", tipo === "erro" ? "alert" : "status");
}

async function abrirAvaliacoes(indexEcoponto) {
    const ponto = ecopontos[indexEcoponto];
    if (!ponto) return;

    ecopontoEmAvaliacao = indexEcoponto;
    document.getElementById("titulo-avaliacoes").textContent = ponto.nome;
    document.getElementById("texto-avaliacao").value = "";
    mostrarMensagemAvaliacao("");
    selecionarEstrela(0);
    atualizarAcessoFormularioAvaliacao();

    const container = document.getElementById("container-comentarios");
    const numeroRequisicao = ++requisicaoAvaliacoesAtual;
    container.setAttribute("aria-busy", "true");
    container.replaceChildren(criarMensagemEstado("Carregando avaliações..."));

    document.querySelectorAll(".aba-btn").forEach((btn) => btn.classList.remove("ativo"));
    document.querySelectorAll(".conteudo-aba").forEach((aba) => aba.classList.remove("ativa"));
    document.getElementById("aba-avaliacoes").classList.add("ativa");

    if (window.innerWidth <= 600 && elementosPainel.painel.classList.contains("painel-recolhido")) {
        alternarGaveta();
    }

    try {
        const payload = await requisicaoPublica(
            "/ecopontos/" + encodeURIComponent(ponto.id) + "/avaliacoes"
        );
        if (numeroRequisicao !== requisicaoAvaliacoesAtual) return;

        if (!Array.isArray(payload.avaliacoes)) {
            throw new Error("A API retornou uma lista de avaliações inválida.");
        }

        renderizarAvaliacoes(ponto, payload.avaliacoes, container);
    } catch (erro) {
        if (numeroRequisicao !== requisicaoAvaliacoesAtual) return;
        console.error("Erro ao carregar avaliações:", erro);
        mostrarErroCarregamento(container, indexEcoponto);
    }
}

// As estrelas são botões reais: funcionam com Tab, Enter e Espaço.
function selecionarEstrela(nota) {
    notaSelecionada = nota;
    const estrelas = document.querySelectorAll("#seletor-estrelas .estrela");

    estrelas.forEach((estrela, index) => {
        const selecionada = index < nota;
        estrela.classList.toggle("ativa", selecionada);
        estrela.setAttribute("aria-pressed", String(index + 1 === nota));
    });

    if (nota > 0) mostrarMensagemAvaliacao("");
}

document.getElementById("btn-login-avaliacao").addEventListener("click", () => {
    retornarParaAvaliacaoAposLogin = true;
    mudarAba("login");
});

window.addEventListener("ecomap:account-updated", (event) => {
    atualizarAcessoFormularioAvaliacao();

    if (retornarParaAvaliacaoAposLogin && event.detail?.user && ecopontoEmAvaliacao !== null) {
        retornarParaAvaliacaoAposLogin = false;
        const indexAtual = ecopontoEmAvaliacao;
        abrirAvaliacoes(indexAtual).then(() => {
            mostrarMensagemAvaliacao(
                "Você entrou na sua conta. Agora pode enviar sua avaliação.",
                "sucesso"
            );
        });
    }
});

document.getElementById("btn-enviar-avaliacao").addEventListener("click", async (event) => {
    const auth = window.EcoMapAuth;

    if (ecopontoEmAvaliacao === null) {
        mostrarMensagemAvaliacao("Selecione um ecoponto antes de enviar sua avaliação.", "erro");
        return;
    }

    if (!auth?.isAuthenticated?.()) {
        atualizarAcessoFormularioAvaliacao();
        mostrarMensagemAvaliacao("Entre na sua conta para enviar uma avaliação.", "erro");
        return;
    }

    if (notaSelecionada === 0) {
        mostrarMensagemAvaliacao("Selecione uma nota de 1 a 5 estrelas antes de enviar.", "erro");
        document.querySelector("#seletor-estrelas .estrela")?.focus();
        return;
    }

    const ponto = ecopontos[ecopontoEmAvaliacao];
    const texto = document.getElementById("texto-avaliacao").value.trim();
    const botao = event.currentTarget;
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");

    try {
        const result = await auth.request(
            "/ecopontos/" + encodeURIComponent(ponto.id) + "/avaliacoes",
            {
                method: "POST",
                body: JSON.stringify({ nota: notaSelecionada, comentario: texto })
            }
        );

        const indexAtual = ecopontoEmAvaliacao;
        await abrirAvaliacoes(indexAtual);
        mostrarMensagemAvaliacao(
            result.message || "Sua avaliação foi enviada para moderação.",
            "sucesso"
        );
        window.dispatchEvent(new Event("ecomap:reviews-updated"));
    } catch (erro) {
        mostrarMensagemAvaliacao(
            erro.message || "Não foi possível enviar sua avaliação.",
            "erro"
        );
    } finally {
        botao.disabled = false;
        botao.removeAttribute("aria-busy");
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
