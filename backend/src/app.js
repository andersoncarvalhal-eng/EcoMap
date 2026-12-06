import express from "express";
import cors from "cors";
import helmet from "helmet";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import accountRoutes from "./routes/account.routes.js";
import reviewsRoutes from "./routes/reviews.routes.js";
import ecopontosRoutes from "./routes/ecopontos.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import noticiasRoutes from "./routes/noticias.routes.js";

const app = express();

const allowedOrigins = (process.env.FRONTEND_ORIGINS ||
  "http://localhost:5500,http://127.0.0.1:5500")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
// Render runs the service behind one trusted reverse proxy.
app.set("trust proxy", 1);
app.use(helmet());

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error("Origem não autorizada pelo CORS.");
    error.code = "CORS_ORIGIN_DENIED";
    return callback(error);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "100kb" }));

app.get("/api/v1", (_req, res) => {
  res.status(200).json({
    name: "EcoMap São Luís API",
    version: "v1",
    status: "initialized"
  });
});

app.use("/api/v1/health", healthRoutes);
app.use("/api/v1", authRoutes);
app.use("/api/v1", profileRoutes);
app.use("/api/v1", accountRoutes);
app.use("/api/v1", reviewsRoutes);
app.use("/api/v1", ecopontosRoutes);
app.use("/api/v1", adminRoutes);
app.use("/api/v1", noticiasRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: "ROUTE_NOT_FOUND",
    message: "A rota solicitada não existe."
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.code === "CORS_ORIGIN_DENIED") {
    return res.status(403).json({
      error: "CORS_ORIGIN_DENIED",
      message: "Esta origem não está autorizada a acessar a API."
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "INVALID_JSON",
      message: "O corpo da requisição contém JSON inválido."
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      error: "PAYLOAD_TOO_LARGE",
      message: "O conteúdo enviado excede o limite permitido."
    });
  }

  console.error("Erro não tratado na API:", error.message);
  return res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message: "Ocorreu um erro interno. Tente novamente."
  });
});

export default app;
