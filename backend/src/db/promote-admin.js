import "dotenv/config";
import { pool } from "./pool.js";

const email = typeof process.argv[2] === "string"
  ? process.argv[2].trim().toLowerCase()
  : "";

const EMAIL_PATTERN = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

async function promoteAdministrator() {
  if (!pool) {
    throw new Error("DATABASE_URL não está configurada.");
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new Error(
      "Informe o e-mail de uma conta já cadastrada. Exemplo: npm run db:promote-admin -- admin@exemplo.com"
    );
  }

  const result = await pool.query(
    "UPDATE usuarios SET tipo = 'ADMIN' "
      + "WHERE LOWER(email) = $1 AND ativo = TRUE "
      + "RETURNING id, nome, email, tipo",
    [email]
  );

  if (result.rowCount === 0) {
    throw new Error(
      "Nenhuma conta ativa foi encontrada com esse e-mail. Cadastre a conta pelo site antes de promovê-la."
    );
  }

  const user = result.rows[0];
  console.log("Perfil administrativo habilitado com sucesso.");
  console.log("Nome: " + user.nome);
  console.log("E-mail: " + user.email);
  console.log("Perfil: " + user.tipo);
}

promoteAdministrator()
  .catch((error) => {
    console.error("Falha ao promover administrador:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (pool) await pool.end();
  });
