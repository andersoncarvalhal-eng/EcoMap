
import { Router } from "express";
import {
  checkDatabaseConnection,
  isDatabaseConfigured
} from "../db/pool.js";

const router = Router();

router.get("/", async (_req, res) => {
  let database = "not_configured";

  if (isDatabaseConfigured) {
    try {
      database = await checkDatabaseConnection();
    } catch (error) {
      console.error(
        "Falha na verificação do PostgreSQL:",
        error.message
      );

      database = "unavailable";
    }
  }

  const status = database === "unavailable"
    ? "degraded"
    : "ok";

  res.status(200).json({
    status,
    service: "ecomap-api",
    timestamp: new Date().toISOString(),
    database
  });
});

export default router;
