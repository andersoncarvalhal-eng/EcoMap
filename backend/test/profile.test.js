import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createProfileRouter } from "../src/routes/profile.routes.js";
import { createAccessToken } from "../src/auth/token.js";

const TEST_SECRET = "test-only-secret-with-at-least-32-characters";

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

function profileApp(db) {
  const app = express();
  app.use("/api/v1", createProfileRouter({ db, secret: TEST_SECRET }));
  return app;
}

test("GET /api/v1/me exige autenticação", async () => {
  let queried = false;
  const db = {
    async query() {
      queried = true;
      return { rows: [] };
    }
  };

  await withServer(profileApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me");
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.error, "AUTHENTICATION_REQUIRED");
    assert.equal(queried, false);
  });
});

test("GET /api/v1/me retorna somente os dados públicos da conta autenticada", async () => {
  const token = await createAccessToken(
    { id: "user-1", tipo: "COMUM" },
    TEST_SECRET
  );
  const db = {
    async query(sql, values) {
      assert.match(sql, /SELECT id, nome, email, tipo, ativo FROM usuarios/);
      assert.deepEqual(values, ["user-1"]);
      return {
        rows: [{
          id: "user-1",
          nome: "Ana da Silva",
          email: "ana@exemplo.com",
          tipo: "COMUM",
          ativo: true,
          senha_hash: "não deve ser retornado"
        }]
      };
    }
  };

  await withServer(profileApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.user, {
      id: "user-1",
      nome: "Ana da Silva",
      email: "ana@exemplo.com",
      tipo: "COMUM"
    });
    assert.equal(body.user.senha_hash, undefined);
  });
});

test("GET /api/v1/me usa o papel atual do banco, não um papel antigo do JWT", async () => {
  const token = await createAccessToken(
    { id: "user-1", tipo: "ADMIN" },
    TEST_SECRET
  );
  const db = {
    async query() {
      return {
        rows: [{
          id: "user-1",
          nome: "Ana da Silva",
          email: "ana@exemplo.com",
          tipo: "COMUM",
          ativo: true
        }]
      };
    }
  };

  await withServer(profileApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.user.tipo, "COMUM");
  });
});

test("GET /api/v1/me rejeita token inválido", async () => {
  const db = { async query() { throw new Error("Não deveria consultar"); } };

  await withServer(profileApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me", {
      headers: { Authorization: "Bearer token-invalido" }
    });
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.error, "INVALID_OR_EXPIRED_TOKEN");
  });
});

test("GET /api/v1/me rejeita conta inativa", async () => {
  const token = await createAccessToken(
    { id: "user-1", tipo: "COMUM" },
    TEST_SECRET
  );
  const db = {
    async query() {
      return {
        rows: [{
          id: "user-1",
          nome: "Ana da Silva",
          email: "ana@exemplo.com",
          tipo: "COMUM",
          ativo: false
        }]
      };
    }
  };

  await withServer(profileApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.error, "ACCOUNT_INACTIVE");
  });
});

test("GET /api/v1/me responde 503 quando o banco falha", async () => {
  const token = await createAccessToken(
    { id: "user-1", tipo: "COMUM" },
    TEST_SECRET
  );
  const db = {
    async query() {
      throw new Error("falha simulada");
    }
  };

  await withServer(profileApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.error, "AUTHENTICATION_UNAVAILABLE");
  });
});
