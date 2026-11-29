import { Router } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "../db/pool.js";
import { hashPassword, isValidPassword, verifyPassword } from "../auth/password.js";
import { ACCESS_TOKEN_TTL_SECONDS, createAccessToken } from "../auth/token.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    tipo: user.tipo
  };
}

function unavailable(res) {
  return res.status(503).json({
    error: "DATABASE_UNAVAILABLE",
    message: "O serviço está temporariamente indisponível. Tente novamente."
  });
}

export function createAuthRouter({ db = pool, secret } = {}) {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
      error: "TOO_MANY_LOGIN_ATTEMPTS",
      message: "Muitas tentativas de login. Aguarde 15 minutos antes de tentar novamente."
    }
  });

  router.post("/registro", async (req, res) => {
    if (!db) return unavailable(res);

    const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
    const senha = req.body?.senha;

    if (
      nome.length < 2
      || nome.length > 150
      || email.length > 254
      || !EMAIL_PATTERN.test(email)
      || !isValidPassword(senha)
    ) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Informe um nome válido, um e-mail válido e uma senha entre 8 e 128 caracteres."
      });
    }

    try {
      const senhaHash = await hashPassword(senha);
      const result = await db.query(
        "INSERT INTO usuarios (nome, email, senha_hash, tipo, ativo)\n"
          + "VALUES ($1, $2, $3, 'COMUM', TRUE)\n"
          + "RETURNING id, nome, email, tipo",
        [nome, email, senhaHash]
      );

      return res.status(201).json({
        message: "Conta registrada com sucesso.",
        user: publicUser(result.rows[0])
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          error: "EMAIL_ALREADY_REGISTERED",
          message: "Já existe uma conta cadastrada com este e-mail."
        });
      }

      console.error("Falha ao registrar usuário:", error.message);
      return res.status(500).json({
        error: "REGISTRATION_FAILED",
        message: "Não foi possível concluir o cadastro. Tente novamente."
      });
    }
  });

  router.post("/login", loginLimiter, async (req, res) => {
    if (!db) return unavailable(res);

    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
    const senha = req.body?.senha;

    if (
      !EMAIL_PATTERN.test(email)
      || typeof senha !== "string"
      || senha.length === 0
      || senha.length > 128
    ) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Informe um e-mail e uma senha válidos."
      });
    }

    let user;
    try {
      const result = await db.query(
        "SELECT id, nome, email, senha_hash, tipo, ativo\n"
          + "FROM usuarios\n"
          + "WHERE LOWER(email) = $1\n"
          + "LIMIT 1",
        [email]
      );
      user = result.rows[0];
    } catch (error) {
      console.error("Falha ao consultar usuário no login:", error.message);
      return unavailable(res);
    }

    const passwordIsValid = user?.ativo === true
      && await verifyPassword(senha, user.senha_hash);

    if (!passwordIsValid) {
      return res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "E-mail ou senha inválidos."
      });
    }

    let token;
    try {
      token = await createAccessToken(user, secret);
    } catch (error) {
      if (error.code === "JWT_SECRET_NOT_CONFIGURED") {
        return res.status(503).json({
          error: "AUTHENTICATION_NOT_CONFIGURED",
          message: "O serviço de autenticação ainda não está configurado."
        });
      }

      console.error("Falha ao gerar token de acesso:", error.message);
      return res.status(500).json({
        error: "TOKEN_GENERATION_FAILED",
        message: "Não foi possível concluir o login. Tente novamente."
      });
    }

    return res.status(200).json({
      message: "Login efetuado com sucesso.",
      token,
      token_type: "Bearer",
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      user: publicUser(user)
    });
  });

  return router;
}

export default createAuthRouter();
