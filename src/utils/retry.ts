export const MAX_ATTEMPTS = 3;

export function shouldRetry(attempts: number): boolean {
  return attempts < MAX_ATTEMPTS;
}

export function getBackoffDelay(attempt: number): number {
  return Math.pow(2, attempt) * 1000;
}
