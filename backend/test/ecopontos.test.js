import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createAccessToken } from "../src/auth/token.js";
import { createEcopontosRouter } from "../src/routes/ecopontos.routes.js";

const TEST_SECRET = "test-only-secret-with-at-least-32-characters";
const POINT_ID = "6121ccce-da96-4dc4-81c5-ccaea5c03440";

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

function ecopontosApp(db) {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createEcopontosRouter({ db, secret: TEST_SECRET }));
  return app;
}

async function tokenFor(role = "COMUM") {
  return createAccessToken({ id: "user-1", tipo: role }, TEST_SECRET);
}

function authenticatedDb(role, client = null) {
  return {
    async query(sql, values) {
      assert.match(sql, /FROM usuarios WHERE id = \$1/);
      assert.deepEqual(values, ["user-1"]);
      return {
        rows: [{
          id: "user-1",
          nome: "Usuário de Teste",
          email: "teste@exemplo.com",
          tipo: role,
          ativo: true
        }]
      };
    },
    async connect() {
      assert.ok(client, "Não era esperado iniciar uma transação.");
      return client;
    }
  };
}

const validPoint = {
  nome: "Ecoponto Teste",
  endereco: "Rua de Teste, Centro",
  latitude: -2.53073,
  longitude: -44.30261,
  horario_funcionamento: "Seg a Sáb - 07h às 19h",
  contato: null,
  materiais: ["entulho", "poda"]
};

test("GET /api/v1/ecopontos lista somente ecopontos ativos com coordenadas e materiais", async () => {
  const db = {
    async query(sql, values) {
      assert.match(sql, /WHERE e\.ativo = TRUE/);
      assert.deepEqual(values, [null, null]);
      return {
        rows: [{
          id: POINT_ID,
          nome: "Ecoponto Teste",
          endereco: "Rua de Teste, Centro",
          latitude: "-2.530730",
          longitude: "-44.302610",
          horario_funcionamento: "Seg a Sáb - 07h às 19h",
          contato: null,
          ativo: true,
          materiais: ["entulho", "poda"]
        }]
      };
    }
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.ecopontos.length, 1);
    assert.equal(body.ecopontos[0].latitude, -2.53073);
    assert.equal(body.ecopontos[0].longitude, -44.30261);
    assert.deepEqual(body.ecopontos[0].materiais, ["entulho", "poda"]);
  });
});

test("GET /api/v1/ecopontos filtra por material", async () => {
  const db = {
    async query(_sql, values) {
      assert.deepEqual(values, ["eletronicos", null]);
      return { rows: [] };
    }
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos?material=eletronicos");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.ecopontos, []);
  });
});

test("GET /api/v1/ecopontos aceita busca textual", async () => {
  const db = {
    async query(_sql, values) {
      assert.deepEqual(values, [null, "Centro"]);
      return { rows: [] };
    }
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos?busca=Centro");
    assert.equal(response.status, 200);
  });
});

test("GET /api/v1/materiais lista materiais ativos", async () => {
  const db = {
    async query(sql) {
      assert.match(sql, /FROM materiais WHERE ativo = TRUE/);
      return {
        rows: [{
          codigo: "entulho",
          nome: "Construção e Entulho",
          descricao: "Resíduos de pequenas obras.",
          icone: "construction"
        }]
      };
    }
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/materiais");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.materiais[0].codigo, "entulho");
  });
});

test("GET /api/v1/admin/ecopontos exige autenticação", async () => {
  let queried = false;
  const db = {
    async query() {
      queried = true;
      return { rows: [] };
    }
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/ecopontos");
    const body = await response.json();

    assert.equal(response.status, 401);
    assert.equal(body.error, "AUTHENTICATION_REQUIRED");
    assert.equal(queried, false);
  });
});

test("usuário COMUM não pode administrar ecopontos", async () => {
  const token = await tokenFor("COMUM");
  const db = authenticatedDb("COMUM");

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/ecopontos", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 403);
    assert.equal(body.error, "ADMIN_REQUIRED");
  });
});

