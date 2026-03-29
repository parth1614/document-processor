import IORedis from "ioredis";
import logger from "../utils/logger";

const redisConnection = new IORedis({
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
  maxRetriesPerRequest: null,
});

redisConnection.on("connect", () => logger.info("Redis connected"));
redisConnection.on("error", (err) =>
  logger.error("Redis error", { err: err.message }),
);

export default redisConnection;
