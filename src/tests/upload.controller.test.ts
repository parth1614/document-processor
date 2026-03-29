import request from "supertest";
import App from "../app";
import UploadRoute from "../routes/upload.routes";
import { jobService } from "../services/job.service";
import { documentQueue } from "../config/queue";

jest.mock("../config/queue", () => ({
  documentQueue: {
    add: jest.fn().mockResolvedValue({ id: "mock-bull-id" }),
  },
}));

const mockQueue = documentQueue as jest.Mocked<typeof documentQueue>;
const app = new App([new UploadRoute()]).app;

beforeEach(() => {
  jobService.clear();
  jest.clearAllMocks();
});

describe("POST /api/upload", () => {
  it("accepts a file upload and returns 202 with jobId", async () => {
    const res = await request(app)
      .post("/api/upload")
      .attach("file", Buffer.from("mock pdf content"), "document.pdf");

    expect(res.status).toBe(202);
    expect(res.body.jobId).toBeDefined();
    expect(res.body.status).toBe("queued");
    expect(res.body.createdAt).toBeDefined();
  });

  it("accepts a fileUrl in the body", async () => {
    const res = await request(app)
      .post("/api/upload")
      .send({ fileUrl: "https://example.com/doc.pdf" });

    expect(res.status).toBe(202);
    expect(res.body.jobId).toBeDefined();
  });

  it("schedules a BullMQ job after upload", async () => {
    await request(app)
      .post("/api/upload")
      .attach("file", Buffer.from("data"), "test.pdf");

    expect(mockQueue.add).toHaveBeenCalledTimes(1);
    expect(mockQueue.add).toHaveBeenCalledWith(
      "process",
      expect.objectContaining({ jobId: expect.any(String) }),
      expect.objectContaining({ jobId: expect.any(String) }),
    );
  });

  it("returns 400 when neither file nor fileUrl is provided", async () => {
    const res = await request(app).post("/api/upload").send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("stores the job via jobService after upload", async () => {
    const res = await request(app)
      .post("/api/upload")
      .attach("file", Buffer.from("data"), "stored.pdf");

    const job = jobService.findById(res.body.jobId);
    expect(job).toBeDefined();
    expect(job?.fileName).toBe("stored.pdf");
  });
});

describe("GET /api/upload/status/:id", () => {
  it("returns job details for a valid id", async () => {
    const upload = await request(app)
      .post("/api/upload")
      .attach("file", Buffer.from("data"), "check.pdf");

    const res = await request(app).get(
      `/api/upload/status/${upload.body.jobId}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(upload.body.jobId);
    expect(res.body.status).toBe("queued");
  });

  it("returns 404 for unknown job id", async () => {
    const res = await request(app).get("/api/upload/status/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Job not found");
  });
});

describe("GET /api/upload", () => {
  it("returns empty list when no jobs exist", async () => {
    const res = await request(app).get("/api/upload");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.jobs).toEqual([]);
  });

  it("returns all submitted jobs", async () => {
    await request(app)
      .post("/api/upload")
      .attach("file", Buffer.from("a"), "a.pdf");
    await request(app)
      .post("/api/upload")
      .attach("file", Buffer.from("b"), "b.pdf");

    const res = await request(app).get("/api/upload");
    expect(res.body.total).toBe(2);
    expect(res.body.jobs.length).toBe(2);
  });
});

describe("GET /health", () => {
  it("returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});
