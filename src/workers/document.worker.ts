import { Worker } from "bullmq";
import redisConnection from "../config/redis";
import { QUEUE_NAME } from "../config/queue";
import { jobService } from "../services/job.service";
import { simulateProcessing, triggerWebhook } from "../services/worker.service";
import { JobResult } from "../types/job.types";
import logger from "../utils/logger";

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    const { jobId } = job.data as { jobId: string };
    const record = jobService.findById(jobId);

    if (!record) {
      logger.warn("Job record not found", { jobId });
      return;
    }

    logger.info("Processing started", { jobId, attempt: job.attemptsMade + 1 });

    jobService.setStatus(jobId, "processing", {
      startedAt: new Date().toISOString(),
      attempts: job.attemptsMade + 1,
    });

    const result: JobResult = await simulateProcessing(record.fileName);

    jobService.setStatus(jobId, "completed", {
      completedAt: new Date().toISOString(),
      result,
    });

    logger.info("Processing completed", { jobId });

    if (record.webhookUrl) {
      await triggerWebhook(record.webhookUrl, {
        jobId,
        status: "completed",
        result,
      });
    }
  },
  {
    connection: redisConnection,
    concurrency: 5,
  },
);

worker.on("failed", (job, err) => {
  if (!job) return;

  const { jobId } = job.data as { jobId: string };
  const isFinal = job.attemptsMade >= (job.opts.attempts ?? 1);

  logger.error("Job failed", {
    jobId,
    attempt: job.attemptsMade,
    error: err.message,
  });

  if (isFinal) {
    jobService.setStatus(jobId, "failed", { error: err.message });

    const record = jobService.findById(jobId);
    if (record?.webhookUrl) {
      triggerWebhook(record.webhookUrl, {
        jobId,
        status: "failed",
        error: err.message,
      });
    }
  }
});

worker.on("ready", () => logger.info("Document worker ready"));

export default worker;
