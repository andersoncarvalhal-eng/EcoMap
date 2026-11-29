import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createReviewsRouter } from "../src/routes/reviews.routes.js";
import { createAccessToken } from "../src/auth/token.js";

const TEST_SECRET = "test-only-secret-with-at-least-32-characters";
const USER_ID = "123e4567-e89b-42d3-a456-426614174000";
const ECO_ID = "123e4567-e89b-42d3-a456-426614174001";

async function withServer(app, run) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    await run("http://127.0.0.1:" + address.port);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

function reviewsApp(db) {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createReviewsRouter({ db, secret: TEST_SECRET }));
  return app;
}

async function token() {
  return createAccessToken({ id: USER_ID, tipo: "COMUM" }, TEST_SECRET);
}

function authQuery(sql) {
  return sql.includes("SELECT id, nome, email, tipo, ativo FROM usuarios");
}

test("GET /api/v1/ecopontos/:id/avaliacoes lista avaliações públicas", async () => {
  const db = {
    async query(sql, values) {
      assert.deepEqual(values, [ECO_ID]);
      if (sql.includes("SELECT id FROM ecopontos")) return { rows: [{ id: ECO_ID }], rowCount: 1 };
      assert.match(sql, /FROM avaliacoes_ecoponto a/);
      assert.match(sql, /a\.status = 'APROVADO'/);
      assert.match(sql, /AND status = 'APROVADO' AND ativo = TRUE/);
      return { rows: [{ id: "review-1", nota: 5, autor: "Ana", texto: "Muito bom" }], rowCount: 1 };
    }
  };

  await withServer(reviewsApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/" + ECO_ID + "/avaliacoes");
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.avaliacoes[0].autor, "Ana");
  });
});

test("GET /api/v1/ecopontos/:id/avaliacoes rejeita ID inválido", async () => {
  const db = { async query() { throw new Error("A consulta não deveria ser executada."); } };

  await withServer(reviewsApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/invalido/avaliacoes");
    assert.equal(response.status, 400);
  });
});

test("POST /api/v1/ecopontos/:id/avaliacoes exige autenticação", async () => {
  const db = { async query() { throw new Error("A consulta não deveria ser executada."); } };

  await withServer(reviewsApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/" + ECO_ID + "/avaliacoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nota: 5 })
    });
    assert.equal(response.status, 401);
  });
});

test("POST /api/v1/ecopontos/:id/avaliacoes valida a nota antes de gravar", async () => {
  const db = {
    async query(sql) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      throw new Error("A consulta não deveria ser executada.");
    }
  };
  const accessToken = await token();

  await withServer(reviewsApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/" + ECO_ID + "/avaliacoes", {
      method: "POST",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ nota: 8 })
    });
    assert.equal(response.status, 400);
  });
});

test("POST /api/v1/ecopontos/:id/avaliacoes grava nota e comentário para moderação", async () => {
  let savedSql = "";
  let savedValues = null;
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      savedSql = sql;
      savedValues = values;
      return { rows: [{ id: "review-1", nota: 5, comentario_id: "comment-1" }], rowCount: 1 };
    }
  };
  const accessToken = await token();

  await withServer(reviewsApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/" + ECO_ID + "/avaliacoes", {
      method: "POST",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ nota: 5, comentario: "Local organizado." })
    });
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.match(savedSql, /ON CONFLICT \(ecoponto_id, usuario_id\)/);
    assert.match(savedSql, /INSERT INTO comentarios/);
    assert.match(savedSql, /'PENDENTE'/);
    assert.match(savedSql, /moderado_por = NULL/);
    assert.deepEqual(savedValues, [ECO_ID, USER_ID, 5, "Local organizado."]);
    assert.equal(body.comentario_moderado, true);
  });
});


test("GET /api/v1/ecopontos/:id/avaliacoes exibe somente notas aprovadas", async () => {
  const db = {
    async query(sql, values) {
      if (sql.includes("SELECT id FROM ecopontos")) {
        assert.deepEqual(values, [ECO_ID]);
        return { rows: [{ id: ECO_ID }], rowCount: 1 };
      }
      assert.match(sql, /a\.status = 'APROVADO'/);
      return { rows: [{ id: "review-approved", nota: 5 }], rowCount: 1 };
    }
  };

  await withServer(reviewsApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/" + ECO_ID + "/avaliacoes");
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.avaliacoes.length, 1);
    assert.equal(body.avaliacoes[0].id, "review-approved");
  });
});
