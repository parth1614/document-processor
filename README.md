# Async Document Processing API

A backend system for asynchronous document processing built with Node.js, Express, BullMQ, and Redis.

## Architecture

```
Client → POST /api/upload → Express API → BullMQ Queue → Document Worker
                                                               ↓
Client ← GET /api/upload/:id ← Job Store (in-memory) ← Update Status
```

- The API server accepts document submissions and enqueues them immediately via BullMQ.
- A separate worker process picks up jobs from the queue and processes them concurrently (up to 5 at a time).
- Failed jobs are retried up to 3 times with exponential backoff.
- An optional webhook URL can be provided to receive a callback on completion or final failure.
- Every log line is automatically tagged with the client IP using `AsyncLocalStorage`.

---

## Prerequisites

- Node.js 18+
- npm 9+
- Redis 7+ (only needed when running the server — not required for tests)

---

## Option 1: Docker (recommended)

The easiest way to get everything running. Docker Compose starts Redis, the API server, and the worker in one command.

```bash
# Build and start all services
docker-compose up --build

# Run in background
docker-compose up --build -d

# Tear down
docker-compose down
```

Services started:

- `redis` on port `6379`
- `api` on port `3000`
- `worker` (background processor, no exposed port)

No additional configuration needed — the containers are pre-wired to each other.

---

## Option 2: PM2 (production without Docker)

PM2 manages the API server and worker as separate processes, restarts them on crash, and handles log aggregation.

### Install Redis

**macOS**

```bash
brew install redis
brew services start redis
```

**Ubuntu/Debian**

```bash
sudo apt update && sudo apt install redis-server
sudo systemctl enable redis-server
sudo systemctl start redis-server
```

Verify Redis is running:

```bash
redis-cli ping
# Expected: PONG
```

### Install dependencies and build

```bash
npm install
cp .env.example .env
npm run build
```

### Install PM2

```bash
npm install -g pm2
```

### Create the PM2 ecosystem file

Create `ecosystem.config.js` in the project root:

```js
module.exports = {
  apps: [
    {
      name: "api",
      script: "dist/server.js",
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        REDIS_HOST: "localhost",
        REDIS_PORT: 6379,
      },
    },
    {
      name: "worker",
      script: "dist/workers/document.worker.js",
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: "production",
        REDIS_HOST: "localhost",
        REDIS_PORT: 6379,
      },
    },
  ],
};
```

### Start with PM2

```bash
pm2 start ecosystem.config.js

# Check status
pm2 status

# Live logs
pm2 logs

# Logs for a specific process
pm2 logs api
pm2 logs worker

# Restart a process
pm2 restart api

# Stop everything
pm2 stop all

# Auto-start on system reboot
pm2 save
pm2 startup
```

---

## Option 3: Local development (no PM2)

```bash
npm install
cp .env.example .env
npm run dev      # Terminal 1 — API server with hot reload
npm run worker   # Terminal 2 — Worker process with hot reload
```

---

## Environment Variables

| Variable     | Default     | Description       |
| ------------ | ----------- | ----------------- |
| `PORT`       | `3000`      | API server port   |
| `REDIS_HOST` | `localhost` | Redis hostname    |
| `REDIS_PORT` | `6379`      | Redis port        |
| `LOG_LEVEL`  | `info`      | Winston log level |

---

## API Reference

### Submit a Document

```
POST /api/upload
```

Accepts either a file upload or a remote URL. Schedules a background processing job and returns immediately.

```bash
# File upload
curl -X POST http://localhost:3000/api/upload \
  -F "file=@/path/to/document.pdf" \
  -F "webhookUrl=https://your-server.com/webhook"

# URL-based
curl -X POST http://localhost:3000/api/upload \
  -H "Content-Type: application/json" \
  -d '{"fileUrl": "https://example.com/doc.pdf"}'
```

Response `202 Accepted`:

```json
{
  "jobId": "uuid",
  "status": "queued",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

### Get Job Status

```
GET /api/upload/status/:id
```

```bash
curl http://localhost:3000/api/upload/status/<jobId>
```

Response:

```json
{
  "id": "uuid",
  "status": "completed",
  "fileName": "document.pdf",
  "attempts": 1,
  "createdAt": "...",
  "startedAt": "...",
  "completedAt": "...",
  "result": {
    "wordCount": 1234,
    "pageCount": 5,
    "summary": "Processed document successfully.",
    "processedAt": "..."
  }
}
```

Job statuses: `queued` → `processing` → `completed` / `failed`

### List All Jobs

```
GET /api/upload
```

### Health Check

```
GET /health
```

---

## Tests

### Running the test suite

```bash
# Run all tests
npm test

# With coverage report
npm run test:coverage
```

No Redis or running server needed — the queue is fully mocked.

### How the tests work

There are three test files under `src/tests/`:

**`job.service.test.ts`** — unit tests for the job store service. Each test starts with a clean in-memory store (`clearJobs()`). Covers job creation, retrieval, listing, status transitions, and field updates.

**`upload.controller.test.ts`** — integration tests for all three HTTP endpoints using `supertest`. The Express app is imported directly and requests are made in-process without a real server. BullMQ's `documentQueue` is mocked with `jest.mock` so no Redis connection is made. Tests cover:

- `POST /api/upload` with a file, with a URL, missing both, and verifying the queue is called
- `GET /api/upload/:id` for a valid and unknown job
- `GET /api/upload` for empty and populated job lists
- `GET /health`

**`worker.service.test.ts`** — unit tests for `simulateProcessing` and `triggerWebhook`. Uses `jest.useFakeTimers()` to skip the 10–20s delay. The `fetch` global is replaced with a `jest.fn()` to verify webhook calls and confirm failures are swallowed silently.

### Mocking strategy

BullMQ is mocked at the module level in controller tests:

```ts
jest.mock("../config/queue", () => ({
  documentQueue: {
    add: jest.fn().mockResolvedValue({ id: "mock-bull-id" }),
  },
}));
```

This means tests never touch Redis and run fast. The mock is also mapped in `package.json` under `jest.moduleNameMapper` for any indirect imports.

---

## Design Decisions

- **BullMQ**: Native TypeScript support, Redis-backed, built-in retry with exponential backoff, and concurrency control out of the box.
- **Separate worker process**: Keeps the API non-blocking. In production you'd scale workers independently from the API.
- **Controller owns scheduling**: The upload controller creates the job record and enqueues it. The service layer stays focused on data — easy to swap the store for a database.
- **In-memory job store**: Keeps setup simple. The `job.service.ts` interface is thin enough that adding Postgres takes ~20 lines.
- **20% random failure rate** in the worker is intentional — it exercises the retry path and failure webhook.
- **Rate limiting**: 30 requests/minute per IP on `/api/upload`.
- **Request-scoped logging**: `AsyncLocalStorage` injects the client IP into every log line during a request without passing it manually through the call stack.
