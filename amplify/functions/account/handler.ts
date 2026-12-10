import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { AppSyncIdentityCognito, AppSyncResolverHandler } from 'aws-lambda';
import { appSyncGql } from '../chat/past';
import { deleteEverything, exportData } from './account';

const ddb = new DynamoDBClient();

// Reads and deletes through AppSync with the caller's own token, so owner-based authorization still applies.
export const handler: AppSyncResolverHandler<Record<string, never>, unknown> = async (event) => {
  const userId = (event.identity as AppSyncIdentityCognito | null)?.sub;
  if (!userId) throw new Error('Not signed in.');
  const gql = appSyncGql(process.env.GRAPHQL_URL!, event.request.headers.authorization!);
  if (event.info.fieldName === 'exportMyData') return JSON.stringify(await exportData(gql, userId));
  if (event.info.fieldName === 'deleteMyData') return deleteEverything(gql, ddb, process.env.USAGE_TABLE!, userId);
  throw new Error(`Unknown field ${event.info.fieldName}`);
};
