import { defineFunction, secret } from '@aws-amplify/backend';

export const chat = defineFunction({
  name: 'chat',
  entry: './handler.ts',
  timeoutSeconds: 60,
  runtime: 22,
  // Lives in the data stack because it reads the GraphQL URL; a separate stack would form a dependency cycle.
  resourceGroupName: 'data',
  environment: {
    ANTHROPIC_API_KEY: secret('ANTHROPIC_API_KEY'),
  },
});
