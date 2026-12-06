(() => {
    "use strict";

    const SESSION_KEY = "ecomap-session-v1";
    const API_BASE_URL = String(window.ECOMAP_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");

    const loginForm = document.getElementById("form-login");
    const registerForm = document.getElementById("form-cadastro");
    const loginScreen = document.getElementById("tela-login");
    const registerScreen = document.getElementById("tela-cadastro");
    const accountScreen = document.getElementById("tela-conta");
    const loginTabLabel = document.getElementById("aba-login-label");

    const retrySessionButton = document.getElementById("revalidar-sessao");
    let expiryTimer;
    let sessionRevision = 0;
    const messageTimers = new WeakMap();

    function showMessage(elementId, message, type) {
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

    function setFormBusy(form, busy, busyLabel) {
        const button = form.querySelector('button[type="submit"]');
        if (!button) return;

        if (!button.dataset.defaultLabel) {
            button.dataset.defaultLabel = button.textContent;
        }

        button.disabled = busy;
        button.textContent = busy ? busyLabel : button.dataset.defaultLabel;
    }

    async function apiRequest(path, options) {
        if (!API_BASE_URL) {
            throw new Error("A API do EcoMap ainda não foi configurada para este endereço.");
        }

        const requestOptions = options || {};
        const token = requestOptions.token;
        const headers = new Headers(requestOptions.headers || {});

        if (requestOptions.body) {
            headers.set("Content-Type", "application/json");
        }
        if (token) {
            headers.set("Authorization", "Bearer " + token);
        }

        const fetchOptions = {
            method: requestOptions.method || "GET",
            headers
        };
        if (requestOptions.body) {
            fetchOptions.body = requestOptions.body;
        }

        let response;
        try {
            response = await fetch(API_BASE_URL + path, fetchOptions);
        } catch (_error) {
            throw new Error("Não foi possível conectar à API. Confira se o backend está em execução e tente novamente.");
        }

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
            const error = new Error(payload?.message || "Não foi possível concluir a operação. Tente novamente.");
            error.status = response.status;
            error.code = payload?.error;
            throw error;
        }

        return payload;
    }

    function clearSession() {
        sessionRevision++;
        window.clearTimeout(expiryTimer);
        retrySessionButton.hidden = true;
        try {
            window.sessionStorage.removeItem(SESSION_KEY);
        } catch (_error) {
            // A sessão não pode persistir quando o armazenamento está bloqueado.
        }
    }

    function saveSession(token, expiresIn) {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({
            token,
            expiresAt: Date.now() + (expiresIn * 1000)
        }));
    }

    function readSession() {
        try {
            const raw = window.sessionStorage.getItem(SESSION_KEY);
            if (!raw) return null;

            const session = JSON.parse(raw);
            if (
                !session
                || typeof session.token !== "string"
                || !session.token
                || !Number.isFinite(session.expiresAt)
            ) {
                clearSession();
                return null;
            }

            return session;
        } catch (_error) {
            clearSession();
            return null;
        }
    }

    let currentUser = null;

    function expireSession() {
        const focusWasInAccount = accountScreen.contains(document.activeElement);
        clearSession();
        renderAccount(null);
        showMessage("mensagem-login", "Sua sessão expirou. Entre novamente para continuar.", "erro");
        if (focusWasInAccount) document.getElementById("login-email").focus();
    }

    function watchExpiry(expiresAt) {
        window.clearTimeout(expiryTimer);
        const remaining = expiresAt - Date.now();
        if (remaining <= 0) {
            expireSession();
            return;
        }
        expiryTimer = window.setTimeout(() => watchExpiry(expiresAt), Math.min(remaining, 2147483647));
    }

    function renderAccount(user) {
        const authenticated = Boolean(user);
        currentUser = authenticated ? user : null;

        loginScreen.style.display = authenticated ? "none" : "block";
        registerScreen.style.display = "none";
        accountScreen.style.display = authenticated ? "block" : "none";
        loginTabLabel.textContent = authenticated ? "Minha conta" : "Entrar";

        if (authenticated) {
            const name = user.nome || "";
            document.getElementById("conta-nome").textContent = name;
            document.getElementById("conta-email").textContent = user.email || "";
            document.getElementById("conta-tipo").textContent = user.tipo || "COMUM";
            const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
            document.getElementById("conta-avatar").textContent = initials || "EC";
        }

        window.dispatchEvent(new CustomEvent("ecomap:account-updated", {
            detail: { user: currentUser }
        }));
    }

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        clearSession();
        showMessage("mensagem-login", "", "");

        const email = document.getElementById("login-email").value.trim();
        const senha = document.getElementById("login-senha").value;

        setFormBusy(loginForm, true, "Entrando...");
        try {
            const result = await apiRequest("/login", {
                method: "POST",
                body: JSON.stringify({ email, senha })
            });

            if (!result.token || result.token_type !== "Bearer") {
                throw new Error("A API não retornou um token de acesso válido.");
            }

            const expiresIn = Number(result.expires_in);
            if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
                throw new Error("A API retornou um prazo de sessão inválido.");
            }

            const profile = await apiRequest("/me", { token: result.token });
            if (!profile.user) throw new Error("Não foi possível carregar seu perfil.");
            saveSession(result.token, expiresIn);
            watchExpiry(readSession().expiresAt);

            loginForm.reset();
            renderAccount(profile.user);
            document.querySelector("#tela-conta .account-nav-btn")?.focus();
            showMessage("mensagem-conta", "Login efetuado com sucesso.", "sucesso");
        } catch (error) {
            clearSession();
            showMessage("mensagem-login", error.message, "erro");
        } finally {
            setFormBusy(loginForm, false, "Entrando...");
        }
    });

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        showMessage("mensagem-cadastro", "", "");

        const nome = document.getElementById("cadastro-nome").value.trim();
        const email = document.getElementById("cadastro-email").value.trim();
        const senha = document.getElementById("cadastro-senha").value;

        setFormBusy(registerForm, true, "Criando conta...");
        try {
            const result = await apiRequest("/registro", {
                method: "POST",
                body: JSON.stringify({ nome, email, senha })
            });

            registerForm.reset();
            document.getElementById("login-email").value = result.user.email;
            if (typeof window.alternarFormulario === "function") {
                window.alternarFormulario("login");
            } else {
                registerScreen.style.display = "none";
                loginScreen.style.display = "block";
            }

            showMessage(
                "mensagem-login",
                (result.message || "Conta criada com sucesso.") + " Agora entre com seu e-mail e senha.",
                "sucesso"
            );
        } catch (error) {
            showMessage("mensagem-cadastro", error.message, "erro");
        } finally {
            setFormBusy(registerForm, false, "Criando conta...");
        }
    });

    document.getElementById("btn-sair").addEventListener("click", () => {
        clearSession();
        loginForm.reset();
        renderAccount(null);
        showMessage("mensagem-login", "Você saiu da sua conta.", "sucesso");
    });

    async function restoreSession() {
        const session = readSession();
        if (!session) {
            renderAccount(null);
            return;
        }

        watchExpiry(session.expiresAt);
        if (session.expiresAt <= Date.now()) return;

        const revision = sessionRevision;
        retrySessionButton.disabled = true;
        try {
            const profile = await apiRequest("/me", { token: session.token });
            if (revision !== sessionRevision) return;
            if (session.expiresAt <= Date.now()) {
                expireSession();
                return;
            }
            if (!profile.user) throw new Error("A API não retornou seu perfil.");
            retrySessionButton.hidden = true;
            showMessage("mensagem-login", "", "");
            renderAccount(profile.user);
        } catch (error) {
            if (revision !== sessionRevision) return;
            if (error.status === 401 || error.status === 403) {
                expireSession();
                return;
            }
            retrySessionButton.hidden = false;
            showMessage("mensagem-login", "Não foi possível verificar sua sessão. Tente novamente.", "erro");
        } finally {
            retrySessionButton.disabled = false;
        }
    }

    retrySessionButton.addEventListener("click", restoreSession);
    renderAccount(null);
    restoreSession();

    async function authenticatedRequest(path, options = {}) {
        const session = readSession();
        if (session && session.expiresAt <= Date.now()) expireSession();
        if (!session || !currentUser) {
            throw new Error("Entre na sua conta para acessar este recurso.");
        }
        const revision = sessionRevision;
        try {
            const result = await apiRequest(path, { ...options, token: session.token });
            if (revision !== sessionRevision) throw new Error("A sessão mudou. Entre novamente se necessário.");
            return result;
        } catch (error) {
            if (error.status === 401 && error.code !== "CURRENT_PASSWORD_INVALID" && revision === sessionRevision) {
                expireSession();
            }
            throw error;
        }
    }

    window.EcoMapAuth = {
        isAuthenticated: () => Boolean(currentUser && readSession()?.expiresAt > Date.now()),
        request: authenticatedRequest,
        getUser: () => currentUser,
        setUser: (user) => renderAccount(user)
    };
})();
