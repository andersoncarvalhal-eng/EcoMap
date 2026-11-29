import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createAuthRouter } from "../src/routes/auth.routes.js";
import { createRequireAuth, requireAdmin } from "../src/middleware/auth.middleware.js";
import { hashPassword, verifyPassword } from "../src/auth/password.js";
import { createAccessToken, verifyAccessToken } from "../src/auth/token.js";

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

function authApp(db, secret = TEST_SECRET) {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAuthRouter({ db, secret }));
  return app;
}

test("POST /api/v1/registro cria usuário comum e armazena hash Scrypt", async () => {
  let insertedValues;
  const db = {
    async query(sql, values) {
      assert.match(sql, /INSERT INTO usuarios/);
      assert.match(sql, /'COMUM', TRUE/);
      insertedValues = values;
      return {
        rows: [{
          id: "user-1",
          nome: values[0],
          email: values[1],
          tipo: "COMUM"
        }]
      };
    }
  };

  await withServer(authApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: "Ana da Silva",
        email: "ANA@EXEMPLO.COM",
        senha: "SenhaForte123"
      })
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.user.tipo, "COMUM");
    assert.equal(body.user.email, "ana@exemplo.com");
    assert.equal(body.user.senha_hash, undefined);
    assert.match(insertedValues[2], /^scrypt\$/);
    assert.equal(await verifyPassword("SenhaForte123", insertedValues[2]), true);
    assert.equal(await verifyPassword("senha-errada", insertedValues[2]), false);
  });
});

test("POST /api/v1/registro rejeita e-mail duplicado", async () => {
  const db = {
    async query() {
      const error = new Error("duplicate key");
      error.code = "23505";
      throw error;
    }
  };

  await withServer(authApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: "Ana da Silva",
        email: "ana@exemplo.com",
        senha: "SenhaForte123"
      })
    });
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.error, "EMAIL_ALREADY_REGISTERED");
  });
});

test("POST /api/v1/registro valida campos antes de consultar o banco", async () => {
  let queried = false;
  const db = { async query() { queried = true; return { rows: [] }; } };

  await withServer(authApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome: "A", email: "email-invalido", senha: "123" })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error, "VALIDATION_ERROR");
    assert.equal(queried, false);
  });
});

test("POST /api/v1/login autentica e retorna JWT válido", async () => {
  const senhaHash = await hashPassword("SenhaForte123");
  const db = {
    async query(sql, values) {
      assert.match(sql, /FROM usuarios/);
      assert.equal(values[0], "ana@exemplo.com");
      return {
        rows: [{
          id: "user-1",
          nome: "Ana da Silva",
          email: "ana@exemplo.com",
          senha_hash: senhaHash,
          tipo: "COMUM",
          ativo: true
        }]
      };
    }
  };

  await withServer(authApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ANA@EXEMPLO.COM", senha: "SenhaForte123" })
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.token_type, "Bearer");
    assert.equal(body.expires_in, 7200);
    assert.equal(body.user.senha_hash, undefined);

    const payload = await verifyAccessToken(body.token, TEST_SECRET);
    assert.equal(payload.sub, "user-1");
    assert.equal(payload.role, "COMUM");
  });
});

test("POST /api/v1/login não revela se e-mail ou senha estão incorretos", async () => {
  const senhaHash = await hashPassword("OutraSenha123");
  const db = {
    async query() {
      return {
        rows: [{
          id: "user-1",
          nome: "Ana da Silva",
          email: "ana@exemplo.com",
          senha_hash: senhaHash,
          tipo: "COMUM",
          ativo: true
        }]
      };
    }
  };

  await withServer(authApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ana@exemplo.com", senha: "SenhaErrada123" })
    });
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.error, "INVALID_CREDENTIALS");
    assert.equal(body.message, "E-mail ou senha inválidos.");
  });
});

test("JWT protege rotas, consulta conta ativa e usa papel atual do banco", async () => {
  const token = await createAccessToken({ id: "user-1", tipo: "ADMIN" }, TEST_SECRET);
  const db = {
    async query() {
      return { rows: [{ id: "user-1", tipo: "COMUM", ativo: true }] };
    }
  };
  const app = express();
  const auth = createRequireAuth({ db, secret: TEST_SECRET });
  app.get("/protegida", auth, (_req, res) => res.json({ ok: true }));
  app.get("/admin", auth, requireAdmin, (_req, res) => res.json({ ok: true }));

  await withServer(app, async (baseUrl) => {
    const missing = await fetch(baseUrl + "/protegida");
    assert.equal(missing.status, 401);

    const protectedResponse = await fetch(baseUrl + "/protegida", {
      headers: { Authorization: "Bearer " + token }
    });
    assert.equal(protectedResponse.status, 200);

    const adminResponse = await fetch(baseUrl + "/admin", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await adminResponse.json();
    assert.equal(adminResponse.status, 403);
    assert.equal(body.error, "ADMIN_REQUIRED");
  });
});

test("conta inativa não consegue usar token ainda válido", async () => {
  const token = await createAccessToken({ id: "user-1", tipo: "COMUM" }, TEST_SECRET);
  const db = {
    async query() {
      return { rows: [{ id: "user-1", tipo: "COMUM", ativo: false }] };
    }
  };
  const app = express();
  app.get(
    "/protegida",
    createRequireAuth({ db, secret: TEST_SECRET }),
    (_req, res) => res.json({ ok: true })
  );

  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + "/protegida", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.error, "ACCOUNT_INACTIVE");
  });
});

test("login limita tentativas inválidas por janela de 15 minutos", async () => {
  const db = { async query() { return { rows: [] }; } };

  await withServer(authApp(db), async (baseUrl) => {
    const statuses = [];
    for (let index = 0; index < 11; index += 1) {
      const response = await fetch(baseUrl + "/api/v1/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "ana@exemplo.com", senha: "SenhaErrada123" })
      });
      statuses.push(response.status);
    }

    assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
    assert.equal(statuses[10], 429);
  });
});
