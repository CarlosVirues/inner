import { DeleteItemCommand, type DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { Gql } from '../chat/past';

const DELETE_BATCH = 25;

type Item = { id: string; owner?: string | null; [field: string]: unknown };

// Children first, so a half-finished delete never leaves a memory pointing at a missing message.
const MODELS = [
  { key: 'memories', list: 'listMemories', del: 'deleteMemory', fields: 'id owner text quote sourceMessageId createdAt updatedAt' },
  { key: 'messages', list: 'listMessages', del: 'deleteMessage', fields: 'id owner conversationId role content createdAt' },
  { key: 'conversations', list: 'listConversations', del: 'deleteConversation', fields: 'id owner title createdAt updatedAt' },
] as const;
type ModelKey = (typeof MODELS)[number]['key'];

// Amplify stores owner as "<sub>::<username>"; AppSync already enforces it, this is a second check.
const ownedBy = (userId: string) => (item: Item) => item.owner?.split('::')[0] === userId;

async function listOwned(gql: Gql, model: (typeof MODELS)[number], userId: string): Promise<Item[]> {
  const query = `query ($nextToken: String) { ${model.list}(limit: 1000, nextToken: $nextToken) { items { ${model.fields} } nextToken } }`;
  const all: Item[] = [];
  let nextToken: string | null = null;
  do {
    const page: { items: Item[]; nextToken: string | null } = (await gql(query, { nextToken }))[model.list];
    all.push(...page.items);
    nextToken = page.nextToken;
  } while (nextToken);
  return all.filter(ownedBy(userId));
}

export async function exportData(gql: Gql, userId: string, now = new Date()) {
  const result: Record<string, unknown> = { exportedAt: now.toISOString() };
  for (const model of MODELS) {
    result[model.key] = (await listOwned(gql, model, userId)).map(({ owner: _owner, ...rest }) => rest);
  }
  return result;
}

// The quota table keys are "<sub>#<UTC day>" and expire after 2 days, so at most these days can exist.
function usageKeys(userId: string, now: Date) {
  return [-2, -1, 0, 1].map((d) => `${userId}#${new Date(now.getTime() + d * 86400000).toISOString().slice(0, 10)}`);
}

export type DeleteReceipt = Record<ModelKey, number> & { usageCounters: number; deletedAt: string };
// Deletes the sign-in account. It runs in the same call as the counter reset, so the reset can never be reused to dodge the daily limit.
export type DeleteAccount = () => Promise<void>;

// Idempotent: if anything fails midway, the same call deletes what is left. It only reports done after re-reading 0 items.
export async function deleteEverything(gql: Gql, ddb: Pick<DynamoDBClient, 'send'>, table: string, userId: string, deleteAccount: DeleteAccount, now = new Date()): Promise<DeleteReceipt> {
  const counts = { memories: 0, messages: 0, conversations: 0 };
  for (const model of MODELS) {
    const mutation = `mutation ($id: ID!) { ${model.del}(input: { id: $id }) { id } }`;
    const items = await listOwned(gql, model, userId);
    // 25 at a time: fast enough for thousands of items inside AppSync's 30 s limit without flooding it.
    // shortcut: an account far larger than that can time out; each retry still continues from where it stopped. Move to a queue if users get that big.
    for (let i = 0; i < items.length; i += DELETE_BATCH) {
      await Promise.all(items.slice(i, i + DELETE_BATCH).map((item) => gql(mutation, { id: item.id })));
      counts[model.key] += Math.min(DELETE_BATCH, items.length - i);
    }
  }
  let usageCounters = 0;
  for (const key of usageKeys(userId, now)) {
    const out = await ddb.send(new DeleteItemCommand({ TableName: table, Key: { pk: { S: key } }, ReturnValues: 'ALL_OLD' }));
    if (out.Attributes) usageCounters++;
  }
  for (const model of MODELS) {
    const left = (await listOwned(gql, model, userId)).length;
    if (left) throw new Error(`${left} ${model.key} could not be deleted. Nothing else was kept; try again.`);
  }
  await deleteAccount();
  return { ...counts, usageCounters, deletedAt: now.toISOString() };
}
