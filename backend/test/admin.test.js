import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { createAccessToken } from "../src/auth/token.js";
import { createAdminRouter } from "../src/routes/admin.routes.js";

const TEST_SECRET = "test-only-secret-with-at-least-32-characters";
const ADMIN_ID = "123e4567-e89b-42d3-a456-426614174000";
const OTHER_ADMIN_ID = "123e4567-e89b-42d3-a456-426614174001";
const USER_ID = "123e4567-e89b-42d3-a456-426614174002";
const COMMENT_ID = "123e4567-e89b-42d3-a456-426614174003";
const REVIEW_ID = "123e4567-e89b-42d3-a456-426614174004";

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

function adminApp(db) {
  const app = express();
  app.use(express.json());
  app.use("/api/v1", createAdminRouter({ db, secret: TEST_SECRET }));
  return app;
}

async function makeToken(role = "ADMIN", id = ADMIN_ID) {
  return createAccessToken({ id, tipo: role }, TEST_SECRET);
}

function authRow(role = "ADMIN") {
  return {
    id: ADMIN_ID,
    nome: "Administradora",
    email: "admin@ecomap.test",
    tipo: role,
    ativo: true
  };
}

function isAuthQuery(sql) {
  return sql.includes("SELECT id, nome, email, tipo, ativo FROM usuarios");
}

test("rotas administrativas exigem autenticação", async () => {
  let queried = false;
  const db = { async query() { queried = true; return { rows: [] }; } };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/dashboard");
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.error, "AUTHENTICATION_REQUIRED");
    assert.equal(queried, false);
  });
});

test("usuário comum não acessa o painel administrativo", async () => {
  const token = await makeToken("COMUM");
  const db = {
    async query(sql) {
      assert.ok(isAuthQuery(sql));
      return { rows: [authRow("COMUM")], rowCount: 1 };
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/dashboard", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.error, "ADMIN_REQUIRED");
  });
});

test("GET /admin/dashboard retorna indicadores e atividades recentes", async () => {
  const token = await makeToken();
  const db = {
    async query(sql) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      if (sql.includes("AS usuarios_total")) {
        return {
          rows: [{
            usuarios_total: 12,
            usuarios_ativos: 10,
            ecopontos_total: 23,
            ecopontos_ativos: 22,
            ecopontos_inativos: 1,
            avaliacoes_total: 8,
            avaliacoes_pendentes: 2,
            comentarios_pendentes: 3,
            comentarios_aprovados: 4,
            media_avaliacoes: "4.50"
          }],
          rowCount: 1
        };
      }
      if (sql.includes("AS atividades")) {
        return {
          rows: [{
            tipo: "USUARIO",
            titulo: "Nova pessoa",
            descricao: "Novo usuário cadastrado",
            data_evento: "2026-11-29T12:00:00.000Z",
            responsavel: "Nova pessoa"
          }],
          rowCount: 1
        };
      }
      throw new Error("Consulta inesperada: " + sql);
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/dashboard", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.resumo.usuarios_total, 12);
    assert.equal(body.resumo.comentarios_pendentes, 3);
    assert.equal(body.atividades[0].tipo, "USUARIO");
  });
});

test("GET /admin/usuarios lista contas sem expor hash de senha", async () => {
  const token = await makeToken();
  const db = {
    async query(sql) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      if (sql.includes("COUNT(DISTINCT f.ecoponto_id)")) {
        return {
          rows: [{
            id: USER_ID,
            nome: "Usuário comum",
            email: "pessoa@ecomap.test",
            telefone: null,
            tipo: "COMUM",
            ativo: true,
            data_cadastro: "2026-11-20T10:00:00.000Z",
            favoritos: 2,
            avaliacoes: 1,
            comentarios: 1
          }],
          rowCount: 1
        };
      }
      if (sql.includes("SELECT COUNT(*)::integer AS total")) {
        return { rows: [{ total: 1 }], rowCount: 1 };
      }
      throw new Error("Consulta inesperada: " + sql);
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/usuarios?pagina=1&limite=20", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.usuarios.length, 1);
    assert.equal(body.usuarios[0].favoritos, 2);
    assert.equal(body.usuarios[0].senha_hash, undefined);
    assert.equal(body.paginacao.total, 1);
  });
});

test("PATCH /admin/usuarios impede alterar a própria conta", async () => {
  const token = await makeToken();
  let connected = false;
  const db = {
    async query(sql) {
      assert.ok(isAuthQuery(sql));
      return { rows: [authRow()], rowCount: 1 };
    },
    async connect() {
      connected = true;
      throw new Error("Não deveria abrir transação.");
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/usuarios/" + ADMIN_ID, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ tipo: "COMUM" })
    });
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.error, "SELF_ADMIN_CHANGE_FORBIDDEN");
    assert.equal(connected, false);
  });
});

