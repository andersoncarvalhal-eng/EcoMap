import { pool } from "../db/pool.js";
import { verifyAccessToken } from "../auth/token.js";

export function createRequireAuth({ db = pool, secret } = {}) {
  return async function requireAuth(req, res, next) {
    if (!db) {
      return res.status(503).json({
        error: "DATABASE_UNAVAILABLE",
        message: "O serviço de autenticação está temporariamente indisponível."
      });
    }

    const authorization = req.get("authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return res.status(401).json({
        error: "AUTHENTICATION_REQUIRED",
        message: "Informe um token Bearer válido para acessar este recurso."
      });
    }

    let payload;
    try {
      payload = await verifyAccessToken(match[1], secret);
    } catch (error) {
      if (error.code === "JWT_SECRET_NOT_CONFIGURED") {
        return res.status(503).json({
          error: "AUTHENTICATION_NOT_CONFIGURED",
          message: "O serviço de autenticação não está configurado."
        });
      }

      return res.status(401).json({
        error: "INVALID_OR_EXPIRED_TOKEN",
        message: "O token é inválido ou expirou. Faça login novamente."
      });
    }

    let result;
    try {
      result = await db.query(
        "SELECT id, nome, email, tipo, ativo FROM usuarios WHERE id = $1 LIMIT 1",
        [payload.sub]
      );
    } catch (error) {
      console.error("Falha ao validar usuário autenticado:", error.message);
      return res.status(503).json({
        error: "AUTHENTICATION_UNAVAILABLE",
        message: "Não foi possível validar sua sessão neste momento."
      });
    }

    const user = result.rows[0];
    if (!user || user.ativo !== true) {
      return res.status(401).json({
        error: "ACCOUNT_INACTIVE",
        message: "A conta não está disponível. Faça login novamente ou contate o suporte."
      });
    }

    req.auth = {
      userId: user.id,
      nome: user.nome,
      email: user.email,
      role: user.tipo
    };

    return next();
  };
}

export function requireAdmin(req, res, next) {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({
      error: "ADMIN_REQUIRED",
      message: "Esta operação é permitida somente para administradores."
    });
  }

  return next();
}
