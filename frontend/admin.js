(() => {
    "use strict";

    const root = document.getElementById("tela-conta");
    const adminTab = document.getElementById("btn-admin-tab");
    const adminPanel = root?.querySelector('[data-account-panel="admin"]');
    const ecopontoForm = document.getElementById("admin-ecoponto-form");

    if (!root || !adminTab || !adminPanel || !ecopontoForm || !window.EcoMapAuth) return;

    const materialContainer = document.getElementById("admin-materiais");
    const pointList = document.getElementById("admin-lista-ecopontos");
    const pointSearch = document.getElementById("admin-busca");
    const userList = document.getElementById("admin-usuarios-lista");
    const moderationList = document.getElementById("admin-moderacao-lista");

    let currentUser = null;
    let materials = [];
    let points = [];
    let editingPointId = null;
    let usersPage = 1;
    let usersPages = 1;
    let moderationType = "comentarios";

    const materialNames = {
        entulho: "Construção e Entulho",
        eletronicos: "Eletrônicos e eletrodomésticos",
        madeiras: "Madeiras",
        oleo_cozinha: "Óleo de cozinha",
        pneus: "Pneus",
        reciclaveis: "Recicláveis",
        volumosos: "Resíduos volumosos",
        poda: "Restos de poda"
    };

    const activityLabels = {
        USUARIO: "Usuário",
        ECOPONTO: "Ecoponto",
        AVALIACAO: "Avaliação",
        COMENTARIO: "Comentário",
        MODERACAO: "Moderação",
        MODERACAO_AVALIACAO: "Moderação de avaliação"
    };

    function isAdmin() {
        return currentUser?.tipo === "ADMIN";
    }

    function setMessage(id, message, type = "") {
        const element = document.getElementById(id);
        if (!element) return;
        element.textContent = message || "";
        element.className = "mensagem-feedback" + (type ? " " + type : "");
        element.setAttribute("role", type === "erro" ? "alert" : "status");
    }

    function formatDate(value) {
        if (!value) return "Data não informada";
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? String(value)
            : date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    }

    function addText(parent, tag, className, value) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        element.textContent = value == null ? "" : String(value);
        parent.appendChild(element);
        return element;
    }

    function addButton(parent, label, className, onClick, disabled = false) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className || "";
        button.textContent = label;
        button.disabled = disabled;
        button.addEventListener("click", () => onClick(button));
        parent.appendChild(button);
        return button;
    }

    async function request(path, options) {
        return window.EcoMapAuth.request(path, options || {});
    }

    function setAccess(user) {
        currentUser = user || null;
        adminTab.hidden = !isAdmin();

        if (!isAdmin() && !adminPanel.hidden) {
            window.EcoMapAccount?.showView("overview");
        }
        if (!isAdmin()) {
            resetPointForm();
            points = [];
        }
    }

    function showAdminSection(section) {
        if (!isAdmin()) return;

        adminPanel.querySelectorAll("[data-admin-section-panel]").forEach((panel) => {
            const active = panel.dataset.adminSectionPanel === section;
            panel.hidden = !active;
        });
        adminPanel.querySelectorAll("[data-admin-section]").forEach((button) => {
            const active = button.dataset.adminSection === section;
            button.classList.toggle("ativo", active);
            if (active) button.setAttribute("aria-current", "location");
            else button.removeAttribute("aria-current");
        });

        if (section === "dashboard") loadDashboard();
        if (section === "ecopontos") loadPointsDashboard();
        if (section === "usuarios") loadUsers();
        if (section === "moderacao") loadModeration();
        if (section === "noticias") window.EcoMapNoticias?.loadAdmin();
    }

    function renderActivities(items) {
        const container = document.getElementById("admin-atividades");
        container.replaceChildren();
        container.setAttribute("aria-busy", "false");

        if (!items.length) {
            addText(container, "p", "estado-avaliacoes", "Ainda não há atividades registradas.");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "admin-activity-card";

            const heading = document.createElement("div");
            heading.className = "admin-activity-heading";
            addText(heading, "strong", "", item.titulo || "Atividade");
            addText(heading, "span", "admin-activity-type", activityLabels[item.tipo] || item.tipo || "Atividade");

            card.appendChild(heading);
            addText(card, "p", "admin-activity-description", item.descricao || "");
            addText(card, "small", "admin-activity-meta",
                (item.responsavel ? item.responsavel + " · " : "") + formatDate(item.data_evento));
            container.appendChild(card);
        });
    }

    async function loadDashboard() {
        if (!isAdmin()) return;
        const container = document.getElementById("admin-atividades");
        container.setAttribute("aria-busy", "true");
        container.replaceChildren();
        addText(container, "p", "estado-avaliacoes", "Carregando indicadores e atividades...");

        try {
            const result = await request("/admin/dashboard");
            const summary = result.resumo || {};
            document.getElementById("admin-dash-usuarios").textContent = String(summary.usuarios_total ?? 0);
            document.getElementById("admin-dash-usuarios-ativos").textContent = String(summary.usuarios_ativos ?? 0);
            document.getElementById("admin-dash-ecopontos").textContent = String(summary.ecopontos_ativos ?? 0);
            document.getElementById("admin-dash-ecopontos-inativos").textContent = String(summary.ecopontos_inativos ?? 0);
            document.getElementById("admin-dash-avaliacoes-pendentes").textContent = String(summary.avaliacoes_pendentes ?? 0);
            document.getElementById("admin-dash-comentarios-pendentes").textContent = String(summary.comentarios_pendentes ?? 0);

            const average = Number(summary.media_avaliacoes || 0);
            document.getElementById("admin-dash-media").textContent =
                average.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " / 5";

            document.getElementById("admin-mod-comentarios-pendentes").textContent = String(summary.comentarios_pendentes ?? 0);
            document.getElementById("admin-mod-avaliacoes-pendentes").textContent = String(summary.avaliacoes_pendentes ?? 0);
            renderActivities(Array.isArray(result.atividades) ? result.atividades : []);
            setMessage("admin-dashboard-message", "");
        } catch (error) {
            container.setAttribute("aria-busy", "false");
            container.replaceChildren();
            addText(container, "p", "estado-erro", error.message || "Não foi possível carregar o painel geral.");
            setMessage("admin-dashboard-message", error.message || "Falha ao consultar o painel.", "erro");
        }
    }

    function renderMaterials(selected) {
        const chosen = new Set(Array.isArray(selected) ? selected : []);
        materialContainer.replaceChildren();

        materials.forEach((material) => {
            const label = document.createElement("label");
            label.className = "admin-material-option";

            const input = document.createElement("input");
            input.type = "checkbox";
            input.name = "materiais";
            input.value = material.codigo;
            input.checked = chosen.has(material.codigo);

            const text = document.createElement("span");
            text.textContent = material.nome || materialNames[material.codigo] || material.codigo;
            label.append(input, text);
            materialContainer.appendChild(label);
        });

        if (!materials.length) {
            addText(materialContainer, "p", "estado-avaliacoes", "Nenhum material ativo foi encontrado.");
        }
    }

    function selectedMaterials() {
        return Array.from(materialContainer.querySelectorAll('input[name="materiais"]:checked'))
            .map((input) => input.value);
    }

    function resetPointForm() {
        ecopontoForm.reset();
        editingPointId = null;
        document.getElementById("admin-form-title").textContent = "Cadastrar ecoponto";
        document.getElementById("admin-btn-salvar").textContent = "Cadastrar ecoponto";
        document.getElementById("admin-btn-cancelar").hidden = true;
        renderMaterials([]);
        setMessage("admin-form-message", "");
    }

    async function loadMaterials() {
        if (materials.length) return;
        const result = await request("/materiais");
        materials = Array.isArray(result.materiais) ? result.materiais : [];
        renderMaterials([]);
    }

    function renderPointMetrics() {
        const active = points.filter((point) => point.ativo === true).length;
        document.getElementById("admin-total").textContent = String(points.length);
        document.getElementById("admin-ativos").textContent = String(active);
        document.getElementById("admin-inativos").textContent = String(points.length - active);
    }

    function renderPoints() {
        pointList.replaceChildren();
        pointList.setAttribute("aria-busy", "false");
        renderPointMetrics();

        if (!points.length) {
            addText(pointList, "p", "estado-avaliacoes", "Nenhum ecoponto encontrado para esta busca.");
            return;
        }

        points.forEach((point) => {
            const card = document.createElement("article");
            card.className = "account-list-card admin-list-card";

            addText(card, "h4", "", point.nome || "Ecoponto");
            addText(card, "p", "admin-point-address", point.endereco || "Endereço não informado");
            addText(card, "p", "admin-point-coordinates",
                "Latitude: " + point.latitude + " · Longitude: " + point.longitude);
            addText(card, "p", "admin-point-hours",
                "Horário: " + (point.horario_funcionamento || "Não informado"));
            if (point.contato) addText(card, "p", "", "Contato: " + point.contato);

            const meta = document.createElement("div");
            meta.className = "account-list-meta";
            const status = document.createElement("span");
            status.className = "account-chip" + (point.ativo ? "" : " inativo admin-chip-inactive");
            status.textContent = point.ativo ? "Ativo no mapa" : "Inativo";
            meta.appendChild(status);

            (Array.isArray(point.materiais) ? point.materiais : []).forEach((code) => {
                addText(meta, "span", "account-chip", materialNames[code] || code);
            });
            card.appendChild(meta);

            const actions = document.createElement("div");
            actions.className = "account-card-actions";
            addButton(actions, "Editar", "primary", () => beginEditPoint(point));
            if (point.ativo) {
                addButton(actions, "Inativar", "danger", (event) => deactivatePoint(point, event));
            } else {
                addButton(actions, "Reativar", "primary", (event) => reactivatePoint(point, event));
            }
            card.appendChild(actions);
            pointList.appendChild(card);
        });
    }

    async function loadPoints() {
        pointList.setAttribute("aria-busy", "true");
        pointList.replaceChildren();
        addText(pointList, "p", "estado-avaliacoes", "Carregando ecopontos...");
        const search = pointSearch.value.trim();
        const path = "/admin/ecopontos" + (search ? "?busca=" + encodeURIComponent(search) : "");
        const result = await request(path);
        points = Array.isArray(result.ecopontos) ? result.ecopontos : [];
        renderPoints();
        document.getElementById("admin-list-status").textContent = points.length + " registro(s)";
    }

    async function loadPointsDashboard() {
        if (!isAdmin()) return;
        try {
            await loadMaterials();
            await loadPoints();
            setMessage("admin-message", "");
        } catch (error) {
            pointList.setAttribute("aria-busy", "false");
            pointList.replaceChildren();
            addText(pointList, "p", "estado-erro", error.message || "Não foi possível carregar os ecopontos.");
            setMessage("admin-message", error.message || "Falha ao carregar os ecopontos.", "erro");
        }
    }

    function beginEditPoint(point) {
        editingPointId = point.id;
        document.getElementById("admin-form-title").textContent = "Editar ecoponto";
        document.getElementById("admin-btn-salvar").textContent = "Salvar alterações";
        document.getElementById("admin-btn-cancelar").hidden = false;
        document.getElementById("admin-nome").value = point.nome || "";
        document.getElementById("admin-endereco").value = point.endereco || "";
        document.getElementById("admin-latitude").value = String(point.latitude ?? "");
        document.getElementById("admin-longitude").value = String(point.longitude ?? "");
        document.getElementById("admin-horario").value = point.horario_funcionamento || "";
        document.getElementById("admin-contato").value = point.contato || "";
        renderMaterials(point.materiais);
        setMessage("admin-form-message", "Editando: " + point.nome, "sucesso");
        document.getElementById("admin-nome").focus();
    }

    async function deactivatePoint(point, button) {
        if (!await confirmarAcao('Inativar "' + point.nome + '"? O local deixará de aparecer no mapa, mas seu histórico será preservado.')) return;
        button.disabled = true;
        try {
            const result = await request("/ecopontos/" + encodeURIComponent(point.id), { method: "DELETE" });
            setMessage("admin-message", result.message || "Ecoponto inativado.", "sucesso");
            await loadPoints();
            await window.EcoMapMap?.refreshEcopontos?.();
            await loadDashboard();
        } catch (error) {
            button.disabled = false;
            setMessage("admin-message", error.message || "Não foi possível inativar o ecoponto.", "erro");
        }
    }

    async function reactivatePoint(point, button) {
        if (!await confirmarAcao('Reativar "' + point.nome + '" e voltar a exibi-lo no mapa?')) return;
        button.disabled = true;
        try {
            const result = await request("/admin/ecopontos/" + encodeURIComponent(point.id) + "/reativar", {
                method: "PATCH"
            });
            setMessage("admin-message", result.message || "Ecoponto reativado.", "sucesso");
            await loadPoints();
            await window.EcoMapMap?.refreshEcopontos?.();
            await loadDashboard();
        } catch (error) {
            button.disabled = false;
            setMessage("admin-message", error.message || "Não foi possível reativar o ecoponto.", "erro");
        }
    }

    ecopontoForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!isAdmin()) return;

        const latitude = Number(document.getElementById("admin-latitude").value);
        const longitude = Number(document.getElementById("admin-longitude").value);
        const chosenMaterials = selectedMaterials();

        if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
            || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
            setMessage("admin-form-message", "Informe latitude e longitude válidas.", "erro");
            return;
        }
        if (!chosenMaterials.length) {
            setMessage("admin-form-message", "Selecione pelo menos um material aceito.", "erro");
            return;
        }

        const payload = {
            nome: document.getElementById("admin-nome").value.trim(),
            endereco: document.getElementById("admin-endereco").value.trim(),
            latitude,
            longitude,
            horario_funcionamento: document.getElementById("admin-horario").value.trim(),
            contato: document.getElementById("admin-contato").value.trim() || null,
            materiais: chosenMaterials
        };
        const wasEditing = Boolean(editingPointId);
        const button = document.getElementById("admin-btn-salvar");
        button.disabled = true;
        button.textContent = wasEditing ? "Salvando..." : "Cadastrando...";

        try {
            const url = wasEditing
                ? "/ecopontos/" + encodeURIComponent(editingPointId)
                : "/ecopontos";
            const result = await request(url, {
                method: wasEditing ? "PUT" : "POST",
                body: JSON.stringify(payload)
            });
            resetPointForm();
            setMessage("admin-message", result.message || "Ecoponto salvo com sucesso.", "sucesso");
            await loadPoints();
            await window.EcoMapMap?.refreshEcopontos?.();
            await loadDashboard();
        } catch (error) {
            setMessage("admin-form-message", error.message || "Não foi possível salvar o ecoponto.", "erro");
        } finally {
            button.disabled = false;
            button.textContent = wasEditing ? "Salvar alterações" : "Cadastrar ecoponto";
            if (!editingPointId) document.getElementById("admin-btn-salvar").textContent = "Cadastrar ecoponto";
        }
    });

    async function loadUsers() {
        if (!isAdmin()) return;
        userList.setAttribute("aria-busy", "true");
        userList.replaceChildren();
        addText(userList, "p", "estado-avaliacoes", "Carregando usuários...");

        const search = document.getElementById("admin-usuarios-busca").value.trim();
        const situation = document.getElementById("admin-usuarios-situacao").value;
        const type = document.getElementById("admin-usuarios-tipo").value;
        const params = new URLSearchParams({
            pagina: String(usersPage),
            limite: "20",
            situacao: situation,
            tipo: type
        });
        if (search) params.set("busca", search);

        try {
            const result = await request("/admin/usuarios?" + params.toString());
            const users = Array.isArray(result.usuarios) ? result.usuarios : [];
            const pagination = result.paginacao || {};
            usersPages = Math.max(1, Number(pagination.paginas || 1));
            usersPage = Math.min(usersPage, usersPages);
            renderUsers(users);
            document.getElementById("admin-usuarios-status").textContent =
                String(pagination.total || 0) + " conta(s)";
            document.getElementById("admin-usuarios-pagina").textContent =
                "Página " + usersPage + " de " + usersPages;
            document.getElementById("admin-usuarios-anterior").disabled = usersPage <= 1;
            document.getElementById("admin-usuarios-proxima").disabled = usersPage >= usersPages;
            setMessage("admin-usuarios-message", "");
        } catch (error) {
            userList.setAttribute("aria-busy", "false");
            userList.replaceChildren();
            addText(userList, "p", "estado-erro", error.message || "Não foi possível carregar os usuários.");
            setMessage("admin-usuarios-message", error.message || "Falha ao listar usuários.", "erro");
        }
    }

    function renderUsers(users) {
        userList.replaceChildren();
        userList.setAttribute("aria-busy", "false");

        if (!users.length) {
            addText(userList, "p", "estado-avaliacoes", "Nenhum usuário encontrado para os filtros informados.");
            return;
        }

        users.forEach((user) => {
            const card = document.createElement("article");
            card.className = "account-list-card admin-list-card";
            addText(card, "h4", "", user.nome || "Usuário");
            addText(card, "p", "admin-point-address", user.email || "");
            if (user.telefone) addText(card, "p", "", "Telefone: " + user.telefone);
            addText(card, "p", "admin-point-hours", "Cadastro: " + formatDate(user.data_cadastro));

            const meta = document.createElement("div");
            meta.className = "account-list-meta";
            addText(meta, "span", "account-chip", user.tipo === "ADMIN" ? "Administrador" : "Usuário comum");
            addText(meta, "span", "account-chip" + (user.ativo ? "" : " inativo"), user.ativo ? "Conta ativa" : "Conta inativa");
            addText(meta, "span", "account-chip", String(user.favoritos || 0) + " favorito(s)");
            addText(meta, "span", "account-chip", String(user.avaliacoes || 0) + " avaliação(ões)");
            addText(meta, "span", "account-chip", String(user.comentarios || 0) + " comentário(s)");
            card.appendChild(meta);

            const actions = document.createElement("div");
            actions.className = "account-card-actions";
            const isSelf = user.id === currentUser?.id;
            const roleLabel = user.tipo === "ADMIN" ? "Tornar comum" : "Promover a ADMIN";
            addButton(actions, roleLabel, "", () => changeUser(user, {
                tipo: user.tipo === "ADMIN" ? "COMUM" : "ADMIN"
            }), isSelf);
            addButton(actions, user.ativo ? "Desativar conta" : "Ativar conta",
                user.ativo ? "danger" : "primary",
                () => changeUser(user, { ativo: !user.ativo }), isSelf);
            card.appendChild(actions);
            if (isSelf) addText(card, "small", "admin-user-note", "Sua própria conta não pode ser alterada por esta tela.");
            userList.appendChild(card);
        });
    }

    async function changeUser(user, changes) {
        if (user.id === currentUser?.id) {
            setMessage("admin-usuarios-message", "Não é permitido alterar a própria conta administrativa.", "erro");
            return;
        }

        const action = changes.tipo
            ? (changes.tipo === "ADMIN" ? "promover " : "alterar o perfil de ") + user.nome
            : (changes.ativo ? "ativar " : "desativar ") + user.nome;
        if (!await confirmarAcao("Confirma " + action + "?")) return;

        try {
            const result = await request("/admin/usuarios/" + encodeURIComponent(user.id), {
                method: "PATCH",
                body: JSON.stringify(changes)
            });
            setMessage("admin-usuarios-message", result.message || "Usuário atualizado.", "sucesso");
            await loadUsers();
            await loadDashboard();
        } catch (error) {
            setMessage("admin-usuarios-message", error.message || "Não foi possível atualizar o usuário.", "erro");
        }
    }

    function setModerationType(type) {
        moderationType = type === "avaliacoes" ? "avaliacoes" : "comentarios";
        adminPanel.querySelectorAll("[data-admin-moderation]").forEach((button) => {
            const active = button.dataset.adminModeration === moderationType;
            button.classList.toggle("ativo", active);
            button.setAttribute("aria-pressed", String(active));
        });
        document.getElementById("admin-moderacao-titulo").textContent =
            moderationType === "comentarios" ? "Comentários para moderação" : "Avaliações para moderação";
        document.getElementById("admin-moderacao-excluir-todos").hidden = moderationType !== "comentarios";
        document.getElementById("admin-moderacao-aviso").hidden = moderationType !== "comentarios";
        loadModeration();
    }

    async function loadModeration() {
        if (!isAdmin()) return;
        moderationList.setAttribute("aria-busy", "true");
        moderationList.replaceChildren();
        addText(moderationList, "p", "estado-avaliacoes", "Carregando fila de moderação...");

        const status = document.getElementById("admin-moderacao-status").value;
        const endpoint = moderationType === "comentarios" ? "/admin/comentarios" : "/admin/avaliacoes";
        try {
            const result = await request(endpoint + "?status=" + encodeURIComponent(status));
            const items = moderationType === "comentarios"
                ? (Array.isArray(result.comentarios) ? result.comentarios : [])
                : (Array.isArray(result.avaliacoes) ? result.avaliacoes : []);
            renderModeration(items);
            document.getElementById("admin-moderacao-status-texto").textContent = items.length + " registro(s)";
            setMessage("admin-moderacao-message", "");
        } catch (error) {
            moderationList.setAttribute("aria-busy", "false");
            moderationList.replaceChildren();
            addText(moderationList, "p", "estado-erro", error.message || "Não foi possível carregar a moderação.");
            setMessage("admin-moderacao-message", error.message || "Falha ao consultar a moderação.", "erro");
        }
    }

    function renderModeration(items) {
        moderationList.replaceChildren();
        moderationList.setAttribute("aria-busy", "false");

        if (!items.length) {
            addText(moderationList, "p", "estado-avaliacoes", "Nenhum registro encontrado nesta situação.");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "account-list-card admin-list-card moderation-card";
            if (moderationType === "comentarios") {
                addText(card, "h4", "", item.destino || "Comentário");
                addText(card, "p", "admin-point-address", (item.autor || "Usuário") + " · " + (item.autor_email || ""));
                addText(card, "p", "admin-moderation-content", item.conteudo || "");
                addText(card, "p", "admin-point-coordinates", "Enviado em " + formatDate(item.data_cadastro));
            } else {
                addText(card, "h4", "", item.ecoponto_nome || "Ecoponto");
                addText(card, "p", "admin-point-address", (item.autor || "Usuário") + " · " + (item.autor_email || ""));
                const stars = "★".repeat(Math.max(0, Math.min(5, Number(item.nota) || 0)))
                    + "☆".repeat(5 - Math.max(0, Math.min(5, Number(item.nota) || 0)));
                addText(card, "p", "admin-rating-stars", stars + "  " + item.nota + "/5");
                if (item.comentario) addText(card, "p", "admin-moderation-content", item.comentario);
                addText(card, "p", "admin-point-coordinates", "Enviada em " + formatDate(item.data_cadastro));
            }

            const meta = document.createElement("div");
            meta.className = "account-list-meta";
            addText(meta, "span", "account-chip " + (item.status === "PENDENTE" ? "admin-chip-pending" : ""),
                item.status || "Sem situação");
            if (moderationType === "comentarios" && item.ativo === false) {
                addText(meta, "span", "account-chip admin-chip-inactive", "Excluído da exibição pública");
            }
            if (item.moderador) addText(meta, "span", "account-chip", "Moderado por " + item.moderador);
            card.appendChild(meta);

            const actions = document.createElement("div");
            actions.className = "account-card-actions";
            const kind = moderationType;
            const comentarioAtivo = kind !== "comentarios" || item.ativo !== false;

            if (comentarioAtivo && item.status !== "APROVADO") {
                addButton(actions, "Aprovar", "primary", () => moderateItem(kind, item, "APROVADO"));
            }
            if (comentarioAtivo && item.status !== "REJEITADO") {
                addButton(actions, "Rejeitar", "danger", () => moderateItem(kind, item, "REJEITADO"));
            }
            if (kind === "comentarios" && item.ativo !== false) {
                addButton(actions, "Excluir", "danger", () => deleteComment(item));
            }
            if (actions.childElementCount > 0) card.appendChild(actions);
            moderationList.appendChild(card);
        });
    }

    async function moderateItem(kind, item, status) {
        const label = status === "APROVADO" ? "aprovar" : "rejeitar";
        const noun = kind === "comentarios" ? "comentário" : "avaliação";
        if (!await confirmarAcao("Confirma " + label + " este " + noun + "?")) return;

        try {
            const result = await request("/admin/" + kind + "/" + encodeURIComponent(item.id), {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            setMessage("admin-moderacao-message", result.message || "Moderação atualizada.", "sucesso");
            await loadModeration();
            await loadDashboard();
        } catch (error) {
            setMessage("admin-moderacao-message", error.message || "Não foi possível moderar o registro.", "erro");
        }
    }

    async function deleteComment(item) {
        if (!await confirmarAcao(
            "Excluir este comentário da exibição pública? O registro será preservado no histórico administrativo."
        )) return;

        try {
            const result = await request("/admin/comentarios/" + encodeURIComponent(item.id), {
                method: "DELETE"
            });
            await loadModeration();
            await loadDashboard();
            setMessage(
                "admin-moderacao-message",
                result.message || "Comentário excluído da exibição pública. Histórico preservado.",
                "sucesso"
            );
        } catch (error) {
            setMessage(
                "admin-moderacao-message",
                error.message || "Não foi possível excluir o comentário.",
                "erro"
            );
        }
    }

    async function deleteAllComments(button) {
        const confirmed = await confirmarAcao(
            "Confirma excluir TODOS os comentários ativos?\n\n" +
            "Os textos deixarão de aparecer publicamente e sairão da fila administrativa. " +
            "O histórico será preservado no banco de dados. As notas em estrelas NÃO serão apagadas."
        );
        if (!confirmed) return;

        const labelOriginal = button.textContent;
        button.disabled = true;
        button.textContent = "Excluindo comentários...";

        try {
            const result = await request("/admin/comentarios", { method: "DELETE" });
            await loadModeration();
            await loadDashboard();
            setMessage(
                "admin-moderacao-message",
                result.message || "Exclusão em lote concluída.",
                "sucesso"
            );
            document.getElementById("admin-moderacao-status-texto").textContent =
                String(result.total_excluidos ?? 0) + " comentário(s) removido(s)";
        } catch (error) {
            setMessage(
                "admin-moderacao-message",
                error.message || "Não foi possível excluir todos os comentários.",
                "erro"
            );
        } finally {
            button.disabled = false;
            button.textContent = labelOriginal;
        }
    }

    document.getElementById("admin-btn-cancelar").addEventListener("click", resetPointForm);
    document.getElementById("admin-btn-atualizar").addEventListener("click", loadPointsDashboard);
    document.getElementById("admin-btn-buscar").addEventListener("click", loadPointsDashboard);
    document.getElementById("admin-btn-dashboard-atualizar").addEventListener("click", loadDashboard);

    pointSearch.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            loadPointsDashboard();
        }
    });

    adminPanel.querySelectorAll("[data-admin-section]").forEach((button) => {
        button.addEventListener("click", () => showAdminSection(button.dataset.adminSection));
    });

    adminPanel.querySelectorAll("[data-admin-moderation]").forEach((button) => {
        button.addEventListener("click", () => setModerationType(button.dataset.adminModeration));
    });

    document.getElementById("admin-usuarios-buscar").addEventListener("click", () => {
        usersPage = 1;
        loadUsers();
    });
    document.getElementById("admin-usuarios-atualizar").addEventListener("click", loadUsers);
    document.getElementById("admin-usuarios-busca").addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            usersPage = 1;
            loadUsers();
        }
    });
    document.getElementById("admin-usuarios-anterior").addEventListener("click", () => {
        if (usersPage > 1) {
            usersPage -= 1;
            loadUsers();
        }
    });
    document.getElementById("admin-usuarios-proxima").addEventListener("click", () => {
        if (usersPage < usersPages) {
            usersPage += 1;
            loadUsers();
        }
    });

    document.getElementById("admin-moderacao-atualizar").addEventListener("click", loadModeration);
    document.getElementById("admin-moderacao-status").addEventListener("change", loadModeration);
    document.getElementById("admin-moderacao-excluir-todos").addEventListener("click", (event) => {
        deleteAllComments(event.currentTarget);
    });

    window.addEventListener("ecomap:account-updated", (event) => {
        setAccess(event.detail?.user || null);
    });
    window.addEventListener("ecomap:admin-view", () => showAdminSection("dashboard"));

    setAccess(window.EcoMapAuth.getUser());
})();
