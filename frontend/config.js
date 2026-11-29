// Configuração da API EcoMap.
// Em desenvolvimento local, a API roda na porta 10000.
// Ao publicar, informe aqui a URL pública do Web Service do backend no Render.
(() => {
    const hostLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);

    window.ECOMAP_CONFIG = Object.freeze({
        API_BASE_URL: hostLocal ? "http://localhost:10000/api/v1" : "https://ecomap-api-mwce.onrender.com/api/v1"
    });
})();
