# AI Models & Calling Mechanisms

This document provides context on the AI models utilized in this repository, their specific use cases, and the architectural mechanisms used to invoke them.

## 1. Active Models Inventory

| Model Name | Provider | Primary Use Case | Modality |
| :--- | :--- | :--- | :--- |
| `[e.g., gpt-4-turbo]` | `[e.g., OpenAI]` | Complex reasoning, data extraction | Text-to-Text |
| `[e.g., claude-3-haiku]`| `[e.g., Anthropic]`| Fast processing, summarization | Text-to-Text |
| `[e.g., stable-diffusion]`| `[e.g., Stability AI]`| Generating visual assets | Text-to-Image |

## 2. Calling Mechanisms & Architecture

The application utilizes the following patterns to communicate with AI providers:

### Synchronous Calls (Real-time)
Used for lightweight tasks where the user is waiting for an immediate response in the UI.
* **Mechanism:** Direct REST API / SDK calls using standard HTTP `POST` requests.
* **Timeouts:** Configured to fail gracefully after `[X seconds]` to prevent UI hanging.
* **Functions:** `[Insert function name, e.g., generateQuickSummary()]`

### Asynchronous Calls (Background Processing)
Used for heavy processing, bulk generations, or long-running tasks.
* **Mechanism:** Task queues (e.g., `[Redis/BullMQ/Celery]`) handle the generation in the background. 
* **Webhooks:** Once the AI provider finishes the task, it sends a webhook payload to our endpoint `[insert endpoint, e.g., /api/webhooks/ai-complete]`.
* **Notifications:** Upon webhook receipt, a database trigger runs `INSERT INTO system_notifications` to alert the user that their task is ready.

## 3. Reliability & Fallback Strategies

To ensure high availability, the AI calling mechanisms implement the following safety nets:

* **Retry Logic:** Exponential backoff is implemented for `429 (Too Many Requests)` and `5xx (Server Error)` HTTP status codes. Max retries: `[3]`.
* **Model Fallbacks:** If `[Primary Model]` is down or times out, the system automatically routes the prompt to `[Fallback Model]` with an adjusted system prompt.
* **Error Handling:** API failures are logged to `[e.g., Sentry/Datadog]`, and a generic failure `system_notification` is dispatched to the user's `user_inbox` if an async task fails entirely.
