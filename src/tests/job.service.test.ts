import { jobService } from "../services/job.service";

beforeEach(() => {
  jobService.clear();
});

describe("JobService", () => {
  describe("create", () => {
    it("creates a job with queued status", () => {
      const job = jobService.create("test.pdf", {});
      expect(job.status).toBe("queued");
      expect(job.fileName).toBe("test.pdf");
      expect(job.id).toBeDefined();
      expect(job.createdAt).toBeDefined();
    });

    it("stores fileUrl and webhookUrl when provided", () => {
      const job = jobService.create("doc.pdf", {
        fileUrl: "https://example.com/doc.pdf",
        webhookUrl: "https://example.com/hook",
      });
      expect(job.fileUrl).toBe("https://example.com/doc.pdf");
      expect(job.webhookUrl).toBe("https://example.com/hook");
    });

    it("generates unique ids for each job", () => {
      const a = jobService.create("a.pdf", {});
      const b = jobService.create("b.pdf", {});
      expect(a.id).not.toBe(b.id);
    });
  });

  describe("findById", () => {
    it("returns the job by id", () => {
      const job = jobService.create("file.pdf", {});
      expect(jobService.findById(job.id)).toEqual(job);
    });

    it("returns undefined for unknown id", () => {
      expect(jobService.findById("non-existent")).toBeUndefined();
    });
  });

  describe("findAll", () => {
    it("returns all jobs sorted by createdAt descending", () => {
      jobService.create("first.pdf", {});
      jobService.create("second.pdf", {});
      const jobs = jobService.findAll();
      expect(jobs.length).toBe(2);
      expect(new Date(jobs[0].createdAt) >= new Date(jobs[1].createdAt)).toBe(
        true,
      );
    });

    it("returns empty array when no jobs exist", () => {
      expect(jobService.findAll()).toEqual([]);
    });
  });

  describe("update", () => {
    it("updates job fields", () => {
      const job = jobService.create("file.pdf", {});
      const updated = jobService.update(job.id, { attempts: 2 });
      expect(updated?.attempts).toBe(2);
    });

    it("returns null for unknown id", () => {
      expect(jobService.update("bad-id", { attempts: 1 })).toBeNull();
    });
  });

  describe("setStatus", () => {
    it("transitions status correctly", () => {
      const job = jobService.create("file.pdf", {});
      jobService.setStatus(job.id, "processing", {
        startedAt: "2024-01-01T00:00:00.000Z",
      });
      const updated = jobService.findById(job.id);
      expect(updated?.status).toBe("processing");
      expect(updated?.startedAt).toBe("2024-01-01T00:00:00.000Z");
    });

    it("marks job as failed with error message", () => {
      const job = jobService.create("file.pdf", {});
      jobService.setStatus(job.id, "failed", { error: "Something went wrong" });
      expect(jobService.findById(job.id)?.status).toBe("failed");
      expect(jobService.findById(job.id)?.error).toBe("Something went wrong");
    });
  });
});
