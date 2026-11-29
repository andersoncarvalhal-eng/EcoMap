import { Router } from "express";
import { pool } from "../db/pool.js";
import { createRequireAuth } from "../middleware/auth.middleware.js";

export function createProfileRouter({ db = pool, secret } = {}) {
  const router = Router();
  const requireAuth = createRequireAuth({ db, secret });

  router.get("/me", requireAuth, (req, res) => {
    return res.status(200).json({
      user: {
        id: req.auth.userId,
        nome: req.auth.nome,
        email: req.auth.email,
        tipo: req.auth.role
      }
    });
  });

  return router;
}

export default createProfileRouter();
