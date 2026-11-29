(() => {
    "use strict";

    const root = document.getElementById("tela-conta");
    const adminTab = document.getElementById("btn-admin-tab");
    const adminPanel = root?.querySelector('[data-account-panel="admin"]');
    const form = document.getElementById("admin-ecoponto-form");

    if (!root || !adminTab || !adminPanel || !form || !window.EcoMapAuth) return;

    const materialContainer = document.getElementById("admin-materiais");
    const listContainer = document.getElementById("admin-lista-ecopontos");
    const searchInput = document.getElementById("admin-busca");

    let currentUser = null;
    let materials = [];
    let points = [];
    let editingId = null;
    let loaded = false;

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

    function isAdmin() {
        return currentUser?.tipo === "ADMIN";
    }

    function setMessage(id, message, type) {
        const element = document.getElementById(id);
        if (!element) return;
        element.textContent = message || "";
        element.className = "mensagem-feedback" + (type ? " " + type : "");
    }

    function setAccess(user) {
        currentUser = user || null;
        const allowed = isAdmin();
        adminTab.hidden = !allowed;

        if (!allowed && !adminPanel.hidden) {
            window.EcoMapAccount?.showView("overview");
        }
        if (!allowed) {
            loaded = false;
            resetForm();
        }
    }

    function addText(parent, tag, className, value) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        element.textContent = value == null ? "" : String(value);
        parent.appendChild(element);
        return element;
    }

    function renderMetrics() {
        const active = points.filter((point) => point.ativo === true).length;
        document.getElementById("admin-total").textContent = String(points.length);
        document.getElementById("admin-ativos").textContent = String(active);
        document.getElementById("admin-inativos").textContent = String(points.length - active);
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

    function resetForm() {
        form.reset();
        editingId = null;
        document.getElementById("admin-form-title").textContent = "Cadastrar ecoponto";
        document.getElementById("admin-btn-salvar").textContent = "Cadastrar ecoponto";
        document.getElementById("admin-btn-cancelar").hidden = true;
        renderMaterials([]);
        setMessage("admin-form-message", "");
    }

    function renderPoints() {
        listContainer.replaceChildren();
        listContainer.setAttribute("aria-busy", "false");
        renderMetrics();

        if (!points.length) {
            addText(listContainer, "p", "estado-avaliacoes", "Nenhum ecoponto encontrado para esta busca.");
            return;
        }

        points.forEach((point) => {
            const card = document.createElement("article");
            card.className = "account-list-card admin-list-card";

            addText(card, "h4", "", point.nome || "Ecoponto");
            addText(card, "p", "admin-point-address", point.endereco || "Endereço não informado");
            addText(
                card,
                "p",
                "admin-point-coordinates",
                "Latitude: " + point.latitude + " · Longitude: " + point.longitude
            );
            addText(card, "p", "admin-point-hours", "Horário: " + (point.horario_funcionamento || "Não informado"));

            if (point.contato) {
                addText(card, "p", "", "Contato: " + point.contato);
            }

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

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "primary";
            editButton.textContent = "Editar";
            editButton.addEventListener("click", () => beginEdit(point));
            actions.appendChild(editButton);

            if (point.ativo) {
                const deactivateButton = document.createElement("button");
                deactivateButton.type = "button";
                deactivateButton.className = "danger";
                deactivateButton.textContent = "Inativar";
                deactivateButton.addEventListener("click", () => deactivatePoint(point, deactivateButton));
                actions.appendChild(deactivateButton);
            }

            card.appendChild(actions);
            listContainer.appendChild(card);
        });
    }

    async function loadMaterials() {
        if (materials.length) return;
        const result = await window.EcoMapAuth.request("/materiais");
        materials = Array.isArray(result.materiais) ? result.materiais : [];
        renderMaterials([]);
    }

    async function loadPoints() {
        listContainer.setAttribute("aria-busy", "true");
        addText(listContainer, "p", "estado-avaliacoes", "Carregando ecopontos...");
        const query = searchInput.value.trim();
        const path = "/admin/ecopontos" + (query ? "?busca=" + encodeURIComponent(query) : "");
        const result = await window.EcoMapAuth.request(path);
        points = Array.isArray(result.ecopontos) ? result.ecopontos : [];
        renderPoints();
        document.getElementById("admin-list-status").textContent = points.length + " registro(s)";
    }

    async function loadDashboard() {
        if (!isAdmin()) {
            setMessage("admin-message", "Esta área é exclusiva para administradores.", "erro");
            return;
        }

        document.getElementById("admin-list-status").textContent = "Atualizando...";
        try {
            await loadMaterials();
            await loadPoints();
            loaded = true;
            setMessage("admin-message", "");
        } catch (error) {
            listContainer.setAttribute("aria-busy", "false");
            addText(listContainer, "p", "estado-erro", error.message || "Não foi possível carregar os dados administrativos.");
            setMessage("admin-message", error.message || "Não foi possível carregar os dados administrativos.", "erro");
        }
    }

    function beginEdit(point) {
        editingId = point.id;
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
        document.getElementById("admin-form-title").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function deactivatePoint(point, button) {
        const accepted = window.confirm(
            'Inativar "' + point.nome + '"? Ele deixará de aparecer no mapa, mas seu histórico será preservado.'
        );
        if (!accepted) return;

        button.disabled = true;
        try {
            const result = await window.EcoMapAuth.request(
                "/ecopontos/" + encodeURIComponent(point.id),
                { method: "DELETE" }
            );
            setMessage("admin-message", result.message || "Ecoponto inativado.", "sucesso");
            await loadPoints();
            await window.EcoMapMap?.refreshEcopontos?.();
        } catch (error) {
            button.disabled = false;
            setMessage("admin-message", error.message || "Não foi possível inativar o ecoponto.", "erro");
        }
    }

    form.addEventListener("submit", async (event) => {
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

        const button = document.getElementById("admin-btn-salvar");
        const originalLabel = button.textContent;
        button.disabled = true;
        button.textContent = editingId ? "Salvando..." : "Cadastrando...";

        try {
            const path = editingId
                ? "/ecopontos/" + encodeURIComponent(editingId)
                : "/ecopontos";
            const result = await window.EcoMapAuth.request(path, {
                method: editingId ? "PUT" : "POST",
                body: JSON.stringify(payload)
            });

            resetForm();
            setMessage("admin-message", result.message || "Ecoponto salvo com sucesso.", "sucesso");
            await loadPoints();
            await window.EcoMapMap?.refreshEcopontos?.();
        } catch (error) {
            setMessage("admin-form-message", error.message || "Não foi possível salvar o ecoponto.", "erro");
        } finally {
            button.disabled = false;
            button.textContent = originalLabel;
            if (!editingId) {
                document.getElementById("admin-btn-salvar").textContent = "Cadastrar ecoponto";
            }
        }
    });

    document.getElementById("admin-btn-cancelar").addEventListener("click", resetForm);
    document.getElementById("admin-btn-atualizar").addEventListener("click", loadDashboard);
    document.getElementById("admin-btn-buscar").addEventListener("click", loadPoints);
    searchInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            loadPoints();
        }
    });

    window.addEventListener("ecomap:account-updated", (event) => {
        setAccess(event.detail?.user || null);
    });
    window.addEventListener("ecomap:admin-view", loadDashboard);

    setAccess(window.EcoMapAuth.getUser());
})();
