# Proof: AWS Amplify skill from the Agent Toolkit for AWS

Requirement: install the AWS Amplify skill from the Agent Toolkit for AWS and use it to build the app.

| File | What it shows |
|---|---|
| `01-install-aws-amplify-skill.log` | Installing the `aws-amplify` skill from `aws/agent-toolkit-for-aws` into our coding agent (Claude Code) with `npx skills add`, 2026-12-09 UTC. |
| `02-scaffold-amplify-gen2.log` | Adding the Amplify Gen 2 backend with `npm create amplify@latest -y`, the step the skill prescribes in `references/gen2-scaffolding.md`. |
| `03-build-and-lint.log` | Local lint, frontend build and backend type-check passing. |
| `05-clean-install-build.log` | Install, lint and build from a clean copy of the committed files, the way Amplify Hosting builds. |
| `04-skill-installed.log` | `npx skills list` showing the skill installed in the project, plus the skill's header. |
| `06-live-site.png` | The app live on Amplify Hosting at https://main.d2e4tk00uywuzp.amplifyapp.com (2026-12-09). |
| `07-joined-hackathon.png` | Builder Center after joining *Amplify Your Ideas*: "Te has unido a Amplify Your Ideas." (2026-12-10). |
| `redesign/` | Production screenshots after the visual redesign (PR #7), taken 2026-12-10 with throwaway accounts: `login-*`, `chat-*`, `remembers-*`, `past-*` in mobile (412 px), mobile dark and desktop (1440 px); `receipt-mobile.png` and `receipt-desktop.png` after Delete everything. |
| `correspondence/` | Production screenshots after applying the Correspondence direction (PR #10), 2026-12-11: login, chat, memories (mobile), past self and receipt; mobile 412 px and desktop 1440 px, light and dark. Throwaway account `carlos+inner-delete-2`. The receipt comes from a stubbed delete response, so nothing was deleted. `past-*` and `receipt-*` retaken after PR #12 (dates in English). |
| `../../skills-lock.json` | The pinned skill: source repository, commit and content hash. |

How the skill was used in week 0: it decided the project type (Gen 2, because the plan uses Amplify AI Kit), the default web stack (React + Vite), the scaffolding order (framework scaffolder, then `npm create amplify`), the `.gitignore` rules (`amplify_outputs.json`, `.amplify/`, `.env*`) and the `amplify.yml` used by Amplify Hosting (`references/gen2-hosting.md`).
