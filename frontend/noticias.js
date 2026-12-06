(() => {
    "use strict";

    const byId = id => document.getElementById(id);
    const form = byId("admin-noticias-form");
    const title = form.elements.titulo;
    const summary = form.elements.resumo;
    const imageUrl = form.elements.imagem_url;
    const submit = form.querySelector("[type=submit]");
    const cancel = byId("admin-noticias-cancelar");
    const feedback = byId("admin-noticias-feedback");
    const endpoint = "/admin/noticias";
    const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });
    let editingId = null;
    let saving = false;
    let adminId = null;
    let sessionVersion = 0;

    function adminUserId() {
        const user = window.EcoMapAuth.getUser();
        return user?.tipo === "ADMIN" ? user.id : null;
    }

    function httpUrl(value) {
        if (!value || !URL.canParse(value)) return null;
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
            ? url.href : null;
    }

    function append(parent, tag, content, className = "") {
        const element = document.createElement(tag);
        element.textContent = content;
        element.className = className;
        parent.append(element);
        return element;
    }

    function renderCard(item, admin) {
        const card = document.createElement("article");
        card.className = "account-list-card noticia-card";
        append(card, admin ? "h5" : "h3", item.titulo);
        const date = item.criado_em ? new Date(item.criado_em) : null;
        if (date && !Number.isNaN(date.getTime())) {
            const time = append(card, "time", dateFormat.format(date));
            time.dateTime = date.toISOString();
        } else {
            append(card, "p", "Data não informada");
        }
        append(card, "p", item.resumo);

        const url = httpUrl(item.imagem_url);
        const fallback = document.createElement("p");
        fallback.className = "noticia-imagem-fallback";
        fallback.textContent = "Imagem indisponível";
        if (url) {
            const image = append(card, "img", "", "noticia-imagem");
            image.alt = "Imagem da notícia: " + item.titulo;
            image.loading = "lazy";
            image.referrerPolicy = "no-referrer";
            image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
            image.src = url;
        } else {
            card.append(fallback);
        }

        if (admin) {
            const actions = append(card, "div", "", "account-card-actions");
            const edit = append(actions, "button", "Editar");
            const remove = append(actions, "button", "Remover", "danger");
            edit.type = remove.type = "button";
            edit.setAttribute("aria-label", "Editar notícia: " + item.titulo);
            remove.setAttribute("aria-label", "Remover notícia: " + item.titulo);
            edit.addEventListener("click", () => editNews(item));
            remove.addEventListener("click", () => removeNews(item));
        }
        return card;
    }

    function setupList(prefix, request, admin = false) {
        const list = byId(prefix + "-lista");
        const status = byId(prefix + "-status");
        const retry = byId(prefix + "-repetir");
        let revision = 0;

        function reset() {
            revision++;
            list.replaceChildren();
            list.setAttribute("aria-busy", "false");
            retry.hidden = true;
            status.textContent = "";
            status.classList.remove("erro");
        }

        async function load() {
            if (admin && !adminId) return;
            reset();
            const current = revision;
            list.setAttribute("aria-busy", "true");
            status.textContent = "Carregando notícias…";
            try {
                const result = await request();
                if (current !== revision) return;
                if (!Array.isArray(result.noticias)) throw new Error("Lista inválida");
                list.append(...result.noticias.map(item => renderCard(item, admin)));
                status.textContent = result.noticias.length ? "" :
                    admin ? "Nenhuma notícia cadastrada." : "Nenhuma notícia publicada.";
            } catch {
                if (current !== revision) return;
                status.textContent = "Não foi possível carregar as notícias.";
                status.classList.add("erro");
                retry.hidden = false;
            } finally {
                if (current === revision) list.setAttribute("aria-busy", "false");
            }
        }

        retry.addEventListener("click", () => {
            status.focus();
            load();
        });
        status.tabIndex = -1;
        return { load, reset };
    }

    const publicList = setupList("noticias", () => requisicaoPublica("/noticias"));
    const adminList = setupList("admin-noticias", () => window.EcoMapAuth.request(endpoint), true);

    function setFeedback(message, type = "") {
        feedback.textContent = message;
        feedback.className = "mensagem-feedback" + (type ? " " + type : "");
    }

    function setEditing(id = null) {
        editingId = id;
        const label = id ? "Salvar edição" : "Cadastrar notícia";
        byId("admin-noticias-form-title").textContent = id ? "Editar notícia" : label;
        submit.textContent = label;
        cancel.hidden = !id;
        [title, summary, imageUrl].forEach(field => field.setCustomValidity(""));
        if (!id) form.reset();
    }

    function editNews(item) {
        if (saving || !adminId) return;
        setEditing(item.id);
        title.value = item.titulo;
        summary.value = item.resumo;
        imageUrl.value = item.imagem_url || "";
        setFeedback("");
        title.focus();
    }

    function setSaving(value) {
        saving = value;
        byId("admin-noticias").querySelectorAll("input, textarea, button").forEach(control => {
            control.disabled = value;
        });
    }

    async function mutate(id, options, success) {
        if (saving || !adminId) return;
        const version = sessionVersion;
        const path = id ? endpoint + "/" + encodeURIComponent(id) : endpoint;
        setSaving(true);
        setFeedback("Processando…");
        try {
            await window.EcoMapAuth.request(path, options);
            if (version !== sessionVersion) return;
            if (options.method !== "DELETE" || editingId === id) setEditing();
            setFeedback(success, "sucesso");
            if (byId("aba-noticias").classList.contains("ativa")) publicList.load();
            await adminList.load();
        } catch (error) {
            if (version === sessionVersion) setFeedback(error.message, "erro");
        } finally {
            if (version === sessionVersion) {
                setSaving(false);
                if (!byId("admin-noticias").closest("[hidden]") &&
                    byId("aba-login").classList.contains("ativa") &&
                    document.activeElement === document.body) {
                    feedback.focus();
                }
            }
        }
    }

    async function removeNews(item) {
        if (saving || !adminId) return;
        const version = sessionVersion;
        if (await confirmarAcao("Remover a notícia “" + item.titulo + "” da seção pública?") &&
            version === sessionVersion) {
            await mutate(item.id, { method: "DELETE" }, "Notícia removida.");
        }
    }

    form.addEventListener("submit", event => {
        event.preventDefault();
        const titulo = title.value.trim();
        const resumo = summary.value.trim();
        const imagem_url = imageUrl.value.trim();
        title.setCustomValidity(titulo && titulo.length <= 200 ? "" : "Informe um título de até 200 caracteres.");
        summary.setCustomValidity(resumo && resumo.length <= 500 ? "" : "Informe um resumo de até 500 caracteres.");
        imageUrl.setCustomValidity(imagem_url.length <= 2048 && httpUrl(imagem_url) ?
            "" : "Informe uma URL HTTP ou HTTPS válida, sem credenciais, com até 2048 caracteres.");
        if (!form.reportValidity()) return;
        mutate(editingId, {
            method: editingId ? "PUT" : "POST",
            body: JSON.stringify({ titulo, resumo, imagem_url })
        }, editingId ? "Notícia atualizada." : "Notícia cadastrada.");
    });

    [title, summary, imageUrl].forEach(field => {
        field.addEventListener("input", () => field.setCustomValidity(""));
    });
    cancel.addEventListener("click", () => {
        setEditing();
        setFeedback("");
        title.focus();
    });
    feedback.tabIndex = -1;

    adminId = adminUserId();
    window.addEventListener("ecomap:account-updated", () => {
        const id = adminUserId();
        if (id === adminId) return;
        adminId = id;
        sessionVersion++;
        adminList.reset();
        setEditing();
        setFeedback("");
        setSaving(false);
    });

    window.EcoMapNoticias = { loadPublic: publicList.load, loadAdmin: adminList.load };
})();
