import { Router } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "../db/pool.js";
import { createRequireAuth } from "../middleware/auth.middleware.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function databaseUnavailable(res, error) {
  console.error("Falha ao consultar avaliações:", error.message);
  return res.status(503).json({
    error: "REVIEWS_UNAVAILABLE",
    message: "As avaliações estão temporariamente indisponíveis."
  });
}

export function createReviewsRouter({ db = pool, secret } = {}) {
  const router = Router();
  const requireAuth = createRequireAuth({ db, secret });
  const reviewLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => req.auth.userId,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "TOO_MANY_REVIEW_ATTEMPTS",
      message: "Muitas avaliações enviadas. Aguarde antes de tentar novamente."
    }
  });

  router.get("/ecopontos/:id/avaliacoes", async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    try {
      const point = await db.query(
        "SELECT id FROM ecopontos WHERE id = $1 AND ativo = TRUE LIMIT 1",
        [req.params.id]
      );

      if (point.rowCount === 0) {
        return res.status(404).json({
          error: "ECOPONTO_NOT_FOUND",
          message: "O ecoponto não foi encontrado ou está inativo."
        });
      }

      const result = await db.query(
        "SELECT a.id, a.nota, u.nome AS autor, a.data_atualizacao AS data, " +
          "COALESCE(c.conteudo, '') AS texto " +
          "FROM avaliacoes_ecoponto a " +
          "INNER JOIN usuarios u ON u.id = a.usuario_id AND u.ativo = TRUE " +
          "LEFT JOIN LATERAL (" +
          "  SELECT conteudo FROM comentarios " +
          "  WHERE usuario_id = a.usuario_id AND ecoponto_id = a.ecoponto_id " +
          "    AND status = 'APROVADO' AND ativo = TRUE " +
          "  ORDER BY data_cadastro DESC LIMIT 1" +
          ") c ON TRUE " +
          "WHERE a.ecoponto_id = $1 AND a.status = 'APROVADO' " +
          "ORDER BY a.data_atualizacao DESC",
        [req.params.id]
      );

      return res.status(200).json({ avaliacoes: result.rows });
    } catch (error) {
      return databaseUnavailable(res, error);
    }
  });

  router.post("/ecopontos/:id/avaliacoes", requireAuth, reviewLimiter, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    const nota = req.body?.nota;
    const comentario = req.body?.comentario == null
      ? null
      : typeof req.body.comentario === "string"
        ? req.body.comentario.trim() || null
        : undefined;

    if (
      !Number.isInteger(nota)
      || nota < 1
      || nota > 5
      || comentario === undefined
      || (comentario !== null && comentario.length > 2000)
    ) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Informe uma nota de 1 a 5 e um comentário opcional de até 2.000 caracteres."
      });
    }

    try {
      const result = await db.query(
        "WITH ponto AS (" +
          "  SELECT id FROM ecopontos WHERE id = $1 AND ativo = TRUE" +
          "), avaliacao AS (" +
          "  INSERT INTO avaliacoes_ecoponto (ecoponto_id, usuario_id, nota, status) " +
          "  SELECT ponto.id, $2, $3, 'PENDENTE' FROM ponto WHERE TRUE " +
          "  ON CONFLICT (ecoponto_id, usuario_id) " +
          "  DO UPDATE SET nota = EXCLUDED.nota, status = 'PENDENTE', " +
          "    moderado_por = NULL, moderado_em = NULL " +
          "  RETURNING id, ecoponto_id, usuario_id, nota, data_atualizacao" +
          "), comentario AS (" +
          "  INSERT INTO comentarios (usuario_id, ecoponto_id, conteudo) " +
          "  SELECT usuario_id, ecoponto_id, $4 FROM avaliacao " +
          "  WHERE $4::text IS NOT NULL " +
          "  RETURNING id" +
          ") " +
          "SELECT avaliacao.*, (SELECT id FROM comentario) AS comentario_id FROM avaliacao",
        [req.params.id, req.auth.userId, nota, comentario]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "ECOPONTO_NOT_FOUND",
          message: "O ecoponto não foi encontrado ou está inativo."
        });
      }

      return res.status(201).json({
        message: comentario
          ? "Avaliação e comentário enviados para moderação. Eles ficarão visíveis após aprovação."
          : "Avaliação enviada para moderação. A nota ficará visível após aprovação.",
        avaliacao_moderada: true,
        avaliacao: result.rows[0],
        comentario_moderado: comentario !== null
      });
    } catch (error) {
      return databaseUnavailable(res, error);
    }
  });

  return router;
}

export default createReviewsRouter();
