import { AdminDeleteUserCommand, CognitoIdentityProviderClient, UserNotFoundException } from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { AppSyncIdentityCognito, AppSyncResolverHandler } from 'aws-lambda';
import { appSyncGql } from '../chat/past';
import { deleteEverything, exportData } from './account';

const ddb = new DynamoDBClient();
const cognito = new CognitoIdentityProviderClient();

// Reads and deletes through AppSync with the caller's own token, so owner-based authorization still applies.
export const handler: AppSyncResolverHandler<Record<string, never>, unknown> = async (event) => {
  const identity = event.identity as AppSyncIdentityCognito | null;
  const userId = identity?.sub;
  if (!identity || !userId) throw new Error('Not signed in.');
  const gql = appSyncGql(process.env.GRAPHQL_URL!, event.request.headers.authorization!);
  // Amplify Gen 2 sends fieldName at the top level of the event, not under info as the aws-lambda type says.
  const fieldName = (event as { fieldName?: string }).fieldName ?? event.info?.fieldName;
  // Return the object: AppSync serializes AWSJSON itself, so a string here arrives double-encoded.
  if (fieldName === 'exportMyData') return exportData(gql, userId);
  if (fieldName === 'deleteMyData') {
    const deleteAccount = async () => {
      try {
        await cognito.send(new AdminDeleteUserCommand({ UserPoolId: process.env.USER_POOL_ID!, Username: identity.username }));
      } catch (error) {
        if (!(error instanceof UserNotFoundException)) throw error; // already gone: a retry is fine
      }
    };
    return deleteEverything(gql, ddb, process.env.USAGE_TABLE!, userId, deleteAccount);
  }
  throw new Error(`Unknown field ${fieldName}`);
};
