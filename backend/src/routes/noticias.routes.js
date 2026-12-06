import { Router } from "express";
import { pool } from "../db/pool.js";
import {
  createRequireAuth,
  requireAdmin,
} from "../middleware/auth.middleware.js";

const columns = "id, titulo, resumo, imagem_url, data_publicacao AS criado_em";
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readFields(body) {
  const fields = ["titulo", "resumo", "imagem_url"].map((key) =>
    typeof body?.[key] === "string" ? body[key].trim() : "",
  );
  const [title, summary, image] = fields;
  if (
    !title ||
    title.length > 200 ||
    !summary ||
    summary.length > 500 ||
    image.length > 2048
  )
    return null;
  if (!URL.canParse(image)) return null;
  const url = new URL(image);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    return null;
  return fields;
}

export function createNoticiasRouter({ db = pool, secret } = {}) {
  const router = Router();
  const admin = [createRequireAuth({ db, secret }), requireAdmin];
  function unavailable(res) {
    return res
      .status(503)
      .json({
        error: "NEWS_UNAVAILABLE",
        message: "Não foi possível acessar as notícias. Tente novamente.",
      });
  }
  function missing(res) {
    return res
      .status(404)
      .json({ error: "NEWS_NOT_FOUND", message: "Notícia não encontrada." });
  }
  router.param("noticiaId", (_req, res, next, id) => {
    if (!uuid.test(id))
      return res
        .status(400)
        .json({
          error: "INVALID_ID",
          message: "Identificador de notícia inválido.",
        });
    next();
  });

  async function list(res, publishedOnly) {
    const published = publishedOnly ? " AND data_publicacao <= NOW()" : "";
    try {
      const result = await db.query(
        "SELECT " +
          columns +
          " FROM publicacoes WHERE ativo" +
          published +
          " ORDER BY data_publicacao DESC NULLS LAST, id",
      );
      return res.json({ noticias: result.rows });
    } catch {
      return unavailable(res);
    }
  }
  router.get("/noticias", (_req, res) => list(res, true));
  router.get("/admin/noticias", ...admin, (_req, res) => list(res, false));

  async function save(req, res) {
    const fields = readFields(req.body);
    if (!fields)
      return res
        .status(400)
        .json({
          error: "INVALID_NEWS",
          message:
            "Informe título (até 200 caracteres), resumo (até 500) e URL de imagem HTTP(S) válida (até 2048).",
        });
    const id = req.params.noticiaId;
    const sql = id
      ? "UPDATE publicacoes SET titulo=$1, resumo=$2, imagem_url=$3, atualizado_por=$4 WHERE id=$5 AND ativo"
      : "INSERT INTO publicacoes (titulo,resumo,imagem_url,conteudo,criado_por,data_publicacao) VALUES ($1,$2,$3,'',$4,NOW())";
    const params = [...fields, req.auth.userId];
    if (id) params.push(id);
    try {
      const result = await db.query(sql + " RETURNING " + columns, params);
      if (!result.rowCount) return missing(res);
      return res.status(id ? 200 : 201).json({ noticia: result.rows[0] });
    } catch {
      return unavailable(res);
    }
  }
  router.post("/admin/noticias", ...admin, save);
  router.put("/admin/noticias/:noticiaId", ...admin, save);
  router.delete("/admin/noticias/:noticiaId", ...admin, async (req, res) => {
    try {
      const result = await db.query(
        "UPDATE publicacoes SET ativo=FALSE, atualizado_por=$1 WHERE id=$2 AND ativo",
        [req.auth.userId, req.params.noticiaId],
      );
      if (!result.rowCount) return missing(res);
      return res.json({ message: "Notícia removida." });
    } catch {
      return unavailable(res);
    }
  });
  return router;
}
export default createNoticiasRouter();
