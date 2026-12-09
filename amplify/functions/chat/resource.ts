import { defineFunction, secret } from '@aws-amplify/backend';

export const chat = defineFunction({
  name: 'chat',
  entry: './handler.ts',
  timeoutSeconds: 60,
  runtime: 22,
  environment: {
    ANTHROPIC_API_KEY: secret('ANTHROPIC_API_KEY'),
  },
});
