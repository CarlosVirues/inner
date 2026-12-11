# Inner — demo video script (under 3 minutes)

*Draft, not published. Every shot uses the real live app (https://main.d2e4tk00uywuzp.amplifyapp.com) with a demo or throwaway account, never a personal one. Total: 2:55.*

**Look.** Inner uses its "Correspondence" design: warm paper, ink-coloured text, a serif (Bitter) for Inner's voice and a plain sans (Source Sans 3) for yours. It reads like letters to yourself, not a chat app. Your past self has its own look: the whole page turns a deeper sepia, and its reply sits in a dashed, italic letter signed "YOU, ON DECEMBER 10, 2026". Every shot below has a reference still in `docs/hackathon-proof/correspondence/`. Use them to frame each shot and as B-roll.

| Time | Shot (what is on screen) | Reference still | Voice-over |
|---|---|---|---|
| 0:00–0:12 | Title card on the paper background: "Inner — talk to yourself". Cut to the sign-in page: the "Inner" wordmark over a small stack of sheets that settles into place. There is no "Create account" tab. | `login-desktop.png`, then `login-mobile.png` | "We write to ourselves all the time: notes, voice memos, half-sent messages. Inner turns that into a correspondence. You write, and you answer back." |
| 0:12–0:35 | Signed in. Type: "This Sunday I'm making fanesca with my sister for the first time." Press **Send**. Inner's reply appears in serif, between two thin rules, like a letter. | `chat-desktop.png` | "Claude writes the reply. In parallel, a second call looks for things worth remembering, and each one has to come with your exact words." |
| 0:35–0:58 | On the phone: **What Inner remembers** as notes in the margin. Each has the memory, the quote underlined in italics, and "You said this on December 10, 2026". Tap a quote; the page jumps to the message it came from. | `remembers-mobile.png` | "Every memory cites what you actually said. If Claude can't quote you word for word, Inner doesn't keep it." |
| 0:58–1:12 | Click **Edit** on a memory, change the wording, **Save**. **Delete** another one and confirm. | `chat-desktop.png` (right column) | "You can correct what it knows, or delete it. A delete is real: the app reads the memory back to confirm it is gone." |
| 1:12–1:50 | Date picker: choose **December 10, 2026**. The page turns a deeper sepia and the notice appears: "Talking to you as of December 10, 2026…". Ask "What was I planning for Sunday?". The reply arrives as a dashed, italic letter signed "YOU, ON DECEMBER 10, 2026". Then choose a date before the first message; the reply says there is nothing from that time. | `past-desktop.png`, then `past-mobile.png` | "Pick a date and talk to yourself as you were then. The server reads only what existed by the end of that day, in your time zone. If you edited a memory later, your past self gets only the original quote. And nothing you ask the past is saved." |
| 1:50–2:02 | Same scene in dark mode: the past letter in dark sepia. | `past-desktop-dark.png`, `chat-mobile-dark.png` | "Light and dark themes, both above 4.5 to 1 contrast. The past stays clearly the past in either one." |
| 2:02–2:15 | **Your data**: click **Export my data**. Open the JSON and scroll to a memory with its quote and dates. | `chat-desktop.png` (Your data section) | "Your data is yours. Export downloads every conversation, message and memory, with quotes and dates." |
| 2:15–2:35 | With a throwaway account: type **DELETE**, press **Delete everything**. The receipt appears, framed by two thick rules like a printed slip, with counts per type and the time. Cut to the Cognito console: the user is gone. | `receipt-desktop.png`, then `receipt-mobile.png` | "Delete everything removes it all, checks that nothing is left, deletes the sign-in account, and hands you a receipt." |
| 2:35–2:50 | Split screen: the `amplify/` folder in the editor (auth, data, functions/chat, functions/account) and the Amplify console's deployments list. Flash `docs/hackathon-proof/`. | — | "Built with AWS Amplify Gen 2 and Claude through the Anthropic API. We used the AWS Amplify skill from the Agent Toolkit for AWS, and every pull request is reviewed by a second coding agent before it ships." |
| 2:50–2:55 | End card on paper: "Inner — talk to yourself. #AWSAmplifyCompetition" and the live URL. | `login-desktop-dark.png` as background | "Inner. Talk to yourself." |

## How the video covers the judging criteria (25 % each)

| Criterion | Where it shows |
|---|---|
| Technical originality | 0:35 (memories must quote you word for word) and 1:12 (date cutoff on the server; edits after that date don't reach the past). |
| Execution | It is the live app throughout: export JSON at 2:02, a real receipt and Cognito at 2:15, the Amplify deployments list at 2:35. |
| Usefulness and impact | 0:58 (correct or delete what it knows) and 2:02–2:35 (take your data, or leave with proof). |
| Creativity and story | The correspondence idea from the first line; the past self as a signed letter in its own colour (1:12). |

## Before recording

- [ ] Use a demo account with a few days of messages, so the date picker has a real past to show.
- [ ] Record at 1440 × 900 (desktop) and 412 px wide (phone), the same sizes as the reference stills. Hide bookmarks and personal tabs.
- [ ] The delete shot uses a separate throwaway account created in Cognito for the recording.
- [ ] Show the sign-in sheets animation at normal speed. It doesn't play when the system is set to reduce motion.
- [ ] [TODO: music and captions, if any]
