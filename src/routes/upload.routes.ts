import { Router } from "express";
import multer from "multer";
import { Routes } from "@interfaces/routes.interface";
import { UploadController } from "@/controllers/upload.controller";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

class UploadRoute implements Routes {
  public path = "/api/upload";
  public router = Router();
  public uploadController = new UploadController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.post(`${this.path}`, upload.single("file"), (req, res) =>
      this.uploadController.upload(req, res),
    );
    this.router.get(`${this.path}`, (req, res) =>
      this.uploadController.listAll(req, res),
    );
    this.router.get(`${this.path}/status/:id`, (req, res) =>
      this.uploadController.getStatus(req, res),
    );
  }
}

export default UploadRoute;
