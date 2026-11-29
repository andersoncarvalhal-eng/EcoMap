import "dotenv/config";
import app from "./app.js";

const port = Number(process.env.PORT || 10000);

const server = app.listen(port, "0.0.0.0", () => {
  console.log(`EcoMap API disponível na porta ${port}.`);
});

const shutdown = (signal) => {
  console.log(`Sinal ${signal} recebido. Encerrando a API...`);
  server.close(() => process.exit(0));
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
