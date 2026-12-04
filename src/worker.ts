import { logger } from "./config/logger";
import { getRedis } from "./infrastructure/cache/redis";

async function startWorker() {
  const redis = getRedis();
  await redis.connect();
  logger.info("BullMQ worker process initialized and connected to Redis");

  const shutdown = async () => {
    logger.info("Shutting down worker gracefully...");
    await redis.quit();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorker().catch((err) => {
  logger.error({ err }, "Worker failed to start");
  process.exit(1);
});
