# Design Decisions

## Why Node.js + Express + TypeScript

I went with Express because it's lightweight and doesn't get in the way. TypeScript on top gives us compile-time safety across the entire codebase — from route definitions to job payloads. The strict mode catches a lot of bugs before they ever hit runtime, especially around the job state transitions where a typo in a status string could silently break things.

## Why BullMQ + Redis

The core requirement here is reliable async processing, and BullMQ is purpose-built for that. It gives us:

- Persistent job queues backed by Redis (jobs survive server restarts)
- Built-in retry with configurable exponential backoff (we use 3 attempts with 2s base delay)
- Concurrency control at the worker level (set to 5 concurrent jobs)
- Job lifecycle events that we hook into for status tracking

I considered doing a simple in-process queue with setTimeout, but that falls apart the moment you need multiple workers or the process crashes mid-job. BullMQ handles all of that out of the box.

## Separate Worker Process

The API server and the document worker run as independent processes. This is a deliberate choice — the API stays responsive even when all workers are busy with long-running jobs (10-20s each). In production, you'd scale workers horizontally without touching the API layer. The docker-compose setup reflects this: `api` and `worker` are separate services sharing the same Redis instance.

## Class-Based Architecture

Routes, controllers, and services are structured as classes:

- **Routes** implement a `Routes` interface and own their path, router, and controller instance. The `App` class accepts an array of route classes, making it trivial to add new route groups.
- **Controllers** handle HTTP concerns (parsing request, sending response) and schedule jobs onto the queue. They don't contain business logic.
- **Services** own the data layer. `JobService` manages the in-memory store. `WorkerService` handles the actual processing simulation and webhook delivery.

This separation means swapping the in-memory store for Postgres or MongoDB only touches `JobService` — nothing else changes.

## Controller Owns Job Scheduling

The upload controller creates the job record via `JobService` and then pushes it onto the BullMQ queue. I kept this in the controller rather than the service because scheduling is an infrastructure concern tied to the request lifecycle, not a data operation. The service stays pure and testable without needing to mock the queue.

## In-Memory Job Store

For this assignment, jobs live in a Map inside `JobService`. The interface is thin enough that plugging in a database is a ~20 line change — implement the same `create`, `findById`, `findAll`, `update`, `setStatus` methods against your ORM of choice. The rest of the codebase doesn't care where the data lives.

## Error Handling and Retries

- BullMQ retries failed jobs up to 3 times with exponential backoff (2s, 4s, 8s).
- The worker has a 20% random failure rate baked in to exercise the retry path. This is intentional — it simulates real-world flakiness (network timeouts, parsing errors, etc.).
- After all retries are exhausted, the job is marked `failed` with the error message, and if a webhook URL was provided, a failure notification is sent.
- Webhook delivery failures are swallowed silently — they're non-critical and shouldn't affect job state.

## Request-Scoped Logging

Every log line during a request automatically includes the client IP. This is done via Node's `AsyncLocalStorage` — a middleware wraps each request in a context, and the Winston format pulls the IP from that context. No need to pass the IP through every function call. The logs also rotate daily into separate debug and error directories with 30-day retention.

## Rate Limiting

30 requests per minute per IP on all `/api` routes. Simple but effective for preventing abuse. Implemented via `express-rate-limit` as middleware in the App class.

## Testing Strategy

Tests are split into three files:

- **job.service.test.ts** — unit tests for all JobService methods. Each test starts with a clean store.
- **upload.controller.test.ts** — integration tests using supertest. The Express app is instantiated in-process, BullMQ is mocked at the module level, so no Redis needed.
- **worker.service.test.ts** — tests for the processing simulation and webhook trigger. Uses fake timers to skip the 10-20s delay, and mocks global fetch for webhook assertions.

The key design choice here: BullMQ is mocked so the entire test suite runs without any external dependencies. Fast, deterministic, CI-friendly.

## Docker Setup

Three services in docker-compose: Redis, API, and Worker. The API and Worker share the same Docker image but run different entry commands. Everything is pre-wired — no manual configuration needed. For non-Docker deployments, there's a PM2 ecosystem config that manages both processes with auto-restart.
