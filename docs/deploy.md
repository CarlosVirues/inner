# Deploying Inner to AWS Amplify Hosting

These are the one-time steps to put Inner online. They are done in the AWS web console, because they need an AWS account owner. Nothing here requires copying access keys anywhere.

Time: about 20 minutes (most of it is the first build).

## 1. AWS account (skip if you already have one)

1. Go to <https://aws.amazon.com/free/> and click **Create a free account**.
2. Use an email you control, choose the **Free** plan when asked, add a card (required for identity; the free plan does not charge), verify the phone.
3. Sign in to the console as the root user, then turn on MFA: top-right account menu → **Security credentials** → **Assign MFA device**.
4. Set a spending alert: search **Budgets** → **Create budget** → **Zero spend budget** (or a $10 monthly budget) → your email → **Create**.

## 2. Pick the region

In the top-right region menu choose **US East (N. Virginia) us-east-1**. Keep the same region for everything.

## 3. Connect the repository in Amplify

1. Search **Amplify** in the console and open **AWS Amplify**.
2. Click **Create new app** (or **Deploy an app**).
3. Choose **GitHub** → **Next**. A GitHub window opens: sign in as `CarlosVirues`, and when asked which repositories Amplify may access choose **Only select repositories** → `inner` → **Install & Authorize**.
4. Back in Amplify: repository **CarlosVirues/inner**, branch **main** → **Next**.
5. App settings:
   - App name: `inner`.
   - Build settings: Amplify detects `amplify.yml` from the repository. Leave it as is.
   - Service role: choose **Create and use a new service role** (Gen 2 backends need it to deploy).
6. **Next** → **Save and deploy**.

## 4. Check the deploy

1. Wait for the build to show **Deployed** (5–10 minutes the first time; it goes through *Provision → Build → Deploy*).
2. Open the domain Amplify shows, of the form `https://main.<app-id>.amplifyapp.com`. You should see **Inner — Talk to yourself.**
3. Copy that URL into the README and the hackathon submission.

If the page is blank, open the build log in Amplify and check the *Frontend* step; `baseDirectory` in `amplify.yml` must be `dist`.

## 5. Add the Anthropic API key (secret)

Inner calls Claude through the Anthropic API directly (not Amazon Bedrock), so the backend needs one secret. Do this **before** the first deploy that includes `amplify/functions/chat`, or that build fails.

1. Get the key from 1Password: vault **Epifania - PITs**, item **nirea Antrophic** (spelled that way), field `credential`. Reference: `op://Epifania - PITs/aydq4layffhc7qympgif34ohdy/credential`. Read it with `op read` straight into the console field; never paste it into a file, a chat or a log. The older item **Nirea - Anthropic** holds a revoked key; do not use it.
2. In the Amplify console open the app → **Hosting → Secrets → Manage secrets**.
3. **Add new**: key `ANTHROPIC_API_KEY`, value = the key, scoped to branch **main** (or "all branches") → **Submit**.
4. Redeploy: **Hosting → Deployments → Redeploy this version** (or push to `main`).

Amplify stores the value in AWS Systems Manager Parameter Store as an encrypted parameter, and the function reads it at runtime. Never put the key in the repository, in `amplify.yml` or in an environment variable in plain text. To rotate it, edit the same secret and redeploy.

## 6. Check sign-in and Claude

1. Sign-up is closed (each message spends Anthropic credits), so create the user yourself: Amplify app → **main → Authentication** (or Amazon Cognito → User pools → the `amplify` pool) → **Users → Create user** → email you can read, **Send an email invitation** → **Create user**.
2. Open the live URL → **Sign in** with that email and the temporary password from the invitation → set a new password.
3. Write a message in the textarea → **Send**. Claude's reply appears below it within a few seconds.
4. If you see an error, open **Monitoring → Logs** (or CloudWatch → log group `/aws/lambda/…chat…`) for the function's error.

## After this

Every push to `main` redeploys automatically.
