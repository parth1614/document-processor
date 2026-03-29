import { v4 as uuidv4 } from "uuid";
import { JobRecord, CreateJobPayload, JobStatus } from "../types/job.types";

class JobService {
  private store = new Map<string, JobRecord>();

  create(fileName: string, payload: CreateJobPayload): JobRecord {
    const id = uuidv4();
    const job: JobRecord = {
      id,
      status: "queued",
      fileName,
      fileUrl: payload.fileUrl,
      webhookUrl: payload.webhookUrl,
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    this.store.set(id, job);
    return job;
  }

  findById(id: string): JobRecord | undefined {
    return this.store.get(id);
  }

  findAll(): JobRecord[] {
    return Array.from(this.store.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  update(id: string, updates: Partial<JobRecord>): JobRecord | null {
    const job = this.store.get(id);
    if (!job) return null;
    const updated = { ...job, ...updates };
    this.store.set(id, updated);
    return updated;
  }

  setStatus(
    id: string,
    status: JobStatus,
    extras?: Partial<JobRecord>,
  ): JobRecord | null {
    return this.update(id, { status, ...extras });
  }

  clear(): void {
    this.store.clear();
  }
}

export const jobService = new JobService();
