import { Request, Response, NextFunction } from "express";
import { colors, colorizeMethod, colorizeStatus } from "../utils/colors";

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    const method = colorizeMethod(req.method);
    const status = colorizeStatus(res.statusCode);
    const url = `${colors.fg.white}${req.originalUrl}${colors.reset}`;
    const ms = `${colors.fg.gray}${duration}ms${colors.reset}`;
    const ip = `${colors.dim}${req.ip ?? "-"}${colors.reset}`;

    process.stdout.write(`${method} ${url} ${status} ${ms} ${ip}\n`);
  });

  next();
}
