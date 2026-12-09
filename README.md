# Inner

**Talk to yourself.**

Live: <https://main.d2e4tk00uywuzp.amplifyapp.com>

Inner is a web app for having a conversation with yourself. It answers you with a reflection built from your own words:

- Everything Inner knows about you **cites the conversation it came from**.
- You can **correct or delete** anything it knows, and the reflection follows.
- You can **talk to your past self** from a specific date ("What did I want in October?").

> Status: week 0. This is the project skeleton (a landing screen and an empty Amplify Gen 2 backend). Sign-in, conversations and the reflection arrive in the next weeks.

## Built for the AWS "Amplify Your Ideas" hackathon

Inner is our entry to the AWS Builder Center hackathon **Amplify Your Ideas** (#AWSAmplifyCompetition), category *daily life*. It is built with:

- **AWS Amplify Gen 2** (backend in `amplify/`, hosting on Amplify Hosting free tier).
- **The AWS Amplify skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws)**, installed in our coding agent and used to scaffold and plan the app. Proof of installation and use is in [`docs/hackathon-proof/`](docs/hackathon-proof/).

## Stack

- React 19 + Vite + TypeScript (frontend, `src/`)
- AWS Amplify Gen 2 (backend, `amplify/`): auth, data and AI Kit with Amazon Bedrock are planned next
- Amplify Hosting with `amplify.yml`

## Run it locally

Requirements: Node.js 20.6+ (or 22+) and npm.

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build    # outputs to dist/
```

The week-0 frontend does not call the backend, so it runs without an AWS account. To deploy the backend to your own AWS sandbox you need AWS credentials:

```bash
npx ampx sandbox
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
