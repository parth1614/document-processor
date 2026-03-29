import { Request, Response } from "express";
import { documentQueue } from "../config/queue";
import { jobService } from "../services/job.service";
import logger from "../utils/logger";

class UploadController {
  async upload(req: Request, res: Response): Promise<void> {
    try {
      const file = req.file;
      const { fileUrl, webhookUrl } = req.body as {
        fileUrl?: string;
        webhookUrl?: string;
      };

      if (!file && !fileUrl) {
        res
          .status(400)
          .json({ error: "Provide either a file upload or a fileUrl" });
        return;
      }

      const fileName =
        file?.originalname ?? fileUrl!.split("/").pop() ?? "unknown";
      const job = jobService.create(fileName, { fileUrl, webhookUrl });

      await documentQueue.add("process", { jobId: job.id }, { jobId: job.id });

      logger.info("Upload received, job scheduled", {
        jobId: job.id,
        fileName,
      });

      res
        .status(202)
        .json({ jobId: job.id, status: job.status, createdAt: job.createdAt });
    } catch (err) {
      logger.error("Failed to schedule job", { err });
      res.status(500).json({ error: "Failed to process upload" });
    }
  }

  getStatus(req: Request, res: Response): void {
    const { id } = req.params;
    const job = jobService.findById(id);

    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    res.json(job);
  }

  listAll(_req: Request, res: Response): void {
    const jobs = jobService.findAll();
    res.json({ total: jobs.length, jobs });
  }
}

export { UploadController };
export const uploadController = new UploadController();
