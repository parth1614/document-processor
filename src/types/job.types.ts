export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface JobRecord {
  id: string;
  status: JobStatus;
  fileName: string;
  fileUrl?: string;
  attempts: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  result?: JobResult;
  error?: string;
  webhookUrl?: string;
}

export interface CreateJobPayload {
  fileUrl?: string;
  webhookUrl?: string;
}

export interface JobResult {
  wordCount: number;
  pageCount: number;
  summary: string;
  processedAt: string;
  [key: string]: unknown;
}
