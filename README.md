# Inner

**Talk to yourself.**

Live: <https://main.d2e4tk00uywuzp.amplifyapp.com>

Inner is a web app for having a conversation with yourself. It answers you with a reflection built from your own words:

- Everything Inner knows about you **cites the conversation it came from**.
- You can **correct or delete** anything it knows, and the reflection follows.
- You can **talk to your past self** from a specific date ("What did I want in October?").

> Status: week 1 start. Email sign-in works (accounts are created by an admin; self sign-up is off because each message spends API credits), and a signed-in user can send one message and get Claude's reply (a test textarea on the home page). Conversations, memory and the reflection arrive in the next weeks.

## Built for the AWS "Amplify Your Ideas" hackathon

Inner is our entry to the AWS Builder Center hackathon **Amplify Your Ideas** (#AWSAmplifyCompetition), category *daily life*. It is built with:

- **AWS Amplify Gen 2** (backend in `amplify/`, hosting on Amplify Hosting free tier).
- **The AWS Amplify skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws)**, installed in our coding agent and used to scaffold and plan the app. Proof of installation and use is in [`docs/hackathon-proof/`](docs/hackathon-proof/).

## Stack

- React 19 + Vite + TypeScript (frontend, `src/`)
- AWS Amplify Gen 2 (backend, `amplify/`):
  - Auth: Amazon Cognito email sign-in (`amplify/auth/`)
  - Data: an AppSync query `chat(message)`, allowed only for signed-in users (`amplify/data/`)
  - Function: a Lambda that calls the **Anthropic API directly** with the official `@anthropic-ai/sdk`, model `claude-sonnet-5-5` (`amplify/functions/chat/`). The API key is an Amplify secret named `ANTHROPIC_API_KEY`; it is never in the repository.
- Amplify Hosting with `amplify.yml`

We use Gen 2 rather than the newer Gen 3 tooling because Gen 3 deploys and stores secrets through the AWS CLI on the developer's machine, while Gen 2 deploys from git with secrets kept in the Amplify console, which is how this app is hosted.

## Run it locally

Requirements: Node.js 20.6+ (or 22+) and npm.

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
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
