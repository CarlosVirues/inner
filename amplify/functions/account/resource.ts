import { defineFunction } from '@aws-amplify/backend';

export const account = defineFunction({
  name: 'account',
  entry: './handler.ts',
  timeoutSeconds: 60,
  runtime: 22,
  // Same stack as chat and the usage table: it reads the GraphQL URL, so a separate stack would form a cycle.
  resourceGroupName: 'data',
});
