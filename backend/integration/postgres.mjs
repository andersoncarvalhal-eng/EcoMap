/** Execute explicitamente: node --env-file=.env.test --test integration/postgres.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { once } from "node:events";
import pg from "pg";
import { SignJWT } from "jose";

test("API Express e PostgreSQL locais", async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  assert.match(url.pathname, /_test$/);
  const schema = "suite_" + randomUUID().replaceAll("-", "");
  const connection = new pg.Client({ connectionString: url.href });
  await connection.connect();
  await connection.query("CREATE SCHEMA " + schema);
  t.after(async () => {
    await connection.query("DROP SCHEMA " + schema + " CASCADE");
    await connection.end();
  });
  url.searchParams.set("options", "-c search_path=" + schema);
  process.env.DATABASE_URL = url.href;
  process.env.JWT_SECRET = randomBytes(48).toString("base64url");
  await connection.query("SET search_path TO " + schema);
  const migrations = new URL("../src/db/migrations/", import.meta.url);
  for (const name of (await readdir(migrations))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    await connection.query(await readFile(new URL(name, migrations), "utf8"));
  }

  const { default: app } = await import("../src/app.js");
  const { pool } = await import("../src/db/pool.js");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    if (!pool.ended) await pool.end();
  });
  const base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  async function request(method, path, status, token, body) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(base + path, {
      method,
      headers,
      body: JSON.stringify(body),
    });
    const json = response.status === 204 ? {} : await response.json();
    assert.equal(
      response.status,
      status,
      method + " " + path + ": " + (json.error || response.status),
    );
    return json;
  }

  const senha = randomBytes(20).toString("hex");
  const email = "leitor@example.invalid";
  const login = async (email, password) =>
    (await request("POST", "/login", 200, null, { email, senha: password }))
      .token;
  let user, admin, uid, point, review;
  await t.test("RF08/23 registro, conflito, login e identidade", async () => {
    await request("POST", "/registro", 400, null, {});
    await request("POST", "/registro", 400, null, {
      nome: "Leitor",
      email,
      senha: "curta",
    });
    const data = { nome: "Leitor", email, senha };
    uid = (await request("POST", "/registro", 201, null, data)).user.id;
    await request("POST", "/registro", 409, null, data);
    await request("POST", "/login", 401, null, { email, senha: "incorreta" });
    await request("GET", "/me", 401);
    user = await login(email, senha);
    assert.equal((await request("GET", "/me", 200, user)).user.id, uid);
    const staff = await request("POST", "/registro", 201, null, {
      ...data,
      email: "editor@example.invalid",
    });
    await connection.query("UPDATE usuarios SET tipo='ADMIN' WHERE id=$1", [
      staff.user.id,
    ]);
    admin = await login("editor@example.invalid", senha);
  });
  const body = {
    nome: "Ponto de Ensaio",
    endereco: "Rua de Ensaio",
    latitude: -2.5,
    longitude: -44.2,
    horario_funcionamento: "08h–18h",
    materiais: ["poda"],
  };
  await t.test(
    "RF01/02/04/09/10 cadastro, edição, busca e filtro",
    async () => {
      await request("POST", "/ecopontos", 403, user, body);
      await request("POST", "/ecopontos", 400, admin, {});
      await request("POST", "/ecopontos", 400, admin, {
        ...body,
        latitude: 91,
      });
      point = (await request("POST", "/ecopontos", 201, admin, body)).ecoponto
        .id;
      assert.equal(
        (await request("GET", "/ecopontos/" + point, 200)).ecoponto.nome,
        body.nome,
      );
      await request("PUT", "/ecopontos/" + point, 200, admin, {
        ...body,
        nome: "Ponto Revisado",
      });
      for (const busca of ["Revisado", "Rua de Ensaio"]) {
        const rows = (
          await request(
            "GET",
            "/admin/ecopontos?busca=" + encodeURIComponent(busca),
            200,
            admin,
          )
        ).ecopontos;
        assert.deepEqual(
          rows.map((row) => row.id),
          [point],
        );
      }
      const rows = (await request("GET", "/ecopontos?material=poda", 200))
        .ecopontos;
      assert.ok(rows.some((row) => row.id === point));
      assert.ok(rows.every((row) => row.materiais.includes("poda")));
      assert.deepEqual(
        (await request("GET", "/ecopontos?busca=inexistente", 200)).ecopontos,
        [],
      );
    },
  );
  await t.test("RF14/15/16 favoritos, perfil e troca de senha", async () => {
    assert.deepEqual(
      (await request("GET", "/me/favoritos", 200, user)).favoritos,
      [],
    );
    await request("POST", "/me/favoritos/" + point, 201, user);
    assert.equal(
      (await request("GET", "/me/favoritos", 200, user)).favoritos[0].id,
      point,
    );
    await request("DELETE", "/me/favoritos/" + point, 200, user);
    assert.deepEqual(
      (await request("GET", "/me/favoritos", 200, user)).favoritos,
      [],
    );
    await request("PATCH", "/me/perfil", 400, user, { nome: "" });
    await request("PATCH", "/me/perfil", 200, user, {
      nome: "Leitor atualizado",
    });
    assert.equal(
      (await request("GET", "/me/perfil", 200, user)).user.nome,
      "Leitor atualizado",
    );
    const nova = randomBytes(24).toString("hex");
    await request("PATCH", "/me/senha", 401, user, {
      senha_atual: "errada123",
      nova_senha: nova,
    });
    await request("PATCH", "/me/senha", 200, user, {
      senha_atual: senha,
      nova_senha: nova,
    });
    await request("POST", "/login", 401, null, { email, senha });
    user = await login(email, nova);
  });
  await t.test(
    "RF13/17/20/21 avaliação, histórico e moderação independente",
    async () => {
      const path = "/ecopontos/" + point + "/avaliacoes";
      await request("POST", path, 401, null, { nota: 5 });
      await request("POST", path, 400, user, { nota: 6 });
      const comentario = "Material recebido pela equipe de teste.";
      review = (await request("POST", path, 201, user, { nota: 4, comentario }))
        .avaliacao.id;
      assert.deepEqual((await request("GET", path, 200)).avaliacoes, []);
      assert.equal(
        (await request("GET", "/me/avaliacoes", 200, user)).avaliacoes[0]
          .status_avaliacao,
        "PENDENTE",
      );
      await request("PATCH", "/admin/avaliacoes/" + review, 200, admin, {
        status: "APROVADO",
      });
      const pending = (await request("GET", "/admin/comentarios", 200, admin))
        .comentarios[0];
      assert.equal((await request("GET", path, 200)).avaliacoes[0].texto, "");
      await request("PATCH", "/admin/comentarios/" + pending.id, 200, admin, {
        status: "APROVADO",
      });
      assert.equal(
        (await request("GET", path, 200)).avaliacoes[0].texto,
        comentario,
      );
      await request("DELETE", "/admin/comentarios/" + pending.id, 200, admin);
      const deleted = await connection.query(
        "SELECT ativo, conteudo FROM comentarios WHERE id=$1", [pending.id]
      );
      assert.deepEqual(deleted.rows, [{ ativo: false, conteudo: comentario }]);
      const queue = await request("GET", "/admin/comentarios?status=TODOS", 200, admin);
      assert.ok(!queue.comentarios.some((item) => item.id === pending.id));
      const publicRatings = await request("GET", path, 200);
      const rating = publicRatings.avaliacoes.find((item) => item.id === review);
      assert.equal(rating?.nota, 4);
      assert.equal(rating.texto, "");
    },
  );
  await t.test(
    "RF18/19 dashboard, filtro de usuários, inativação e reativação",
    async () => {
      await request("GET", "/admin/dashboard", 403, user);
      assert.equal(
        (await request("GET", "/admin/dashboard", 200, admin)).resumo
          .usuarios_total,
        2,
      );
      const rows = (
        await request(
          "GET",
          "/admin/usuarios?tipo=COMUM&busca=leitor",
          200,
          admin,
        )
      ).usuarios;
      assert.deepEqual(
        rows.map((item) => item.id),
        [uid],
      );
      await request("PATCH", "/admin/usuarios/" + uid, 200, admin, {
        ativo: false,
      });
      await request("GET", "/me", 401, user);
      await request("PATCH", "/admin/usuarios/" + uid, 200, admin, {
        ativo: true,
      });
    },
  );
  await t.test(
    "RF03 inativar oculta sem apagar e reativar restaura",
    async () => {
      await request("DELETE", "/ecopontos/" + point, 200, admin);
      await request("GET", "/ecopontos/" + point, 404);
      await request(
        "PATCH",
        "/admin/ecopontos/" + point + "/reativar",
        200,
        admin,
      );
      assert.equal(
        (await request("GET", "/ecopontos/" + point, 200)).ecoponto.id,
        point,
      );
    },
  );
  await t.test(
    "RF05/06/07 edição, publicação e remoção; validação e permissões",
    async () => {
      const path = "/admin/noticias";
      const data = {
        titulo: "Coleta piloto",
        resumo: "Teste de publicação",
        imagem_url: "https://example.invalid/coleta.png",
      };
      assert.deepEqual((await request("GET", "/noticias", 200)).noticias, []);
      await request("GET", path, 401);
      await request("POST", path, 403, user, data);
      for (const invalid of [
        {},
        { ...data, resumo: " " },
        { ...data, titulo: "x".repeat(201) },
        { ...data, imagem_url: "file:///local" },
      ]) {
        await request("POST", path, 400, admin, invalid);
      }
      const { noticia } = await request("POST", path, 201, admin, data);
      assert.ok(Number.isFinite(Date.parse(noticia.criado_em)));
      assert.equal(
        (await request("GET", "/noticias", 200)).noticias[0].id,
        noticia.id,
      );
      const item = path + "/" + noticia.id;
      await request("PUT", item, 200, admin, {
        ...data,
        titulo: "Coleta revisada",
      });
      assert.equal(
        (await request("GET", "/noticias", 200)).noticias[0].titulo,
        "Coleta revisada",
      );
      await request("DELETE", item, 403, user);
      await request("DELETE", item, 200, admin);
      await request("DELETE", item, 404, admin);
      assert.deepEqual((await request("GET", "/noticias", 200)).noticias, []);
      assert.equal(
        (
          await connection.query("SELECT ativo FROM publicacoes WHERE id=$1", [
            noticia.id,
          ])
        ).rows[0].ativo,
        false,
      );
    },
  );
  await t.test(
    "RF23 sessão expirada não acessa perfil nem administração",
    async () => {
      const expired = await new SignJWT({ role: "COMUM" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(uid)
        .setAudience("ecomap-client")
        .setIssuer("ecomap-api")
        .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
        .sign(new TextEncoder().encode(process.env.JWT_SECRET));
      assert.equal(
        (await request("GET", "/me", 401, expired)).error,
        "INVALID_OR_EXPIRED_TOKEN",
      );
      const personalRoutes = [
        ["GET", "/me"], ["GET", "/me/resumo"], ["GET", "/me/perfil"],
        ["PATCH", "/me/perfil"], ["PATCH", "/me/senha"], ["GET", "/me/favoritos"],
        ["POST", "/me/favoritos/" + point], ["DELETE", "/me/favoritos/" + point],
        ["GET", "/me/avaliacoes"], ["POST", "/ecopontos/" + point + "/avaliacoes"],
      ];
      const adminRoutes = [
        ["GET", "/admin/dashboard"], ["GET", "/admin/usuarios"], ["PATCH", "/admin/usuarios/" + uid],
        ["GET", "/admin/ecopontos"], ["POST", "/ecopontos"], ["PUT", "/ecopontos/" + point],
        ["DELETE", "/ecopontos/" + point], ["PATCH", "/admin/ecopontos/" + point + "/reativar"],
        ["GET", "/admin/avaliacoes"], ["PATCH", "/admin/avaliacoes/" + review],
        ["GET", "/admin/comentarios"], ["PATCH", "/admin/comentarios/" + review],
        ["DELETE", "/admin/comentarios/" + review], ["DELETE", "/admin/comentarios"],
        ["GET", "/admin/noticias"], ["POST", "/admin/noticias"],
        ["PUT", "/admin/noticias/" + point], ["DELETE", "/admin/noticias/" + point],
      ];
      for (const [method, path] of [...personalRoutes, ...adminRoutes]) {
        await request(method, path, 401);
        await request(method, path, 401, expired);
      }
      for (const [method, path] of adminRoutes) {
        await request(method, path, 403, user);
      }
    },
  );
  await t.test(
    "Pool indisponível: serviço degradado sem sucesso falso ou detalhe de SQL",
    async () => {
      await pool.end(); // Encerra apenas o pool deste processo de teste; o servidor PostgreSQL continua disponível.
      assert.equal(
        (await request("GET", "/health", 200)).database,
        "unavailable",
      );
      for (const path of [
        "/ecopontos",
        "/materiais",
        "/noticias",
        "/me/perfil",
        "/admin/dashboard",
      ]) {
        const error = await request("GET", path, 503, user);
        assert.ok(error.message);
        assert.doesNotMatch(error.message, /pool|SELECT |stack|pg_/i);
      }
    },
  );
});
