# Inner: talk to yourself, and see what it remembers

*Draft for the AWS "Amplify Your Ideas" hackathon (#AWSAmplifyCompetition). Not published. Image notes in brackets name the screenshot from `docs/hackathon-proof/correspondence/` that goes there.*

[Image: `login-desktop.png`, the sign-in page with the stack of sheets. Caption: "Inner, in its Correspondence design."]

## The problem

We think out loud in fragments: notes, voice memos, messages to friends. AI chat apps listen well, but you can't see what they remember about you, and you can't easily take it back. If an assistant keeps something you said, you should be able to see it, fix it and delete it.

Inner is a small web app built around that idea. You talk to yourself, and Inner answers with a reflection built from your own words.

## Letters to yourself

Inner shouldn't look like another chat app, because it isn't one. Its design, which we call Correspondence, treats every exchange as a letter. The background is warm paper and the text is ink. Your words are set in a plain sans (Source Sans 3). Inner's replies are in a serif (Bitter), between two thin rules, like a page in a notebook. There are no bubbles, gradients or cards. Memories sit in the margin like notes to yourself.

The design also does a job. When you talk to your past self, the whole page shifts to a deeper sepia and the reply arrives as a dashed, italic letter signed "YOU, ON DECEMBER 10, 2026". You always know which version of you is speaking. Both themes, light and dark, keep text contrast above 4.5:1, and the one animation (the sheets settling on the sign-in page) is skipped when your system asks for reduced motion.

[Image: `chat-desktop.png`. Caption: "Your words in sans, Inner's reply in serif, memories in the margin."]

## Memory you can see and correct

Every message you send goes to Claude twice, in parallel. One call writes the reply. The other asks Claude, through structured JSON output, for new things worth remembering. Each memory must come with a quote, and Inner keeps a memory only if that quote appears word for word in what you wrote. If Claude paraphrases or invents, the memory is dropped.

The memories sit next to the conversation under **What Inner remembers**. Each shows the memory in plain words, the exact quote linked to its message, the date, and **Edit** and **Delete**. A delete removes it from the database, and the app reads it back to confirm.

[Image: `remembers-mobile.png`. Caption: "Every memory carries the exact words it came from."]

## Talk to yourself as of a date

A date picker sits above the conversation. Pick a past date and Inner answers as you were at the end of that day, in your own time zone. The function that builds this reply reads only the memories and messages created by then. That cutoff is applied on the server, both in the database query and again in code. Two more rules keep the past honest:

- If you edited a memory after that date, your past self gets only the original quote, never the later correction.
- Talking to the past never creates new memories.

If there is nothing up to that day, Inner says so instead of guessing.

[Image: `past-desktop.png` (or `past-desktop-dark.png` side by side). Caption: "Talking to yourself as of December 10, 2026: the page turns sepia and the reply is signed with the date."]

## Deletion you can prove

Trust also means leaving. **Export my data** downloads a JSON file with every conversation, message and memory, each memory with its quote and dates.

**Delete everything** asks you to type DELETE. It removes all your items and your usage counter, reads everything again to confirm nothing is left, and then deletes your sign-in account in the same server call. You get a receipt with counts and the time. If something fails halfway, pressing the button again finishes the job.

[Image: `receipt-mobile.png`. Caption: "The deletion receipt: what was removed, and when."]

## How it is built

- **AWS Amplify Gen 2** defines the whole backend in TypeScript under `amplify/`:
  - Cognito email sign-in, with accounts created by an admin, because every message spends API credits.
  - Amplify Data models for conversations, messages and memories, each restricted to its owner.
  - Two Lambda functions. `chat` replies and extracts memories. `account` handles export and delete.
  - A DynamoDB table with an atomic counter that caps each user at 50 messages a day.
- Amplify Hosting deploys every push to `main` from git. The Anthropic API key is an Amplify secret and never touches the repository.
- **Claude, through the Anthropic API directly**, with the official TypeScript SDK and the model `claude-sonnet-5-5`.
- **The AWS Amplify skill from the Agent Toolkit for AWS** is installed in our coding agent. We used it to scaffold the Gen 2 project and plan the backend. The proof of installation and use is in `docs/hackathon-proof/`.
- The past-date and delete functions read your data through AppSync **with your own sign-in token**, so the same owner rules that protect the app also protect these server-side reads.
- **Two coding agents.** One builds, a different one reviews. Every pull request gets a Codex review, and nothing merges until that review is clean. The live site is checked with throwaway accounts after each deploy.

Fake versions of Claude, AppSync and DynamoDB test the promises above: nothing after the date reaches the prompt, export holds only your data, and delete leaves zero items.

## The "aha" moment

Our first version of the past-date feature passed every test. Then the reviewing agent asked a simple question: what if you edit an old memory today? The memory's date stays in the past, but its text is today's knowledge. Your past self would be quoting your future. The fix was to give the past only the original quote when a memory was edited after the chosen date. That was the moment we understood that "time travel" is a data-provenance problem, not a prompt problem.

## A tip that helped

Install the AWS Amplify skill from the Agent Toolkit for AWS before writing any backend code. Ask the agent to plan the Gen 2 resources first, and only then generate them. It knew Gen 2 details we would have hit the hard way. One example: putting a function in the data stack (`resourceGroupName: 'data'`) when it reads the GraphQL URL, which avoids a circular dependency.

## What we learned, and what we'd do differently

- **Make the model cite or drop it.** Requiring a verbatim quote is a cheap, strong guard against memories the user never said.
- **Filter on the server, twice.** Putting the cutoff in the query and checking it again in code turned a privacy risk into a unit test.
- **Test the real event shape.** Our unit tests called the export logic directly. The live test showed the Lambda event carries `fieldName` at the top level, not where the TypeScript type says. Next time we would add one handler-level test from day one.

## How Inner meets the judging criteria

| Criterion (25 % each) | In Inner |
|---|---|
| Technical originality | Memories are kept only if Claude quotes you word for word. Talking to the past uses a server-side cutoff that also ignores edits made after the chosen date. |
| Execution | Live on Amplify Hosting, with owner-scoped data, tested export and delete, a deletion receipt, light and dark themes, and contrast checked. |
| Usefulness and impact | You can see, correct, export and delete everything Inner knows about you, and prove it is gone. |
| Creativity and story | Inner is a correspondence with yourself, and your past self answers as a dated letter in its own colour. |

## What it costs to run

- **Hosting and backend:** run on the AWS free tier. That covers Amplify Hosting, Cognito, AppSync, Lambda and DynamoDB on demand.
- **Claude:** the only variable cost. Each message makes two Anthropic API calls, one for the reply and one for the memories. Each user is capped at 50 messages a day.

[TODO: real cost per message and per month from the Anthropic console after the beta week. Do not estimate.]

## What testers said

[TODO: quotes from beta testers, with permission]

[TODO: number of testers and messages, only if measured]

## Try it

Live: <https://main.d2e4tk00uywuzp.amplifyapp.com> (accounts are created on request).
Code: [TODO: confirm the repository is public before linking]
