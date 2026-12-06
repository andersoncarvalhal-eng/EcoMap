(() => {
    "use strict";

    const root = document.getElementById("tela-conta");
    if (!root || !window.EcoMapAuth) return;

    let currentUser = null;
    let favoritos = [];
    let avaliacoes = [];
    const profileForm = document.getElementById("perfil-form");
    const profileName = document.getElementById("perfil-nome");
    const profileEmail = document.getElementById("perfil-email");
    const profilePhone = document.getElementById("perfil-telefone");
    const retryProfile = document.getElementById("perfil-repetir");
    let profile = { loaded: false, busy: false };

    const materialNames = {
        entulho: "Construção e Entulho",
        eletronicos: "Eletrônicos",
        madeiras: "Madeiras",
        oleo_cozinha: "Óleo de Cozinha",
        pneus: "Pneus",
        reciclaveis: "Recicláveis",
        volumosos: "Resíduos Volumosos",
        poda: "Restos de Poda"
    };

    const messageTimers = new WeakMap();

    function showMessage(elementId, message, type = "") {
        const element = document.getElementById(elementId);
        if (!element) return;

        const previousTimer = messageTimers.get(element);
        if (previousTimer) window.clearTimeout(previousTimer);

        element.textContent = message || "";
        element.className = "mensagem-feedback" + (type ? " " + type : "");
        element.setAttribute("role", type === "erro" ? "alert" : "status");

        if (message && type === "sucesso") {
            const timer = window.setTimeout(() => {
                if (element.textContent === message) {
                    element.textContent = "";
                    element.className = "mensagem-feedback";
                }
                messageTimers.delete(element);
            }, 4000);
            messageTimers.set(element, timer);
        } else {
            messageTimers.delete(element);
        }
    }

    function setBusy(form, busy, label) {
        const button = form.querySelector('button[type="submit"]');
        if (!button) return;
        if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent;
        button.disabled = busy;
        button.textContent = busy ? label : button.dataset.defaultLabel;
    }

    function formatDate(value) {
        if (!value) return "";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("pt-BR");
    }

    function showView(viewName) {
        root.querySelectorAll("[data-account-panel]").forEach((panel) => {
            const active = panel.dataset.accountPanel === viewName;
            panel.hidden = !active;
            panel.classList.toggle("ativa", active);
        });

        root.querySelectorAll("[data-account-view]").forEach((button) => {
            const active = button.dataset.accountView === viewName;
            button.classList.toggle("ativo", active);
            button.setAttribute("aria-pressed", String(active));
        });

        if (viewName === "favorites") loadFavorites();
        if (viewName === "reviews") loadReviews();
        if (viewName === "profile") loadProfile();
        if (viewName === "admin") {
            window.dispatchEvent(new Event("ecomap:admin-view"));
        }
    }

    function emptyState(container, message) {
        const paragraph = document.createElement("p");
        paragraph.className = "estado-avaliacoes";
        paragraph.textContent = message;
        container.replaceChildren(paragraph);
    }

    function renderFavorites(items) {
        const container = document.getElementById("lista-favoritos");
        container.setAttribute("aria-busy", "false");
        container.replaceChildren();

        if (!items.length) {
            emptyState(container, "Nenhum ecoponto salvo.");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "account-list-card";

            const title = document.createElement("h4");
            title.textContent = item.nome || "Ecoponto";

            const address = document.createElement("p");
            address.textContent = item.endereco || "Endereço não informado";

            const materials = document.createElement("div");
            materials.className = "account-list-meta";
            (Array.isArray(item.materiais) ? item.materiais : []).forEach((code) => {
                const chip = document.createElement("span");
                chip.className = "account-chip";
                chip.textContent = materialNames[code] || code;
                materials.appendChild(chip);
            });

            if (item.ativo !== true) {
                const inactive = document.createElement("span");
                inactive.className = "account-chip inativo";
                inactive.textContent = "Temporariamente indisponível";
                materials.appendChild(inactive);
            }

            const actions = document.createElement("div");
            actions.className = "account-card-actions";

            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.className = "primary";
            viewButton.disabled = item.ativo !== true;
            viewButton.textContent = "Ver no mapa";
            viewButton.addEventListener("click", () => {
                if (window.EcoMapMap?.focusEcoponto) {
                    window.EcoMapMap.focusEcoponto(item.id);
                }
            });

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "Remover";
            removeButton.addEventListener("click", () => removeFavorite(item.id, removeButton));

            actions.append(viewButton, removeButton);
            card.append(title, address, materials, actions);
            container.appendChild(card);
        });
    }

    function renderReviews(items) {
        const container = document.getElementById("lista-minhas-avaliacoes");
        container.setAttribute("aria-busy", "false");
        container.replaceChildren();

        if (!items.length) {
            emptyState(container, "Nenhuma avaliação.");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "account-list-card";

            const title = document.createElement("h4");
            title.textContent = item.ecoponto_nome || "Ecoponto";

            const stars = document.createElement("div");
            stars.className = "account-review-stars";
            stars.textContent = "★".repeat(Math.max(0, Math.min(5, Number(item.nota) || 0)))
                + "☆".repeat(5 - Math.max(0, Math.min(5, Number(item.nota) || 0)));

            const date = document.createElement("p");
            date.textContent = "Avaliado em " + formatDate(item.data_atualizacao || item.data_cadastro);

            card.append(title, stars, date);

            if (item.comentario) {
                const comment = document.createElement("p");
                comment.textContent = item.comentario;
                card.appendChild(comment);
            }

            if (item.status_avaliacao) {
                const reviewStatus = document.createElement("span");
                reviewStatus.className = "account-chip";
                if (item.status_avaliacao === "PENDENTE") {
                    reviewStatus.textContent = "Avaliação aguardando moderação";
                    reviewStatus.classList.add("admin-chip-pending");
                } else if (item.status_avaliacao === "APROVADO") {
                    reviewStatus.textContent = "Avaliação publicada";
                } else {
                    reviewStatus.textContent = "Avaliação não publicada";
                    reviewStatus.classList.add("inativo");
                }
                const reviewMeta = document.createElement("div");
                reviewMeta.className = "account-list-meta";
                reviewMeta.appendChild(reviewStatus);
                card.appendChild(reviewMeta);
            }

            if (item.status_comentario) {
                const status = document.createElement("span");
                status.className = "account-chip";
                if (item.status_comentario === "PENDENTE") {
                    status.textContent = "Comentário aguardando moderação";
                } else if (item.status_comentario === "APROVADO") {
                    status.textContent = "Comentário publicado";
                } else {
                    status.textContent = "Comentário não publicado";
                    status.classList.add("inativo");
                }
                const meta = document.createElement("div");
                meta.className = "account-list-meta";
                meta.appendChild(status);
                card.appendChild(meta);
            }

            container.appendChild(card);
        });
    }

    function fillProfile(user) {
        profileName.value = user.nome || "";
        profileEmail.value = user.email || "";
        profilePhone.value = user.telefone || "";
    }

    function updateProfileControls(label) {
        const locked = !profile.loaded || profile.busy;
        profileName.readOnly = locked;
        profilePhone.readOnly = locked;
        setBusy(profileForm, locked, label);
        profileForm.setAttribute("aria-busy", String(profile.busy));
    }

    async function loadProfile() {
        const requestProfile = profile;
        if (!currentUser || requestProfile.loaded || requestProfile.busy) return;

        retryProfile.hidden = true;
        requestProfile.busy = true;
        updateProfileControls("Carregando...");
        showMessage("mensagem-perfil", "Carregando seus dados...");
        try {
            const result = await window.EcoMapAuth.request("/me/perfil");
            if (profile !== requestProfile) return;
            fillProfile(result.user);
            requestProfile.loaded = true;
            showMessage("mensagem-perfil", "");
        } catch (error) {
            if (profile !== requestProfile) return;
            retryProfile.hidden = false;
            showMessage("mensagem-perfil", error.message, "erro");
        } finally {
            if (profile === requestProfile) {
                requestProfile.busy = false;
                updateProfileControls("Salvar alterações");
            }
        }
    }

    async function loadFavorites() {
        const container = document.getElementById("lista-favoritos");
        container.setAttribute("aria-busy", "true");
        emptyState(container, "Carregando seus favoritos...");

        try {
            const result = await window.EcoMapAuth.request("/me/favoritos");
            favoritos = Array.isArray(result.favoritos) ? result.favoritos : [];
            renderFavorites(favoritos);
            document.getElementById("resumo-favoritos").textContent = String(favoritos.length);
            window.EcoMapMap?.refreshFavoritePopups?.();
        } catch (error) {
            emptyState(container, error.message || "Não foi possível carregar seus favoritos.");
            container.setAttribute("aria-busy", "false");
        }
    }

    async function loadReviews() {
        const container = document.getElementById("lista-minhas-avaliacoes");
        container.setAttribute("aria-busy", "true");
        emptyState(container, "Carregando suas avaliações...");

        try {
            const result = await window.EcoMapAuth.request("/me/avaliacoes");
            avaliacoes = Array.isArray(result.avaliacoes) ? result.avaliacoes : [];
            renderReviews(avaliacoes);
            document.getElementById("resumo-avaliacoes").textContent = String(avaliacoes.length);
        } catch (error) {
            emptyState(container, error.message || "Não foi possível carregar suas avaliações.");
            container.setAttribute("aria-busy", "false");
        }
    }

    async function refreshDashboard() {
        if (!currentUser) return;

        try {
            const results = await Promise.all([
                window.EcoMapAuth.request("/me/resumo"),
                window.EcoMapAuth.request("/me/favoritos"),
                window.EcoMapAuth.request("/me/avaliacoes")
            ]);

            const summary = results[0].resumo || {};
            favoritos = Array.isArray(results[1].favoritos) ? results[1].favoritos : [];
            avaliacoes = Array.isArray(results[2].avaliacoes) ? results[2].avaliacoes : [];
            document.getElementById("resumo-favoritos").textContent = String(summary.favoritos ?? favoritos.length);
            document.getElementById("resumo-avaliacoes").textContent = String(summary.avaliacoes ?? avaliacoes.length);
            renderFavorites(favoritos);
            renderReviews(avaliacoes);
            window.EcoMapMap?.refreshFavoritePopups?.();
        } catch (error) {
            showMessage("mensagem-conta", error.message || "Não foi possível atualizar os dados da conta.", "erro");
        }
    }

    function isFavorite(ecopontoId) {
        return favoritos.some((item) => item.id === ecopontoId);
    }

    async function toggleFavorite(ecopontoId) {
        if (!window.EcoMapAuth.isAuthenticated()) {
            if (typeof window.mudarAba === "function") window.mudarAba("login");
            showMessage("mensagem-login", "Entre na sua conta para salvar ecopontos favoritos.", "erro");
            return;
        }

        try {
            if (isFavorite(ecopontoId)) {
                await window.EcoMapAuth.request("/me/favoritos/" + encodeURIComponent(ecopontoId), {
                    method: "DELETE"
                });
                showMessage("mensagem-conta", "Ecoponto removido dos favoritos.", "sucesso");
            } else {
                await window.EcoMapAuth.request("/me/favoritos/" + encodeURIComponent(ecopontoId), {
                    method: "POST"
                });
                showMessage("mensagem-conta", "Ecoponto salvo nos seus favoritos.", "sucesso");
            }

            await refreshDashboard();
        } catch (error) {
            showMessage("mensagem-conta", error.message, "erro");
        }
    }

    async function removeFavorite(ecopontoId, button) {
        button.disabled = true;
        try {
            await window.EcoMapAuth.request("/me/favoritos/" + encodeURIComponent(ecopontoId), {
                method: "DELETE"
            });
            await refreshDashboard();
            showMessage("mensagem-conta", "Ecoponto removido dos favoritos.", "sucesso");
        } catch (error) {
            button.disabled = false;
            showMessage("mensagem-conta", error.message, "erro");
        }
    }

    root.querySelectorAll("[data-account-view]").forEach((button) => {
        button.addEventListener("click", () => showView(button.dataset.accountView));
    });

    root.querySelectorAll("[data-open-account-view]").forEach((button) => {
        button.addEventListener("click", () => {
            const view = button.dataset.openAccountView;
            showView(view);
            root.querySelector(`[data-account-view="${view}"]`)?.focus();
        });
    });

    document.getElementById("conta-explorar").addEventListener("click", () => window.mudarAba("mapa"));

    retryProfile.addEventListener("click", loadProfile);

    profileForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const requestProfile = profile;
        if (!requestProfile.loaded || requestProfile.busy) return;
        showMessage("mensagem-perfil", "");

        const nome = profileName.value.trim();
        const telefone = profilePhone.value.trim();

        requestProfile.busy = true;
        updateProfileControls("Salvando...");
        try {
            const result = await window.EcoMapAuth.request("/me/perfil", {
                method: "PATCH",
                body: JSON.stringify({ nome, telefone })
            });
            if (profile !== requestProfile) return;
            fillProfile(result.user);
            window.EcoMapAuth.setUser(result.user);
            showMessage("mensagem-perfil", result.message || "Perfil atualizado.", "sucesso");
            showMessage("mensagem-conta", "Seus dados foram atualizados.", "sucesso");
        } catch (error) {
            if (profile !== requestProfile) return;
            showMessage("mensagem-perfil", error.message, "erro");
        } finally {
            if (profile === requestProfile) {
                requestProfile.busy = false;
                updateProfileControls("Salvar alterações");
            }
        }
    });

    document.getElementById("senha-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        showMessage("mensagem-senha", "");

        const senhaAtual = document.getElementById("senha-atual").value;
        const novaSenha = document.getElementById("senha-nova").value;
        const confirmacao = document.getElementById("senha-confirmacao").value;

        if (novaSenha !== confirmacao) {
            showMessage("mensagem-senha", "A confirmação não corresponde à nova senha.", "erro");
            return;
        }

        setBusy(form, true, "Alterando...");
        try {
            const result = await window.EcoMapAuth.request("/me/senha", {
                method: "PATCH",
                body: JSON.stringify({ senha_atual: senhaAtual, nova_senha: novaSenha })
            });
            form.reset();
            showMessage("mensagem-senha", result.message || "Senha alterada com sucesso.", "sucesso");
        } catch (error) {
            showMessage("mensagem-senha", error.message, "erro");
        } finally {
            setBusy(form, false, "Alterando...");
        }
    });

    window.EcoMapAuth.toggleFavorite = toggleFavorite;
    window.EcoMapAuth.isFavorite = isFavorite;
    window.EcoMapAccount = {
        refresh: refreshDashboard,
        showView
    };

    window.addEventListener("ecomap:account-updated", (event) => {
        const user = event.detail?.user || null;
        if (user?.id !== currentUser?.id) {
            profile = { loaded: false, busy: false };
            profileForm.reset();
            retryProfile.hidden = true;
            showMessage("mensagem-perfil", "");
            updateProfileControls("Salvar alterações");
        }
        currentUser = user;
        if (currentUser) {
            refreshDashboard();
        } else {
            favoritos = [];
            avaliacoes = [];
            document.getElementById("resumo-favoritos").textContent = "0";
            document.getElementById("resumo-avaliacoes").textContent = "0";
            document.getElementById("lista-favoritos").replaceChildren();
            document.getElementById("lista-minhas-avaliacoes").replaceChildren();
            showView("overview");
            window.EcoMapMap?.refreshFavoritePopups?.();
        }
    });

    window.addEventListener("ecomap:reviews-updated", () => {
        if (currentUser) refreshDashboard();
    });
})();
