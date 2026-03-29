import { JobResult } from "../types/job.types";

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export async function simulateProcessing(fileName: string): Promise<JobResult> {
  const delay = randomInt(10000, 20000);
  await new Promise((resolve) => setTimeout(resolve, delay));

  // Randomly fail ~20% of the time to test retry logic
  if (Math.random() < 0.2) {
    throw new Error("Simulated processing failure");
  }

  return {
    wordCount: randomInt(200, 5000),
    pageCount: randomInt(1, 50),
    summary: `Processed document "${fileName}" successfully.`,
    processedAt: new Date().toISOString(),
  };
}

export async function triggerWebhook(
  url: string,
  payload: object,
): Promise<void> {
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // Webhook delivery failure is non-critical
  }
}
