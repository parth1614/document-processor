import { Queue } from "bullmq";
import redisConnection from "./redis";

export const QUEUE_NAME = "document-processing";

export const documentQueue = new Queue(QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: false,
    removeOnFail: false,
  },
});
