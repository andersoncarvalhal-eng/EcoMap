import { Router } from "express";
import { pool } from "../db/pool.js";
import { createRequireAuth, requireAdmin } from "../middleware/auth.middleware.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MATERIAL_CODE_PATTERN = /^[a-z0-9_]{1,40}$/;

const ECOPONTO_SELECT = `
  SELECT
    e.id,
    e.nome,
    e.endereco,
    e.latitude,
    e.longitude,
    e.horario_funcionamento,
    e.contato,
    e.ativo,
    COALESCE(
      ARRAY(
        SELECT m.codigo
        FROM ecoponto_materiais em
        INNER JOIN materiais m ON m.id = em.material_id
        WHERE em.ecoponto_id = e.id AND m.ativo = TRUE
        ORDER BY m.nome
      ),
      ARRAY[]::VARCHAR[]
    ) AS materiais
  FROM ecopontos e
`;

function databaseUnavailable(res) {
  return res.status(503).json({
    error: "DATABASE_UNAVAILABLE",
    message: "O serviço está temporariamente indisponível. Tente novamente."
  });
}

function publicEcoponto(row) {
  return {
    id: row.id,
    nome: row.nome,
    endereco: row.endereco,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    horario_funcionamento: row.horario_funcionamento,
    contato: row.contato ?? null,
    ativo: row.ativo,
    materiais: Array.isArray(row.materiais) ? row.materiais : []
  };
}

function validateEcoponto(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;

  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  const endereco = typeof body.endereco === "string" ? body.endereco.trim() : "";
  const horario = typeof body.horario_funcionamento === "string"
    ? body.horario_funcionamento.trim()
    : "";
  const contato = body.contato == null
    ? null
    : typeof body.contato === "string"
      ? body.contato.trim() || null
      : undefined;
  const materiais = body.materiais;

  if (
    nome.length < 2
    || nome.length > 180
    || endereco.length < 2
    || endereco.length > 1000
    || !Number.isFinite(body.latitude)
    || body.latitude < -90
    || body.latitude > 90
    || !Number.isFinite(body.longitude)
    || body.longitude < -180
    || body.longitude > 180
    || horario.length < 2
    || horario.length > 160
    || contato === undefined
    || (contato !== null && contato.length > 80)
    || !Array.isArray(materiais)
    || materiais.length < 1
    || materiais.length > 8
    || materiais.some((codigo) =>
      typeof codigo !== "string" || !MATERIAL_CODE_PATTERN.test(codigo)
    )
    || new Set(materiais).size !== materiais.length
  ) {
    return null;
  }

  return {
    nome,
    endereco,
    latitude: body.latitude,
    longitude: body.longitude,
    horario_funcionamento: horario,
    contato,
    materiais
  };
}

