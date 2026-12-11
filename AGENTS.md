# Inner — notes for coding agents

## Verify before every PR

```sh
npm test && npx oxlint && npm run build
```

`npm run build` needs an `amplify_outputs.json` (gitignored). Without the cloud sandbox, `echo '{"version":"1.4"}' > amplify_outputs.json` is enough for a type and bundle check; delete it afterwards.

## Review with Codex (rule from Carlos, 2026-12-11)

Every PR is reviewed by Codex, a different agent from the one that built it.

1. Run `codex review --base main` with the clara.chambers@acuga.org Codex account first.
2. If Codex answers with a usage limit (the 5-hour quota), switch to the carlos@contentders.co account and run the review again. If both are at their limit, wait for the quota to renew and tell the coordinating session.
3. Merge only after the Codex review has finished with no blocking findings. Never chain the merge onto the review command.
4. Never buy or top up credits.

After a merge, Amplify deploys `main` (about 4 minutes); check the live site before calling it done: <https://main.d2e4tk00uywuzp.amplifyapp.com>. Live tests use throwaway accounts only.
