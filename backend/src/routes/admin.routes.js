import { Router } from "express";
import { pool } from "../db/pool.js";
import { createRequireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STATUS_MODERACAO = new Set(["PENDENTE", "APROVADO", "REJEITADO"]);

function unavailable(res, error) {
  console.error("Falha no serviço administrativo:", error?.message || "erro desconhecido");
  return res.status(503).json({
    error: "ADMIN_SERVICE_UNAVAILABLE",
    message: "O serviço administrativo está temporariamente indisponível."
  });
}

function invalidId(res) {
  return res.status(400).json({
    error: "INVALID_ID",
    message: "O identificador informado é inválido."
  });
}

function publicUser(row) {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    telefone: row.telefone ?? null,
    tipo: row.tipo,
    ativo: row.ativo,
    data_cadastro: row.data_cadastro,
    favoritos: Number(row.favoritos || 0),
    avaliacoes: Number(row.avaliacoes || 0),
    comentarios: Number(row.comentarios || 0)
  };
}

async function withTransaction(db, work) {
  const client = await db.connect();
  let started = false;

  try {
    await client.query("BEGIN");
    started = true;
    const result = await work(client);
    await client.query("COMMIT");
    started = false;
    return result;
  } catch (error) {
    if (started) {
      try {
        await client.query("ROLLBACK");
      } catch (_rollbackError) {
        // Mantém o erro original.
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

function statusFilter(value, allowed, fallback = "PENDENTE") {
  if (value === undefined || value === "") return fallback;
  if (value === "TODOS") return null;
  return allowed.has(value) ? value : undefined;
}

function createAdminError(code, message, status) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function respondAdminError(res, error) {
  if (error?.code === "LAST_ADMIN_REQUIRED") {
    return res.status(409).json({
      error: error.code,
      message: error.message
    });
  }
  if (error?.code === "ADMIN_USER_NOT_FOUND") {
    return res.status(404).json({
      error: error.code,
      message: error.message
    });
  }
  if (error?.code === "DUPLICATE_EMAIL") {
    return res.status(409).json({
      error: error.code,
      message: error.message
    });
  }
  return unavailable(res, error);
}

export function createAdminRouter({ db = pool, secret } = {}) {
  const router = Router();
  const requireAdministrator = [createRequireAuth({ db, secret }), requireAdmin];

  router.get("/admin/dashboard", ...requireAdministrator, async (_req, res) => {
    try {
      const [summary, activities] = await Promise.all([
        db.query(
          "SELECT " +
            "(SELECT COUNT(*)::integer FROM usuarios) AS usuarios_total, " +
            "(SELECT COUNT(*)::integer FROM usuarios WHERE ativo = TRUE) AS usuarios_ativos, " +
            "(SELECT COUNT(*)::integer FROM ecopontos) AS ecopontos_total, " +
            "(SELECT COUNT(*)::integer FROM ecopontos WHERE ativo = TRUE) AS ecopontos_ativos, " +
            "(SELECT COUNT(*)::integer FROM ecopontos WHERE ativo = FALSE) AS ecopontos_inativos, " +
            "(SELECT COUNT(*)::integer FROM avaliacoes_ecoponto) AS avaliacoes_total, " +
            "(SELECT COUNT(*)::integer FROM avaliacoes_ecoponto WHERE status = 'PENDENTE') AS avaliacoes_pendentes, " +
            "(SELECT COUNT(*)::integer FROM comentarios WHERE ativo = TRUE AND status = 'PENDENTE') AS comentarios_pendentes, " +
            "(SELECT COUNT(*)::integer FROM comentarios WHERE ativo = TRUE AND status = 'APROVADO') AS comentarios_aprovados, " +
            "(SELECT COALESCE(ROUND(AVG(nota)::numeric, 2), 0) FROM avaliacoes_ecoponto WHERE status = 'APROVADO') AS media_avaliacoes"
        ),
        db.query(
          "SELECT tipo, titulo, descricao, data_evento, responsavel FROM (" +
            "SELECT 'USUARIO'::text AS tipo, u.nome::text AS titulo, " +
              "'Novo usuário cadastrado'::text AS descricao, u.data_cadastro AS data_evento, " +
              "u.nome::text AS responsavel FROM usuarios u " +
            "UNION ALL " +
            "SELECT 'ECOPONTO'::text, e.nome::text, 'Ecoponto cadastrado'::text, " +
              "e.data_cadastro, COALESCE(u.nome, 'Sistema')::text " +
              "FROM ecopontos e LEFT JOIN usuarios u ON u.id = e.criado_por " +
            "UNION ALL " +
            "SELECT 'AVALIACAO'::text, e.nome::text, " +
              "('Nova avaliação: ' || a.nota::text || '/5')::text, a.data_cadastro, u.nome::text " +
              "FROM avaliacoes_ecoponto a " +
              "INNER JOIN ecopontos e ON e.id = a.ecoponto_id " +
              "INNER JOIN usuarios u ON u.id = a.usuario_id " +
            "UNION ALL " +
            "SELECT 'COMENTARIO'::text, COALESCE(e.nome, p.titulo, 'Conteúdo')::text, " +
              "LEFT(c.conteudo, 140)::text, c.data_cadastro, u.nome::text " +
              "FROM comentarios c " +
              "INNER JOIN usuarios u ON u.id = c.usuario_id " +
              "LEFT JOIN ecopontos e ON e.id = c.ecoponto_id " +
              "LEFT JOIN publicacoes p ON p.id = c.publicacao_id " +
              "WHERE c.ativo = TRUE " +
            "UNION ALL " +
            "SELECT 'MODERACAO'::text, COALESCE(e.nome, p.titulo, 'Conteúdo')::text, " +
              "('Comentário ' || LOWER(c.status))::text, c.moderado_em, " +
              "COALESCE(m.nome, 'Administrador')::text " +
              "FROM comentarios c " +
              "LEFT JOIN ecopontos e ON e.id = c.ecoponto_id " +
              "LEFT JOIN publicacoes p ON p.id = c.publicacao_id " +
              "LEFT JOIN usuarios m ON m.id = c.moderado_por " +
              "WHERE c.moderado_em IS NOT NULL AND c.ativo = TRUE " +
            "UNION ALL " +
            "SELECT 'MODERACAO_AVALIACAO'::text, e.nome::text, " +
              "('Avaliação ' || LOWER(a.status))::text, a.moderado_em, " +
              "COALESCE(m.nome, 'Administrador')::text " +
              "FROM avaliacoes_ecoponto a " +
              "INNER JOIN ecopontos e ON e.id = a.ecoponto_id " +
              "LEFT JOIN usuarios m ON m.id = a.moderado_por " +
              "WHERE a.moderado_em IS NOT NULL" +
          ") AS atividades " +
          "WHERE data_evento IS NOT NULL " +
          "ORDER BY data_evento DESC LIMIT 15"
        )
      ]);

      return res.status(200).json({
        resumo: summary.rows[0] || {},
        atividades: activities.rows
      });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.get("/admin/usuarios", ...requireAdministrator, async (req, res) => {
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : "";
    const tipo = req.query.tipo === undefined || req.query.tipo === "TODOS"
      ? null
      : req.query.tipo;
    const situacao = req.query.situacao === undefined || req.query.situacao === "TODOS"
      ? null
      : req.query.situacao;

    if (
      busca.length > 100
      || (req.query.busca !== undefined && typeof req.query.busca !== "string")
      || (tipo !== null && !["COMUM", "ADMIN"].includes(tipo))
      || (situacao !== null && !["ATIVOS", "INATIVOS"].includes(situacao))
    ) {
      return res.status(400).json({
        error: "INVALID_USER_FILTER",
        message: "Os filtros de usuários são inválidos."
      });
    }

    const page = Number.parseInt(req.query.pagina || "1", 10);
    const limit = Number.parseInt(req.query.limite || "20", 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({
        error: "INVALID_PAGINATION",
        message: "Informe uma página válida e um limite entre 1 e 100."
      });
    }

    const ativo = situacao === null ? null : situacao === "ATIVOS";
    const values = [busca || null, tipo, ativo];
    try {
      const [list, count] = await Promise.all([
        db.query(
          "SELECT u.id, u.nome, u.email, u.telefone, u.tipo, u.ativo, u.data_cadastro, " +
            "COUNT(DISTINCT f.ecoponto_id)::integer AS favoritos, " +
            "COUNT(DISTINCT a.id)::integer AS avaliacoes, " +
            "COUNT(DISTINCT c.id) FILTER (WHERE c.ativo = TRUE)::integer AS comentarios " +
            "FROM usuarios u " +
            "LEFT JOIN ecopontos_favoritos f ON f.usuario_id = u.id " +
            "LEFT JOIN avaliacoes_ecoponto a ON a.usuario_id = u.id " +
            "LEFT JOIN comentarios c ON c.usuario_id = u.id " +
            "WHERE ($1::text IS NULL OR u.nome ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%') " +
            "AND ($2::varchar IS NULL OR u.tipo = $2) " +
            "AND ($3::boolean IS NULL OR u.ativo = $3) " +
            "GROUP BY u.id ORDER BY u.data_cadastro DESC LIMIT $4 OFFSET $5",
          [...values, limit, (page - 1) * limit]
        ),
        db.query(
          "SELECT COUNT(*)::integer AS total FROM usuarios u " +
            "WHERE ($1::text IS NULL OR u.nome ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%') " +
            "AND ($2::varchar IS NULL OR u.tipo = $2) " +
            "AND ($3::boolean IS NULL OR u.ativo = $3)",
          values
        )
      ]);

      const total = Number(count.rows[0]?.total || 0);
      return res.status(200).json({
        usuarios: list.rows.map(publicUser),
        paginacao: {
          pagina: page,
          limite: limit,
          total,
          paginas: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.patch("/admin/usuarios/:id", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) return invalidId(res);
    if (req.params.id === req.auth.userId) {
      return res.status(403).json({
        error: "SELF_ADMIN_CHANGE_FORBIDDEN",
        message: "Por segurança, não é permitido alterar o próprio perfil administrativo."
      });
    }

    const hasTipo = Object.prototype.hasOwnProperty.call(req.body || {}, "tipo");
    const hasAtivo = Object.prototype.hasOwnProperty.call(req.body || {}, "ativo");
    if (
      (!hasTipo && !hasAtivo)
      || (hasTipo && !["COMUM", "ADMIN"].includes(req.body.tipo))
      || (hasAtivo && typeof req.body.ativo !== "boolean")
    ) {
      return res.status(400).json({
        error: "INVALID_USER_UPDATE",
        message: "Informe um tipo de conta válido e/ou a situação ativa como verdadeiro ou falso."
      });
    }

    try {
      const updated = await withTransaction(db, async (client) => {
        const activeAdmins = await client.query(
          "SELECT id FROM usuarios WHERE tipo = 'ADMIN' AND ativo = TRUE ORDER BY id FOR UPDATE"
        );
        const targetResult = await client.query(
          "SELECT id, nome, email, telefone, tipo, ativo, data_cadastro " +
            "FROM usuarios WHERE id = $1 FOR UPDATE",
          [req.params.id]
        );

        if (targetResult.rowCount === 0) {
          throw createAdminError("ADMIN_USER_NOT_FOUND", "O usuário solicitado não foi encontrado.", 404);
        }

        const target = targetResult.rows[0];
        const nextTipo = hasTipo ? req.body.tipo : target.tipo;
        const nextAtivo = hasAtivo ? req.body.ativo : target.ativo;
        const removingActiveAdmin = target.tipo === "ADMIN"
          && target.ativo === true
          && (nextTipo !== "ADMIN" || nextAtivo !== true);

        if (removingActiveAdmin && activeAdmins.rowCount <= 1) {
          throw createAdminError(
            "LAST_ADMIN_REQUIRED",
            "A operação foi bloqueada porque o EcoMap precisa manter pelo menos um administrador ativo.",
            409
          );
        }

        const result = await client.query(
          "UPDATE usuarios SET tipo = $1, ativo = $2 WHERE id = $3 " +
            "RETURNING id, nome, email, telefone, tipo, ativo, data_cadastro",
          [nextTipo, nextAtivo, req.params.id]
        );
        return result.rows[0];
      });

      return res.status(200).json({
        message: "Permissões e situação do usuário atualizadas com sucesso.",
        usuario: publicUser(updated)
      });
    } catch (error) {
      return respondAdminError(res, error);
    }
  });

  router.get("/admin/comentarios", ...requireAdministrator, async (req, res) => {
    const status = statusFilter(req.query.status, STATUS_MODERACAO);
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : "";
    const limit = Number.parseInt(req.query.limite || "100", 10);

    if (
      status === undefined
      || busca.length > 100
      || (req.query.busca !== undefined && typeof req.query.busca !== "string")
      || !Number.isInteger(limit)
      || limit < 1
      || limit > 200
    ) {
      return res.status(400).json({
        error: "INVALID_COMMENT_FILTER",
        message: "Os filtros de comentários são inválidos."
      });
    }

    try {
      const result = await db.query(
        "SELECT c.id, c.conteudo, c.status, c.ativo, c.data_cadastro, c.data_atualizacao, " +
          "c.moderado_em, u.id AS usuario_id, u.nome AS autor, u.email AS autor_email, " +
          "COALESCE(e.nome, p.titulo, 'Conteúdo') AS destino, " +
          "CASE WHEN c.ecoponto_id IS NOT NULL THEN 'ECOPONTO' ELSE 'PUBLICACAO' END AS tipo_destino, " +
          "COALESCE(m.nome, '') AS moderador " +
          "FROM comentarios c INNER JOIN usuarios u ON u.id = c.usuario_id " +
          "LEFT JOIN ecopontos e ON e.id = c.ecoponto_id " +
          "LEFT JOIN publicacoes p ON p.id = c.publicacao_id " +
          "LEFT JOIN usuarios m ON m.id = c.moderado_por " +
          "WHERE c.ativo = TRUE " +
          "AND ($1::varchar IS NULL OR c.status = $1) " +
          "AND ($2::text IS NULL OR c.conteudo ILIKE '%' || $2 || '%' " +
          "OR COALESCE(e.nome, p.titulo, '') ILIKE '%' || $2 || '%') " +
          "ORDER BY CASE WHEN c.status = 'PENDENTE' THEN 0 ELSE 1 END, c.data_cadastro DESC " +
          "LIMIT $3",
        [status, busca || null, limit]
      );
      return res.status(200).json({ comentarios: result.rows });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.patch("/admin/comentarios/:id", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) return invalidId(res);
    const status = req.body?.status;
    if (!["APROVADO", "REJEITADO"].includes(status)) {
      return res.status(400).json({
        error: "INVALID_MODERATION_STATUS",
        message: "Escolha APROVADO ou REJEITADO."
      });
    }

    try {
      const result = await db.query(
        "UPDATE comentarios SET status = $1, ativo = TRUE, moderado_por = $2, moderado_em = NOW() " +
          "WHERE id = $3 RETURNING id, status, ativo, moderado_em",
        [status, req.auth.userId, req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "COMMENT_NOT_FOUND",
          message: "O comentário solicitado não foi encontrado."
        });
      }
      return res.status(200).json({
        message: status === "APROVADO" ? "Comentário aprovado e publicado." : "Comentário rejeitado.",
        comentario: result.rows[0]
      });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.delete("/admin/comentarios/:id", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) return invalidId(res);
    try {
      const result = await db.query(
        "UPDATE comentarios SET ativo = FALSE, moderado_por = $1, moderado_em = NOW() " +
          "WHERE id = $2 AND ativo = TRUE RETURNING id",
        [req.auth.userId, req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "COMMENT_NOT_FOUND",
          message: "O comentário não foi encontrado ou já está oculto."
        });
      }
      return res.status(200).json({
        message: "Comentário excluído da exibição pública. O histórico administrativo foi preservado.",
        id: result.rows[0].id
      });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.delete("/admin/comentarios", ...requireAdministrator, async (req, res) => {
    try {
      const result = await db.query(
        "UPDATE comentarios SET ativo = FALSE, moderado_por = $1, moderado_em = NOW() " +
          "WHERE ativo = TRUE RETURNING id",
        [req.auth.userId]
      );
      const total = Number.isInteger(result.rowCount) ? result.rowCount : result.rows.length;
      return res.status(200).json({
        message: total > 0
          ? "Todos os comentários ativos foram removidos da exibição pública. O histórico foi preservado."
          : "Não havia comentários ativos para excluir.",
        total_excluidos: total
      });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.get("/admin/avaliacoes", ...requireAdministrator, async (req, res) => {
    const status = statusFilter(req.query.status, STATUS_MODERACAO);
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : "";
    const limit = Number.parseInt(req.query.limite || "100", 10);

    if (
      status === undefined
      || busca.length > 100
      || (req.query.busca !== undefined && typeof req.query.busca !== "string")
      || !Number.isInteger(limit)
      || limit < 1
      || limit > 200
    ) {
      return res.status(400).json({
        error: "INVALID_REVIEW_FILTER",
        message: "Os filtros de avaliações são inválidos."
      });
    }

    try {
      const result = await db.query(
        "SELECT a.id, a.nota, a.status, a.data_cadastro, a.data_atualizacao, a.moderado_em, " +
          "u.id AS usuario_id, u.nome AS autor, u.email AS autor_email, e.id AS ecoponto_id, " +
          "e.nome AS ecoponto_nome, COALESCE(c.conteudo, '') AS comentario, " +
          "COALESCE(m.nome, '') AS moderador " +
          "FROM avaliacoes_ecoponto a " +
          "INNER JOIN usuarios u ON u.id = a.usuario_id " +
          "INNER JOIN ecopontos e ON e.id = a.ecoponto_id " +
          "LEFT JOIN LATERAL (" +
          "SELECT conteudo FROM comentarios " +
          "WHERE usuario_id = a.usuario_id AND ecoponto_id = a.ecoponto_id AND ativo = TRUE " +
          "ORDER BY data_cadastro DESC LIMIT 1" +
          ") c ON TRUE " +
          "LEFT JOIN usuarios m ON m.id = a.moderado_por " +
          "WHERE ($1::varchar IS NULL OR a.status = $1) " +
          "AND ($2::text IS NULL OR e.nome ILIKE '%' || $2 || '%' " +
          "OR u.nome ILIKE '%' || $2 || '%' OR COALESCE(c.conteudo, '') ILIKE '%' || $2 || '%') " +
          "ORDER BY CASE WHEN a.status = 'PENDENTE' THEN 0 ELSE 1 END, a.data_cadastro DESC " +
          "LIMIT $3",
        [status, busca || null, limit]
      );
      return res.status(200).json({ avaliacoes: result.rows });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  router.patch("/admin/avaliacoes/:id", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) return invalidId(res);
    const status = req.body?.status;
    if (!["APROVADO", "REJEITADO"].includes(status)) {
      return res.status(400).json({
        error: "INVALID_MODERATION_STATUS",
        message: "Escolha APROVADO ou REJEITADO."
      });
    }

    try {
      const result = await db.query(
        "UPDATE avaliacoes_ecoponto SET status = $1, moderado_por = $2, moderado_em = NOW() " +
          "WHERE id = $3 RETURNING id, status, moderado_em",
        [status, req.auth.userId, req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "REVIEW_NOT_FOUND",
          message: "A avaliação solicitada não foi encontrada."
        });
      }
      return res.status(200).json({
        message: status === "APROVADO" ? "Avaliação aprovada e publicada." : "Avaliação rejeitada.",
        avaliacao: result.rows[0]
      });
    } catch (error) {
      return unavailable(res, error);
    }
  });

  return router;
}

export default createAdminRouter();
