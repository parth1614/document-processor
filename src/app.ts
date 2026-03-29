import express, { Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { Routes } from "@interfaces/routes.interface";
import { logger, requestContextMiddleware } from "./utils/logger";

class App {
  public app: express.Application;

  constructor(routes: Routes[]) {
    this.app = express();
    this.initializeMiddlewares();
    this.initializeRoutes(routes);
    this.initializeErrorHandling();
  }

  private initializeMiddlewares() {
    this.app.use(express.json());
    this.app.use(requestContextMiddleware);

    const limiter = rateLimit({
      windowMs: 60 * 1000,
      max: 30,
      message: { error: "Too many requests, slow down." },
    });

    this.app.use("/api", limiter);
    this.app.get("/health", (_req, res) => res.json({ status: "ok" }));
  }

  private initializeRoutes(routes: Routes[]) {
    routes.forEach((route) => {
      this.app.use("/", route.router);
    });
  }

  private initializeErrorHandling() {
    this.app.use(
      (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
        logger.error("Unhandled error", { message: err.message });
        res.status(500).json({ error: "Internal server error" });
      },
    );
  }
}

export default App;