test("POST /api/v1/ecopontos permite cadastro somente a ADMIN e associa materiais", async () => {
  const token = await tokenFor("ADMIN");
  const statements = [];
  const client = {
    async query(sql, values) {
      statements.push(sql);
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") {
        return { rows: [], rowCount: 0 };
      }
      if (/SELECT codigo FROM materiais/.test(sql)) {
        assert.deepEqual(values, [["entulho", "poda"]]);
        return { rows: [{ codigo: "entulho" }, { codigo: "poda" }], rowCount: 2 };
      }
      if (/INSERT INTO ecopontos/.test(sql)) {
        return {
          rows: [{
            id: POINT_ID,
            nome: validPoint.nome,
            endereco: validPoint.endereco,
            latitude: validPoint.latitude,
            longitude: validPoint.longitude,
            horario_funcionamento: validPoint.horario_funcionamento,
            contato: null,
            ativo: true
          }],
          rowCount: 1
        };
      }
      return { rows: [], rowCount: 1 };
    },
    release() {}
  };
  const db = authenticatedDb("ADMIN", client);

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token
      },
      body: JSON.stringify(validPoint)
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.ecoponto.id, POINT_ID);
    assert.deepEqual(body.ecoponto.materiais, ["entulho", "poda"]);
    assert.ok(statements.includes("BEGIN"));
    assert.ok(statements.some((sql) => /INSERT INTO ecoponto_materiais/.test(sql)));
    assert.ok(statements.includes("COMMIT"));
  });
});

test("POST /api/v1/ecopontos rejeita coordenadas inválidas antes de abrir transação", async () => {
  const token = await tokenFor("ADMIN");
  let connected = false;
  const db = authenticatedDb("ADMIN", {
    async query() { throw new Error("Não deveria iniciar transação."); },
    release() {}
  });
  db.connect = async () => {
    connected = true;
    throw new Error("Não deveria conectar.");
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token
      },
      body: JSON.stringify({ ...validPoint, latitude: 120 })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error, "VALIDATION_ERROR");
    assert.equal(connected, false);
  });
});

test("POST /api/v1/ecopontos desfaz transação quando material não existe", async () => {
  const token = await tokenFor("ADMIN");
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (/SELECT codigo FROM materiais/.test(sql)) {
        return { rows: [{ codigo: "entulho" }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    release() {}
  };
  const db = authenticatedDb("ADMIN", client);

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token
      },
      body: JSON.stringify({ ...validPoint, materiais: ["entulho", "nao_existe"] })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error, "INVALID_MATERIALS");
    assert.ok(statements.includes("ROLLBACK"));
    assert.equal(statements.some((sql) => /INSERT INTO ecopontos/.test(sql)), false);
  });
});

test("DELETE /api/v1/ecopontos/:id inativa sem excluir fisicamente", async () => {
  const token = await tokenFor("ADMIN");
  const statements = [];
  const db = authenticatedDb("ADMIN");
  const authenticateQuery = db.query.bind(db);

  // O middleware consulta o usuário primeiro; a rota DELETE executa o UPDATE
  // diretamente no pool. O mock precisa responder aos dois comandos distintos.
  db.query = async (sql, values) => {
    if (sql.includes("FROM usuarios WHERE id = $1")) {
      return authenticateQuery(sql, values);
    }

    statements.push(sql);
    if (/UPDATE ecopontos SET ativo = FALSE/.test(sql)) {
      assert.deepEqual(values, [POINT_ID, "user-1"]);
      return { rows: [{ id: POINT_ID }], rowCount: 1 };
    }

    throw new Error("Consulta inesperada no teste de inativação: " + sql);
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/" + POINT_ID, {
      method: "DELETE",
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.ativo, false);
    assert.ok(statements.some((sql) => /UPDATE ecopontos SET ativo = FALSE/.test(sql)));
  });
});

test("ID de ecoponto inválido retorna 400", async () => {
  const db = { async query() { throw new Error("Não deveria consultar o banco."); } };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/ecopontos/id-invalido");
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error, "INVALID_ECOPONTO_ID");
  });
});


test("PATCH /api/v1/admin/ecopontos/:id/reativar publica novamente um ecoponto inativo", async () => {
  const token = await tokenFor("ADMIN");
  const db = authenticatedDb("ADMIN");
  const originalQuery = db.query.bind(db);
  let reactivationValues = null;

  db.query = async (sql, values) => {
    if (sql.includes("FROM usuarios WHERE id = $1")) {
      return originalQuery(sql, values);
    }
    assert.match(sql, /UPDATE ecopontos SET ativo = TRUE/);
    reactivationValues = values;
    return { rows: [{ id: POINT_ID }], rowCount: 1 };
  };

  await withServer(ecopontosApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/ecopontos/" + POINT_ID + "/reativar", {
      method: "PATCH",
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.ativo, true);
    assert.deepEqual(reactivationValues, [POINT_ID, "user-1"]);
  });
});
