
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import app from "../src/app.js";

async function withServer(run) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test("GET /api/v1/health responde com status ok", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "ecomap-api");
    assert.equal(body.database, "not_configured");
  });
});

test("GET /api/v1 retorna informações da API", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.name, "EcoMap São Luís API");
    assert.equal(body.version, "v1");
  });
});

test("rota inexistente responde 404 em JSON", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/rota-inexistente`);
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.error, "ROUTE_NOT_FOUND");
  });
});

test("JSON inválido responde 400", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/teste`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{"
    });

    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error, "INVALID_JSON");
  });
});

test("Payload acima de 100 KB responde 413", async () => {
  await withServer(async (baseUrl) => {
    const largeBody = JSON.stringify({
      data: "a".repeat(101 * 1024)
    });

    const response = await fetch(`${baseUrl}/api/v1/teste`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: largeBody
    });

    const body = await response.json();

    assert.equal(response.status, 413);
    assert.equal(body.error, "PAYLOAD_TOO_LARGE");
  });
});

test("Origem não autorizada responde 403", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/health`, {
      headers: {
        Origin: "https://origem-nao-autorizada.example"
      }
    });

    const body = await response.json();

    assert.equal(response.status, 403);
    assert.equal(body.error, "CORS_ORIGIN_DENIED");
  });
});
