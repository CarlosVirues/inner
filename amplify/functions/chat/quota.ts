import { ConditionalCheckFailedException, UpdateItemCommand, type DynamoDBClient } from '@aws-sdk/client-dynamodb';

export const DAILY_LIMIT = 50;

// Atomic per-user, per-UTC-day counter; the condition makes the 51st call fail without a race.
export async function consumeDailyQuota(ddb: Pick<DynamoDBClient, 'send'>, table: string, userId: string, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  try {
    await ddb.send(
      new UpdateItemCommand({
        TableName: table,
        Key: { pk: { S: `${userId}#${day}` } },
        UpdateExpression: 'ADD #c :one SET expiresAt = :exp',
        ConditionExpression: 'attribute_not_exists(#c) OR #c < :limit',
        ExpressionAttributeNames: { '#c': 'count' },
        ExpressionAttributeValues: {
          ':one': { N: '1' },
          ':limit': { N: String(DAILY_LIMIT) },
          ':exp': { N: String(Math.floor(now.getTime() / 1000) + 2 * 86400) },
        },
      }),
    );
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) throw new Error(`Daily limit of ${DAILY_LIMIT} messages reached. Try again tomorrow.`);
    throw error;
  }
}
