import Anthropic from '@anthropic-ai/sdk';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { AppSyncIdentityCognito } from 'aws-lambda';
import type { Schema } from '../../data/resource';
import { env } from '$amplify/env/chat';
import { chat, validateMessage } from './chat';
import { appSyncGql, loadPastContext } from './past';
import { consumeDailyQuota } from './quota';
import { resolveAsOf } from './time';

const ddb = new DynamoDBClient();

export const handler: Schema['chat']['functionHandler'] = async (event) => {
  const userId = (event.identity as AppSyncIdentityCognito | null)?.sub;
  if (!userId) throw new Error('Not signed in.');
  const { message, history, asOf, timeZone } = event.arguments;
  validateMessage(message); // invalid input must not spend the daily quota
  const pastDay = resolveAsOf(asOf, timeZone);
  await consumeDailyQuota(ddb, process.env.USAGE_TABLE!, userId);
  const past = pastDay
    ? await loadPastContext(appSyncGql(process.env.GRAPHQL_URL!, event.request.headers.authorization!), pastDay.date, pastDay.cutoff)
    : undefined;
  return chat(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), message, history, past);
};
