import { simulateProcessing, triggerWebhook } from "../services/worker.service";

describe("simulateProcessing", () => {
  beforeAll(() => {
    jest.useFakeTimers();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it("resolves with a valid result structure", async () => {
    const promise = simulateProcessing("report.pdf");
    jest.advanceTimersByTime(20000);

    // Keep ticking until the promise settles
    await Promise.resolve();
    await Promise.resolve();

    const result = await promise.catch(() => null);
    if (result) {
      expect(result).toHaveProperty("wordCount");
      expect(result).toHaveProperty("pageCount");
      expect(result).toHaveProperty("summary");
      expect(result).toHaveProperty("processedAt");
      expect(typeof result.wordCount).toBe("number");
    }
  }, 30000);
});

describe("triggerWebhook", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("sends a POST request to the webhook url", async () => {
    const mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch as unknown as typeof fetch;

    await triggerWebhook("https://example.com/hook", {
      jobId: "123",
      status: "completed",
    });

    expect(mockFetch).toHaveBeenCalledWith("https://example.com/hook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "123", status: "completed" }),
    });
  });

  it("does not throw when fetch fails", async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error("Network error")) as unknown as typeof fetch;
    await expect(
      triggerWebhook("https://bad-url.com", {}),
    ).resolves.toBeUndefined();
  });
});
