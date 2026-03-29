import { AsyncLocalStorage } from "async_hooks";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { Request, Response, NextFunction } from "express";
import winston from "winston";
import winstonDaily from "winston-daily-rotate-file";
import { LOG_DIR } from "@config";

const logDir: string = join(__dirname, LOG_DIR);

if (!existsSync(logDir)) {
  mkdirSync(logDir, { recursive: true });
}

const requestContext = new AsyncLocalStorage<{ ip: string }>();

const requestContextFormat = winston.format((info) => {
  if (info.ip == null) {
    const store = requestContext.getStore();
    info.ip = store?.ip ?? "-";
  }
  return info;
});

const logFormat = winston.format.printf(({ timestamp, level, message, ip }) => {
  const ipStr = ip ?? "-";
  return `${timestamp} ${level} [${ipStr}]: ${message}`;
});

const logger = winston.createLogger({
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    requestContextFormat(),
    logFormat,
  ),
  transports: [
    new winstonDaily({
      level: "debug",
      datePattern: "YYYY-MM-DD",
      dirname: logDir + "/debug",
      filename: "%DATE%.log",
      maxFiles: 30,
      json: false,
      zippedArchive: true,
    }),
    new winstonDaily({
      level: "error",
      datePattern: "YYYY-MM-DD",
      dirname: logDir + "/error",
      filename: "%DATE%.log",
      maxFiles: 30,
      handleExceptions: true,
      json: false,
      zippedArchive: true,
    }),
  ],
});

logger.add(
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.splat(),
      winston.format.colorize(),
    ),
  }),
);

const stream = {
  write: (message: string) => {
    logger.info(message.substring(0, message.lastIndexOf("\n")));
  },
};

const requestContextMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const ip = (req.ip ?? req.socket?.remoteAddress ?? "-").toString();
  requestContext.run({ ip }, () => next());
};

export { logger, stream, requestContextMiddleware };
export default logger;