test("PATCH /admin/usuarios impede remover o último administrador ativo", async () => {
  const token = await makeToken();
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql === "BEGIN" || sql === "ROLLBACK" || sql === "COMMIT") return { rows: [], rowCount: 0 };
      if (sql.includes("tipo = 'ADMIN'")) return { rows: [{ id: ADMIN_ID }], rowCount: 1 };
      if (sql.includes("FROM usuarios WHERE id = $1 FOR UPDATE")) {
        return {
          rows: [{ id: OTHER_ADMIN_ID, nome: "Outro admin", email: "outro@ecomap.test", tipo: "ADMIN", ativo: true }],
          rowCount: 1
        };
      }
      throw new Error("A atualização não deveria acontecer: " + sql);
    },
    release() {}
  };
  const db = {
    async query(sql) {
      assert.ok(isAuthQuery(sql));
      return { rows: [authRow()], rowCount: 1 };
    },
    async connect() { return client; }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/usuarios/" + OTHER_ADMIN_ID, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ativo: false })
    });
    const body = await response.json();
    assert.equal(response.status, 409);
    assert.equal(body.error, "LAST_ADMIN_REQUIRED");
    assert.ok(statements.includes("ROLLBACK"));
  });
});

test("GET /admin/comentarios não lista registros inativos", async () => {
  const token = await makeToken();
  const db = {
    async query(sql) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      assert.match(sql, /WHERE c\.ativo = TRUE/);
      return { rows: [], rowCount: 0 };
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/comentarios?status=TODOS", {
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.comentarios, []);
  });
});

test("DELETE /admin/comentarios exclui todos os comentários ativos e preserva o histórico", async () => {
  const token = await makeToken();
  let deleteValues;
  const db = {
    async query(sql, values) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      assert.match(sql, /UPDATE comentarios SET ativo = FALSE/);
      assert.match(sql, /WHERE ativo = TRUE RETURNING id/);
      deleteValues = values;
      return {
        rows: [{ id: COMMENT_ID }, { id: REVIEW_ID }],
        rowCount: 2
      };
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/comentarios", {
      method: "DELETE",
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.total_excluidos, 2);
    assert.match(body.message, /todos os comentários ativos/i);
    assert.deepEqual(deleteValues, [ADMIN_ID]);
  });
});

test("PATCH /admin/comentarios aprova e registra quem moderou", async () => {
  const token = await makeToken();
  let updateValues;
  const db = {
    async query(sql, values) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      assert.match(sql, /UPDATE comentarios SET status = \$1/);
      updateValues = values;
      return {
        rows: [{ id: COMMENT_ID, status: "APROVADO", ativo: true, moderado_em: "2026-11-29T12:00:00.000Z" }],
        rowCount: 1
      };
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/comentarios/" + COMMENT_ID, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status: "APROVADO" })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.comentario.status, "APROVADO");
    assert.deepEqual(updateValues, ["APROVADO", ADMIN_ID, COMMENT_ID]);
  });
});

test("DELETE /admin/comentarios exclui da exibição pública e preserva o histórico", async () => {
  const token = await makeToken();
  let deleteValues;
  const db = {
    async query(sql, values) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      assert.match(sql, /UPDATE comentarios SET ativo = FALSE/);
      assert.match(sql, /WHERE id = \$2 AND ativo = TRUE/);
      deleteValues = values;
      return { rows: [{ id: COMMENT_ID }], rowCount: 1 };
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/comentarios/" + COMMENT_ID, {
      method: "DELETE",
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.id, COMMENT_ID);
    assert.match(body.message, /excluído da exibição pública/i);
    assert.deepEqual(deleteValues, [ADMIN_ID, COMMENT_ID]);
  });
});

test("DELETE /admin/comentarios bloqueia usuário comum", async () => {
  const token = await makeToken("COMUM");
  const db = {
    async query(sql) {
      if (isAuthQuery(sql)) return { rows: [authRow("COMUM")], rowCount: 1 };
      throw new Error("Usuário comum não pode excluir comentários.");
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/comentarios/" + COMMENT_ID, {
      method: "DELETE",
      headers: { Authorization: "Bearer " + token }
    });
    const body = await response.json();

    assert.equal(response.status, 403);
    assert.equal(body.error, "ADMIN_REQUIRED");
  });
});

test("PATCH /admin/avaliacoes rejeita uma avaliação e registra a moderação", async () => {
  const token = await makeToken();
  let updateValues;
  const db = {
    async query(sql, values) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      assert.match(sql, /UPDATE avaliacoes_ecoponto SET status = \$1/);
      updateValues = values;
      return {
        rows: [{ id: REVIEW_ID, status: "REJEITADO", moderado_em: "2026-11-29T12:00:00.000Z" }],
        rowCount: 1
      };
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/avaliacoes/" + REVIEW_ID, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status: "REJEITADO" })
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.avaliacao.status, "REJEITADO");
    assert.deepEqual(updateValues, ["REJEITADO", ADMIN_ID, REVIEW_ID]);
  });
});

test("PATCH /admin/comentarios rejeita status inválido", async () => {
  const token = await makeToken();
  const db = {
    async query(sql) {
      if (isAuthQuery(sql)) return { rows: [authRow()], rowCount: 1 };
      throw new Error("Não deveria atualizar comentário.");
    }
  };

  await withServer(adminApp(db), async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/v1/admin/comentarios/" + COMMENT_ID, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status: "PUBLICADO" })
    });
    assert.equal(response.status, 400);
  });
});
