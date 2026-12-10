# Inner — demo video script (under 3 minutes)

*Draft. Every shot uses the real live app (https://main.d2e4tk00uywuzp.amplifyapp.com) and the real repo. Record with a demo account, never a personal one. Total: 2:50.*

| Time | Shot (what is on screen) | Voice-over |
|---|---|---|
| 0:00–0:10 | Title card: "Inner — talk to yourself". Then the sign-in screen (no "Create account" tab). | "Inner is a place to think out loud. You talk to yourself, and it answers with your own words." |
| 0:10–0:35 | Signed in. Type: "I'm worried about launching Inner before January 15, and I want my wife María Clara to be part of it." Press **Send**. The reply appears. | "Claude replies. At the same time, a second call looks for things worth remembering." |
| 0:35–0:55 | Zoom on **What Inner remembers**: two memories, each with its quote and "You said this on…". Click a quote; the page jumps to the message. | "Every memory cites the exact words it came from. If Claude can't quote you word for word, it doesn't keep it." |
| 0:55–1:10 | Click **Edit** on a memory, change the wording, **Save**. Then **Delete** another one and confirm. | "You can correct what it knows, or delete it. A delete is real: the app reads the memory back to confirm it is gone." |
| 1:10–1:40 | Date picker: choose an earlier date. The notice appears: "Talking to you as of …". Ask: "What was on my mind?" Show the reply, built only from what existed by then. Then choose a date before the first message: the reply says there is nothing up to that date. | "Pick a date and talk to yourself as you were then. The server only reads what existed by the end of that day, in your time zone, and never adds new memories to the past." |
| 1:40–2:05 | **Your data** panel: click **Export my data**; open the downloaded JSON and scroll to the memories with quotes. | "Your data is yours. Export downloads everything: conversations, messages and memories, with their quotes and dates." |
| 2:05–2:30 | With a throwaway account: type **DELETE**, press **Delete everything**. Show the receipt (counts per type, time, "Your account"). Cut to the Cognito console: the user is gone. | "Delete everything removes it all, checks that nothing is left, deletes the account, and gives you a receipt." |
| 2:30–2:45 | Split screen: `amplify/` folder in the editor (auth, data, functions/chat, functions/account) and the Amplify console's deployments list. Flash `docs/hackathon-proof/`. | "Built with AWS Amplify Gen 2, Claude through the Anthropic API, and the AWS Amplify skill from the Agent Toolkit for AWS." |
| 2:45–2:50 | End card: "Inner — talk to yourself. #AWSAmplifyCompetition" and the live URL. | "Inner. Talk to yourself." |

## Before recording

- [ ] Use a demo account with a few days of messages, so the date picker has a real past to show.
- [ ] Hide the browser bookmarks bar and any personal tabs; record at 1080p.
- [ ] The delete shot uses a separate throwaway account created in Cognito for the recording.
- [ ] [TODO: music and captions, if any]
