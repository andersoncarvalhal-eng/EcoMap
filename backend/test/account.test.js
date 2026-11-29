import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createAccountRouter } from "../src/routes/account.routes.js";
import { createAccessToken } from "../src/auth/token.js";
import { hashPassword } from "../src/auth/password.js";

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

async function makeToken() {
  return createAccessToken({ id: USER_ID, tipo: "COMUM" }, TEST_SECRET);
}

function accountApp(db) {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAccountRouter({ db, secret: TEST_SECRET }));
  return app;
}

function withAuth(token) {
  return { Authorization: "Bearer " + token };
}

function authQuery(sql) {
  return sql.includes("SELECT id, nome, email, tipo, ativo FROM usuarios");
}

test("GET /api/v1/me/resumo retorna contagens da conta autenticada", async () => {
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      assert.match(sql, /ecopontos_favoritos/);
      assert.deepEqual(values, [USER_ID]);
      return { rows: [{ favoritos: 2, avaliacoes: 3, comentarios: 1 }], rowCount: 1 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/resumo", { headers: withAuth(token) });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(body.resumo, { favoritos: 2, avaliacoes: 3, comentarios: 1 });
  });
});

test("GET /api/v1/me/perfil retorna dados públicos e telefone", async () => {
  const db = {
    async query(sql) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      assert.match(sql, /SELECT id, nome, email, telefone, tipo, data_cadastro FROM usuarios/);
      return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", telefone: "98999990000", tipo: "COMUM", data_cadastro: "2026-11-29T00:00:00.000Z" }], rowCount: 1 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/perfil", { headers: withAuth(token) });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.user.telefone, "98999990000");
    assert.equal(body.user.email, "ana@example.com");
    assert.equal(body.user.senha_hash, undefined);
  });
});

test("PATCH /api/v1/me/perfil atualiza nome e telefone sem permitir alterar e-mail", async () => {
  let updateValues;
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      assert.match(sql, /UPDATE usuarios SET nome = \$1, telefone = \$2/);
      updateValues = values;
      return { rows: [{ id: USER_ID, nome: values[0], email: "ana@example.com", telefone: values[1], tipo: "COMUM", data_cadastro: null }], rowCount: 1 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/perfil", {
      method: "PATCH",
      headers: { ...withAuth(token), "Content-Type": "application/json" },
      body: JSON.stringify({ nome: "Ana Souza", telefone: "98988887777", email: "attacker@example.com" })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(updateValues, ["Ana Souza", "98988887777", USER_ID]);
    assert.equal(body.user.email, "ana@example.com");
  });
});

test("PATCH /api/v1/me/perfil valida os campos antes de consultar o banco", async () => {
  let profileQueryCalled = false;
  const db = {
    async query(sql) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      profileQueryCalled = true;
      return { rows: [], rowCount: 0 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/perfil", {
      method: "PATCH",
      headers: { ...withAuth(token), "Content-Type": "application/json" },
      body: JSON.stringify({ nome: "A", telefone: "x".repeat(31) })
    });
    assert.equal(response.status, 400);
    assert.equal(profileQueryCalled, false);
  });
});

test("POST e DELETE /api/v1/me/favoritos adicionam e removem favoritos", async () => {
  const statements = [];
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      statements.push(sql);
      assert.deepEqual(values, [USER_ID, ECO_ID]);
      if (sql.startsWith("INSERT INTO ecopontos_favoritos")) {
        return { rows: [{ ecoponto_id: ECO_ID }], rowCount: 1 };
      }
      return { rows: [{ ecoponto_id: ECO_ID }], rowCount: 1 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const add = await fetch(baseUrl + "/api/v1/me/favoritos/" + ECO_ID, {
      method: "POST", headers: withAuth(token)
    });
    const addBody = await add.json();
    assert.equal(add.status, 201);
    assert.equal(addBody.favorito, true);

    const remove = await fetch(baseUrl + "/api/v1/me/favoritos/" + ECO_ID, {
      method: "DELETE", headers: withAuth(token)
    });
    const removeBody = await remove.json();
    assert.equal(remove.status, 200);
    assert.equal(removeBody.favorito, false);
    assert.equal(statements.length, 2);
  });
});

test("POST /api/v1/me/favoritos rejeita identificador inválido", async () => {
  const db = {
    async query(sql) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      throw new Error("A consulta não deveria ser executada.");
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/favoritos/invalido", {
      method: "POST", headers: withAuth(token)
    });
    assert.equal(response.status, 400);
  });
});

test("GET /api/v1/me/favoritos retorna dados dos ecopontos salvos", async () => {
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      assert.match(sql, /FROM ecopontos_favoritos f/);
      assert.deepEqual(values, [USER_ID]);
      return { rows: [{ id: ECO_ID, nome: "Ecoponto Centro", materiais: ["reciclaveis"], ativo: true }], rowCount: 1 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/favoritos", { headers: withAuth(token) });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.favoritos.length, 1);
    assert.equal(body.favoritos[0].nome, "Ecoponto Centro");
  });
});

test("GET /api/v1/me/avaliacoes retorna avaliações da conta autenticada", async () => {
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      assert.match(sql, /FROM avaliacoes_ecoponto a/);
      assert.deepEqual(values, [USER_ID]);
      return { rows: [{ id: "review-1", ecoponto_id: ECO_ID, ecoponto_nome: "Ecoponto Centro", nota: 5, status_comentario: "APROVADO" }], rowCount: 1 };
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/avaliacoes", { headers: withAuth(token) });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.avaliacoes[0].nota, 5);
  });
});

test("PATCH /api/v1/me/senha exige a senha atual e grava novo hash", async () => {
  const oldHash = await hashPassword("SenhaAtual123");
  let savedHash = null;
  const db = {
    async query(sql, values) {
      if (authQuery(sql)) return { rows: [{ id: USER_ID, nome: "Ana", email: "ana@example.com", tipo: "COMUM", ativo: true }] };
      if (sql.includes("SELECT senha_hash")) return { rows: [{ senha_hash: oldHash }], rowCount: 1 };
      if (sql.includes("UPDATE usuarios SET senha_hash")) {
        savedHash = values[0];
        return { rows: [], rowCount: 1 };
      }
      throw new Error("Consulta inesperada: " + sql);
    }
  };
  const token = await makeToken();

  await withServer(accountApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/me/senha", {
      method: "PATCH",
      headers: { ...withAuth(token), "Content-Type": "application/json" },
      body: JSON.stringify({ senha_atual: "SenhaAtual123", nova_senha: "NovaSenha456" })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.match(savedHash, /^scrypt\$/);
    assert.equal(body.message, "Senha alterada com sucesso. Sua sessão atual continua ativa.");
  });
});
