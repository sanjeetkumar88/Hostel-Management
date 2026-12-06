import { logger } from "./config/logger";
import { getPool } from "./infrastructure/database/connection";

async function startWorker() {
  const pool = getPool();
  await pool.query("SELECT 1");
  logger.info("Background worker initialized and connected to PostgreSQL");

  const shutdown = async () => {
    logger.info("Shutting down worker gracefully...");
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorker().catch((err) => {
  logger.error({ err }, "Worker failed to start");
  process.exit(1);
});
