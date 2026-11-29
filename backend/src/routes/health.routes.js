import { Router } from "express";

const router = Router();

// Este endpoint verifica somente se o processo da API está respondendo.
// A verificação do PostgreSQL será adicionada quando o banco for criado.
router.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "ecomap-api",
    timestamp: new Date().toISOString(),
    database: "not_configured"
  });
});

export default router;
