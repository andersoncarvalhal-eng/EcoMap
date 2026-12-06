import { Router } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "../db/pool.js";
import { hashPassword, isValidPassword, verifyPassword } from "../auth/password.js";
import { createRequireAuth } from "../middleware/auth.middleware.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function unavailable(res, operation, error) {
  console.error("Falha em " + operation + " da conta:", error.message);
  return res.status(503).json({
    error: "ACCOUNT_SERVICE_UNAVAILABLE",
    message: "Não foi possível acessar os dados da sua conta neste momento."
  });
}

function publicProfile(row) {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    telefone: row.telefone ?? null,
    tipo: row.tipo,
    data_cadastro: row.data_cadastro
  };
}

export function createAccountRouter({ db = pool, secret } = {}) {
  const router = Router();
  const requireAuth = createRequireAuth({ db, secret });
  const passwordChangeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    keyGenerator: (req) => req.auth.userId,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "TOO_MANY_PASSWORD_ATTEMPTS",
      message: "Muitas tentativas de alteração de senha. Aguarde 15 minutos."
    }
  });

  router.get("/me/resumo", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        "SELECT " +
          "(SELECT COUNT(*)::integer FROM ecopontos_favoritos WHERE usuario_id = $1) AS favoritos, " +
          "(SELECT COUNT(*)::integer FROM avaliacoes_ecoponto WHERE usuario_id = $1) AS avaliacoes, " +
          "(SELECT COUNT(*)::integer FROM comentarios WHERE usuario_id = $1 AND ativo = TRUE) AS comentarios",
        [req.auth.userId]
      );

      return res.status(200).json({ resumo: result.rows[0] });
    } catch (error) {
      return unavailable(res, "consultar resumo", error);
    }
  });

  router.get("/me/perfil", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        "SELECT id, nome, email, telefone, tipo, data_cadastro " +
          "FROM usuarios WHERE id = $1 AND ativo = TRUE LIMIT 1",
        [req.auth.userId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "ACCOUNT_NOT_FOUND",
          message: "A conta não foi encontrada."
        });
      }

      return res.status(200).json({ user: publicProfile(result.rows[0]) });
    } catch (error) {
      return unavailable(res, "consultar perfil", error);
    }
  });

  router.patch("/me/perfil", requireAuth, async (req, res) => {
    const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
    const telefone = req.body?.telefone == null
      ? null
      : typeof req.body.telefone === "string"
        ? req.body.telefone.trim() || null
        : undefined;

    if (
      nome.length < 2
      || nome.length > 150
      || telefone === undefined
      || (telefone !== null && telefone.length > 30)
    ) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Informe um nome entre 2 e 150 caracteres e um telefone com até 30 caracteres."
      });
    }

    try {
      const result = await db.query(
        "UPDATE usuarios SET nome = $1, telefone = $2 " +
          "WHERE id = $3 AND ativo = TRUE " +
          "RETURNING id, nome, email, telefone, tipo, data_cadastro",
        [nome, telefone, req.auth.userId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "ACCOUNT_NOT_FOUND",
          message: "A conta não foi encontrada."
        });
      }

      return res.status(200).json({
        message: "Perfil atualizado com sucesso.",
        user: publicProfile(result.rows[0])
      });
    } catch (error) {
      return unavailable(res, "atualizar perfil", error);
    }
  });

  router.patch("/me/senha", requireAuth, passwordChangeLimiter, async (req, res) => {
    const senhaAtual = req.body?.senha_atual;
    const novaSenha = req.body?.nova_senha;

    if (!isValidPassword(senhaAtual) || !isValidPassword(novaSenha)) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "As senhas devem ter entre 8 e 128 caracteres."
      });
    }

    if (senhaAtual === novaSenha) {
      return res.status(400).json({
        error: "PASSWORD_UNCHANGED",
        message: "Escolha uma senha diferente da atual."
      });
    }

    try {
      const current = await db.query(
        "SELECT senha_hash FROM usuarios WHERE id = $1 AND ativo = TRUE LIMIT 1",
        [req.auth.userId]
      );

      if (current.rowCount === 0) {
        return res.status(404).json({
          error: "ACCOUNT_NOT_FOUND",
          message: "A conta não foi encontrada."
        });
      }

      const valid = await verifyPassword(senhaAtual, current.rows[0].senha_hash);
      if (!valid) {
        return res.status(401).json({
          error: "CURRENT_PASSWORD_INVALID",
          message: "A senha atual não confere."
        });
      }

      const newHash = await hashPassword(novaSenha);
      const saved = await db.query(
        "UPDATE usuarios SET senha_hash = $1 WHERE id = $2 AND ativo = TRUE AND senha_hash = $3",
        [newHash, req.auth.userId, current.rows[0].senha_hash]
      );
      if (!saved.rowCount) {
        return res.status(409).json({
          error: "PASSWORD_CHANGE_CONFLICT",
          message: "A conta mudou durante a operação. Confira a senha atual e tente novamente."
        });
      }

      return res.status(200).json({
        message: "Senha alterada com sucesso. Sua sessão atual continua ativa."
      });
    } catch (error) {
      return unavailable(res, "alterar senha", error);
    }
  });

  router.get("/me/favoritos", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        "SELECT e.id, e.nome, e.endereco, e.latitude, e.longitude, " +
          "e.horario_funcionamento, e.ativo, f.data_cadastro AS data_favorito, " +
          "COALESCE(ARRAY(SELECT m.codigo FROM ecoponto_materiais em " +
          "INNER JOIN materiais m ON m.id = em.material_id " +
          "WHERE em.ecoponto_id = e.id AND m.ativo = TRUE ORDER BY m.nome), " +
          "ARRAY[]::varchar[]) AS materiais " +
          "FROM ecopontos_favoritos f " +
          "INNER JOIN ecopontos e ON e.id = f.ecoponto_id " +
          "WHERE f.usuario_id = $1 " +
          "ORDER BY f.data_cadastro DESC",
        [req.auth.userId]
      );

      return res.status(200).json({ favoritos: result.rows });
    } catch (error) {
      return unavailable(res, "listar favoritos", error);
    }
  });

  router.post("/me/favoritos/:ecopontoId", requireAuth, async (req, res) => {
    const ecopontoId = req.params.ecopontoId;
    if (!UUID_PATTERN.test(ecopontoId)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    try {
      const inserted = await db.query(
        "INSERT INTO ecopontos_favoritos (usuario_id, ecoponto_id) " +
          "SELECT $1, e.id FROM ecopontos e WHERE e.id = $2 AND e.ativo = TRUE " +
          "ON CONFLICT DO NOTHING RETURNING ecoponto_id",
        [req.auth.userId, ecopontoId]
      );

      if (inserted.rowCount > 0) {
        return res.status(201).json({
          message: "Ecoponto adicionado aos favoritos.",
          favorito: true,
          ecoponto_id: ecopontoId
        });
      }

      const existing = await db.query(
        "SELECT id FROM ecopontos WHERE id = $1 AND ativo = TRUE LIMIT 1",
        [ecopontoId]
      );

      if (existing.rowCount === 0) {
        return res.status(404).json({
          error: "ECOPONTO_NOT_FOUND",
          message: "O ecoponto não foi encontrado ou está inativo."
        });
      }

      return res.status(200).json({
        message: "Este ecoponto já está nos seus favoritos.",
        favorito: true,
        ecoponto_id: ecopontoId
      });
    } catch (error) {
      return unavailable(res, "adicionar favorito", error);
    }
  });

  router.delete("/me/favoritos/:ecopontoId", requireAuth, async (req, res) => {
    const ecopontoId = req.params.ecopontoId;
    if (!UUID_PATTERN.test(ecopontoId)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    try {
      const result = await db.query(
        "DELETE FROM ecopontos_favoritos WHERE usuario_id = $1 AND ecoponto_id = $2 RETURNING ecoponto_id",
        [req.auth.userId, ecopontoId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "FAVORITE_NOT_FOUND",
          message: "Este ecoponto não está nos seus favoritos."
        });
      }

      return res.status(200).json({
        message: "Ecoponto removido dos favoritos.",
        favorito: false,
        ecoponto_id: ecopontoId
      });
    } catch (error) {
      return unavailable(res, "remover favorito", error);
    }
  });

  router.get("/me/avaliacoes", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        "SELECT a.id, a.ecoponto_id, e.nome AS ecoponto_nome, a.nota, a.status AS status_avaliacao, " +
          "a.data_cadastro, a.data_atualizacao, c.conteudo AS comentario, " +
          "c.status AS status_comentario, c.data_cadastro AS data_comentario " +
          "FROM avaliacoes_ecoponto a " +
          "INNER JOIN ecopontos e ON e.id = a.ecoponto_id " +
          "LEFT JOIN LATERAL (" +
          "  SELECT conteudo, status, data_cadastro FROM comentarios " +
          "  WHERE usuario_id = $1 AND ecoponto_id = a.ecoponto_id AND ativo = TRUE " +
          "  ORDER BY data_cadastro DESC LIMIT 1" +
          ") c ON TRUE " +
          "WHERE a.usuario_id = $1 " +
          "ORDER BY a.data_atualizacao DESC",
        [req.auth.userId]
      );

      return res.status(200).json({ avaliacoes: result.rows });
    } catch (error) {
      return unavailable(res, "listar avaliações", error);
    }
  });

  return router;
}

export default createAccountRouter();