async function withTransaction(db, work) {
  const client = await db.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await work(client);

    await client.query("COMMIT");
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (_rollbackError) {
        // Preserve the original failure; the connection is released below.
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

async function ensureMaterialsExist(client, codes) {
  const result = await client.query(
    "SELECT codigo FROM materiais WHERE codigo = ANY($1::varchar[]) AND ativo = TRUE",
    [codes]
  );

  const found = new Set(result.rows.map((row) => row.codigo));
  if (found.size !== codes.length) {
    const error = new Error("Um ou mais materiais informados não existem ou estão inativos.");
    error.code = "INVALID_MATERIAL_CODES";
    throw error;
  }
}

async function associateMaterials(client, ecopontoId, codes) {
  await client.query(
    "INSERT INTO ecoponto_materiais (ecoponto_id, material_id) "
      + "SELECT $1, m.id FROM materiais m "
      + "WHERE m.codigo = ANY($2::varchar[]) AND m.ativo = TRUE "
      + "ON CONFLICT DO NOTHING",
    [ecopontoId, codes]
  );
}

function handleDatabaseError(res, error, operation) {
  if (error.code === "INVALID_MATERIAL_CODES") {
    return res.status(400).json({
      error: "INVALID_MATERIALS",
      message: "Selecione somente materiais existentes e ativos."
    });
  }

  if (error.code === "ECOPONTO_NOT_FOUND") {
    return res.status(404).json({
      error: "ECOPONTO_NOT_FOUND",
      message: "O ecoponto solicitado não foi encontrado."
    });
  }

  if (error.code === "23505") {
    return res.status(409).json({
      error: "ECOPONTO_ALREADY_EXISTS",
      message: "Já existe um ecoponto com este nome."
    });
  }

  console.error("Falha ao " + operation + " ecoponto:", error.message);
  return databaseUnavailable(res);
}

export function createEcopontosRouter({ db = pool, secret } = {}) {
  const router = Router();
  const requireAuth = createRequireAuth({ db, secret });
  const requireAdministrator = [requireAuth, requireAdmin];

  router.get("/materiais", async (_req, res) => {
    if (!db) return databaseUnavailable(res);

    try {
      const result = await db.query(
        "SELECT codigo, nome, descricao, icone "
          + "FROM materiais WHERE ativo = TRUE ORDER BY nome ASC"
      );

      return res.status(200).json({ materiais: result.rows });
    } catch (error) {
      console.error("Falha ao listar materiais:", error.message);
      return databaseUnavailable(res);
    }
  });

  // Consulta pública: somente ecopontos ativos são exibidos no mapa.
  router.get("/ecopontos", async (req, res) => {
    if (!db) return databaseUnavailable(res);

    const material = req.query.material ?? null;
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : null;

    if (
      (material !== null && (
        typeof material !== "string" || !MATERIAL_CODE_PATTERN.test(material)
      ))
      || (req.query.busca !== undefined && typeof req.query.busca !== "string")
      || (busca !== null && busca.length > 100)
    ) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "O filtro informado é inválido."
      });
    }

    try {
      const result = await db.query(
        ECOPONTO_SELECT
          + " WHERE e.ativo = TRUE "
          + "AND ($1::varchar IS NULL OR EXISTS ("
          + "  SELECT 1 FROM ecoponto_materiais em "
          + "  INNER JOIN materiais m ON m.id = em.material_id "
          + "  WHERE em.ecoponto_id = e.id AND m.codigo = $1 AND m.ativo = TRUE"
          + ")) "
          + "AND ($2::text IS NULL OR e.nome ILIKE '%' || $2 || '%' "
          + "OR e.endereco ILIKE '%' || $2 || '%') "
          + "ORDER BY e.nome ASC",
        [material, busca || null]
      );

      return res.status(200).json({
        ecopontos: result.rows.map(publicEcoponto)
      });
    } catch (error) {
      console.error("Falha ao listar ecopontos:", error.message);
      return databaseUnavailable(res);
    }
  });

  router.get("/ecopontos/:id", async (req, res) => {
    if (!db) return databaseUnavailable(res);

    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    try {
      const result = await db.query(
        ECOPONTO_SELECT + " WHERE e.id = $1 AND e.ativo = TRUE LIMIT 1",
        [req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "ECOPONTO_NOT_FOUND",
          message: "O ecoponto solicitado não foi encontrado."
        });
      }

      return res.status(200).json({
        ecoponto: publicEcoponto(result.rows[0])
      });
    } catch (error) {
      console.error("Falha ao consultar ecoponto:", error.message);
      return databaseUnavailable(res);
    }
  });

  // Área administrativa: inclui ecopontos inativos para consulta e gestão.
  router.get("/admin/ecopontos", ...requireAdministrator, async (req, res) => {
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : null;

    if (
      (req.query.busca !== undefined && typeof req.query.busca !== "string")
      || (busca !== null && busca.length > 100)
    ) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "O filtro informado é inválido."
      });
    }

    try {
      const result = await db.query(
        ECOPONTO_SELECT
          + " WHERE ($1::text IS NULL OR e.nome ILIKE '%' || $1 || '%' "
          + "OR e.endereco ILIKE '%' || $1 || '%') "
          + "ORDER BY e.ativo DESC, e.nome ASC",
        [busca || null]
      );

      return res.status(200).json({
        ecopontos: result.rows.map(publicEcoponto)
      });
    } catch (error) {
      console.error("Falha ao listar ecopontos para administração:", error.message);
      return databaseUnavailable(res);
    }
  });

  router.post("/ecopontos", ...requireAdministrator, async (req, res) => {
    const data = validateEcoponto(req.body);

    if (!data) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Informe nome, endereço, coordenadas válidas, horário e ao menos um material aceito."
      });
    }

    try {
      const ecoponto = await withTransaction(db, async (client) => {
        await ensureMaterialsExist(client, data.materiais);

        const result = await client.query(
          "INSERT INTO ecopontos "
            + "(nome, endereco, latitude, longitude, horario_funcionamento, contato, ativo, criado_por, atualizado_por) "
            + "VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $7) "
            + "RETURNING id, nome, endereco, latitude, longitude, horario_funcionamento, contato, ativo",
          [
            data.nome,
            data.endereco,
            data.latitude,
            data.longitude,
            data.horario_funcionamento,
            data.contato,
            req.auth.userId
          ]
        );

        const saved = result.rows[0];
        await associateMaterials(client, saved.id, data.materiais);
        return publicEcoponto({ ...saved, materiais: data.materiais });
      });

      return res.status(201).json({
        message: "Ecoponto cadastrado com sucesso.",
        ecoponto
      });
    } catch (error) {
      return handleDatabaseError(res, error, "cadastrar");
    }
  });

  router.put("/ecopontos/:id", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    const data = validateEcoponto(req.body);
    if (!data) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Informe nome, endereço, coordenadas válidas, horário e ao menos um material aceito."
      });
    }

    try {
      const ecoponto = await withTransaction(db, async (client) => {
        await ensureMaterialsExist(client, data.materiais);

        const result = await client.query(
          "UPDATE ecopontos SET "
            + "nome = $1, endereco = $2, latitude = $3, longitude = $4, "
            + "horario_funcionamento = $5, contato = $6, atualizado_por = $7 "
            + "WHERE id = $8 "
            + "RETURNING id, nome, endereco, latitude, longitude, horario_funcionamento, contato, ativo",
          [
            data.nome,
            data.endereco,
            data.latitude,
            data.longitude,
            data.horario_funcionamento,
            data.contato,
            req.auth.userId,
            req.params.id
          ]
        );

        if (result.rowCount === 0) {
          const error = new Error("Ecoponto não encontrado.");
          error.code = "ECOPONTO_NOT_FOUND";
          throw error;
        }

        await client.query(
          "DELETE FROM ecoponto_materiais WHERE ecoponto_id = $1",
          [req.params.id]
        );
        await associateMaterials(client, req.params.id, data.materiais);

        return publicEcoponto({
          ...result.rows[0],
          materiais: data.materiais
        });
      });

      return res.status(200).json({
        message: "Ecoponto atualizado com sucesso.",
        ecoponto
      });
    } catch (error) {
      return handleDatabaseError(res, error, "atualizar");
    }
  });

  // Reativa um ecoponto inativado, preservando todo o histórico.
  router.patch("/admin/ecopontos/:id/reativar", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    try {
      const result = await db.query(
        "UPDATE ecopontos SET ativo = TRUE, atualizado_por = $2 " +
          "WHERE id = $1 AND ativo = FALSE RETURNING id",
        [req.params.id, req.auth.userId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "ECOPONTO_NOT_FOUND",
          message: "O ecoponto não foi encontrado ou já está ativo."
        });
      }

      return res.status(200).json({
        message: "Ecoponto reativado e publicado no mapa.",
        id: result.rows[0].id,
        ativo: true
      });
    } catch (error) {
      return handleDatabaseError(res, error, "reativar");
    }
  });

  // A exclusão é lógica (ativo = FALSE) para preservar avaliações e histórico.
  router.delete("/ecopontos/:id", ...requireAdministrator, async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({
        error: "INVALID_ECOPONTO_ID",
        message: "O identificador do ecoponto é inválido."
      });
    }

    try {
      const result = await db.query(
        "UPDATE ecopontos SET ativo = FALSE, atualizado_por = $2 "
          + "WHERE id = $1 AND ativo = TRUE RETURNING id",
        [req.params.id, req.auth.userId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "ECOPONTO_NOT_FOUND",
          message: "O ecoponto solicitado não foi encontrado ou já está inativo."
        });
      }

      return res.status(200).json({
        message: "Ecoponto inativado com sucesso.",
        id: result.rows[0].id,
        ativo: false
      });
    } catch (error) {
      return handleDatabaseError(res, error, "inativar");
    }
  });

  return router;
}

export default createEcopontosRouter();
