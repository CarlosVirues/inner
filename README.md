# Inner

**Talk to yourself.**

Live: <https://main.d2e4tk00uywuzp.amplifyapp.com>

Inner is a web app for having a conversation with yourself. It answers you with a reflection built from your own words:

- Everything Inner knows about you **cites the conversation it came from**.
- You can **correct or delete** anything it knows, and the reflection follows.
- You can **talk to your past self** from a specific date ("What did I want in October?").

> Status: week 1. Email sign-in (accounts are created by an admin; self sign-up is off because each message spends API credits), a conversation on the left and **what Inner remembers** on the right. Each memory quotes the message it came from and can be edited or deleted. Pick a past date to **talk to yourself as of that day**: the reply uses only the memories and messages you had by the end of that day, in your time zone.

## Built for the AWS "Amplify Your Ideas" hackathon

Inner is our entry to the AWS Builder Center hackathon **Amplify Your Ideas** (#AWSAmplifyCompetition), category *daily life*. It is built with:

- **AWS Amplify Gen 2** (backend in `amplify/`, hosting on Amplify Hosting free tier).
- **The AWS Amplify skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws)**, installed in our coding agent and used to scaffold and plan the app. Proof of installation and use is in [`docs/hackathon-proof/`](docs/hackathon-proof/).

## Stack

- React 19 + Vite + TypeScript (frontend, `src/`)
- AWS Amplify Gen 2 (backend, `amplify/`):
  - Auth: Amazon Cognito email sign-in (`amplify/auth/`)
  - Data (`amplify/data/`): `Conversation`, `Message` and `Memory` models, each readable and writable only by its owner. A `Memory` stores its text, the verbatim `quote` and the `sourceMessageId` it came from. A `chat(message, history)` mutation is open to signed-in users only.
  - Function (`amplify/functions/chat/`): a Lambda that calls the **Anthropic API directly** with the official `@anthropic-ai/sdk`, model `claude-sonnet-5-5`. For each message it asks Claude for the reply and, in parallel, for new memories as structured JSON output; a memory is kept only if its quote appears word for word in the user's message. When a past date is chosen, the function reads that user's memories and messages through AppSync with the user's own token, keeps only what was created by the end of that day (checked in the query and again in code), and extracts no new memories. Each user gets 50 messages per UTC day (an atomic counter in a DynamoDB table). The API key is an Amplify secret named `ANTHROPIC_API_KEY`; it is never in the repository.
  - Function (`amplify/functions/account/`): **Export my data** returns every conversation, message and memory the user owns as JSON; **Delete everything** (type `DELETE` to confirm) hard-deletes them and the user's daily usage counters, reads everything back to check nothing is left, then deletes the Cognito account in the same call, and the app shows a receipt with counts and the time. Both read and delete through AppSync with the user's own token, so owner-based authorization still applies, and both are safe to retry.
- Amplify Hosting with `amplify.yml`

We use Gen 2 rather than the newer Gen 3 tooling because Gen 3 deploys and stores secrets through the AWS CLI on the developer's machine, while Gen 2 deploys from git with secrets kept in the Amplify console, which is how this app is hosted.

## Run it locally

Requirements: Node.js 20.6+ (or 22+) and npm.

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
npm test         # unit tests for the chat function, with a fake Anthropic client (no API calls)
npm run build    # outputs to dist/
```

The frontend reads `amplify_outputs.json`, which Amplify generates when the backend deploys (it is not committed). To run against your own AWS sandbox you need AWS credentials and an Anthropic API key:

```bash
npx ampx sandbox secret set ANTHROPIC_API_KEY   # prompts for the value; never pass it on the command line
npx ampx sandbox                               # deploys a personal backend and writes amplify_outputs.json
npm run dev
```

## Deploy

See [`docs/deploy.md`](docs/deploy.md) for connecting this repository to Amplify Hosting.

## Agent skill

The AWS Amplify skill is pinned in `skills-lock.json`. Restore it in your own checkout with:

```bash
npx skills install
```

## License

[MIT](LICENSE)
