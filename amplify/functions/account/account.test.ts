import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chat, CLAUDE_DOWN, REFUSED, type MessagesClient } from '../chat/chat';
import type { Gql } from '../chat/past';
import { deleteEverything, exportData } from './account';

const ME = 'sub-me';
const OTHER = 'sub-other';

// In-memory AppSync. It returns other owners' rows too, to prove our own owner check;
// failDeletesAfter makes the Nth delete throw, like a dropped connection.
function fakeStore(failDeletesAfter = Infinity) {
  const rows: Record<string, any[]> = {
    listMemories: [
      { id: 'mem1', owner: `${ME}::me@x.com`, text: 'Runs marathons', quote: 'I run', sourceMessageId: 'msg1', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'mem-other', owner: `${OTHER}::o@x.com`, text: 'OTHER-MEMORY', quote: 'x', sourceMessageId: 'msg-other', createdAt: '2026-01-01T00:00:00Z' },
    ],
    listMessages: [
      { id: 'msg1', owner: `${ME}::me@x.com`, conversationId: 'c1', role: 'user', content: 'I run', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'msg2', owner: `${ME}::me@x.com`, conversationId: 'c1', role: 'assistant', content: 'Nice', createdAt: '2026-01-01T00:00:01Z' },
      { id: 'msg-other', owner: `${OTHER}::o@x.com`, conversationId: 'c-other', role: 'user', content: 'OTHER-MESSAGE', createdAt: '2026-01-01T00:00:00Z' },
    ],
    listConversations: [
      { id: 'c1', owner: `${ME}::me@x.com`, title: 'Running', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'c-other', owner: `${OTHER}::o@x.com`, title: 'OTHER-CONVERSATION', createdAt: '2026-01-01T00:00:00Z' },
    ],
  };
  const lists: Record<string, string> = { deleteMemory: 'listMemories', deleteMessage: 'listMessages', deleteConversation: 'listConversations' };
  let deletes = 0;
  const gql: Gql = async (query, vars) => {
    const del = Object.keys(lists).find((m) => query.includes(`${m}(`));
    if (del) {
      if (deletes >= failDeletesAfter) throw new Error('Network error');
      deletes++;
      rows[lists[del]] = rows[lists[del]].filter((r) => r.id !== vars.id);
      return { [del]: { id: vars.id } };
    }
    const list = Object.keys(rows).find((l) => query.includes(`${l}(`))!;
    return { [list]: { items: [...rows[list]], nextToken: null } };
  };
  const mine = () => Object.values(rows).flat().filter((r) => r.owner.startsWith(`${ME}::`)).length;
  return { gql, rows, mine };
}

function fakeDdb() {
  const keys = new Set([`${ME}#2026-03-10`, `${OTHER}#2026-03-10`]);
  return {
    keys,
    ddb: { send: async (cmd: any) => {
      const key = cmd.input.Key.pk.S;
      const had = keys.delete(key);
      return { Attributes: had ? { pk: { S: key } } : undefined };
    } } as any,
  };
}

const now = new Date('2026-03-10T12:00:00Z');
const noAccount = async () => {};

test('export contains only the owner data, with quotes and dates', async () => {
  const { gql } = fakeStore();
  const data: any = await exportData(gql, ME, now);
  const text = JSON.stringify(data);
  assert.equal(data.exportedAt, now.toISOString());
  assert.deepEqual([data.conversations.length, data.messages.length, data.memories.length], [1, 2, 1]);
  assert.equal(data.memories[0].quote, 'I run');
  assert.equal(data.memories[0].createdAt, '2026-01-01T00:00:00Z');
  assert.ok(!text.includes('OTHER-'), 'another user data leaked into the export');
  assert.ok(!text.includes('owner'), 'internal owner field is not exported');
});

test('delete everything leaves 0 items when read again, and only touches the owner', async () => {
  const { gql, mine, rows } = fakeStore();
  const { ddb, keys } = fakeDdb();
  let accountDeleted = false;
  const receipt = await deleteEverything(gql, ddb, 'usage', ME, async () => { accountDeleted = true; }, now);
  assert.ok(accountDeleted, 'the sign-in account goes in the same call as the counters');
  assert.deepEqual(receipt, { memories: 1, messages: 2, conversations: 1, usageCounters: 1, deletedAt: now.toISOString() });
  assert.equal(mine(), 0);
  assert.equal(Object.values(rows).flat().length, 3, 'the other user keeps everything');
  assert.deepEqual([...keys], [`${OTHER}#2026-03-10`]);
  const again: any = await exportData(gql, ME, now);
  assert.deepEqual([again.conversations, again.messages, again.memories], [[], [], []]);
});

test('a delete that fails midway can be retried and finishes the job', async () => {
  const store = fakeStore(2);
  const { ddb } = fakeDdb();
  await assert.rejects(deleteEverything(store.gql, ddb, 'usage', ME, noAccount, now), /Network error/);
  assert.equal(store.mine(), 2, 'partially deleted');

  const retry = fakeStore(); // same rows, working connection
  Object.assign(retry.rows, store.rows);
  const receipt = await deleteEverything(retry.gql, ddb, 'usage', ME, noAccount, now);
  assert.equal(receipt.memories + receipt.messages + receipt.conversations, 2);
  assert.equal(retry.mine(), 0);
});

test('a large account is deleted in batches and fully', async () => {
  const store = fakeStore();
  store.rows.listMemories.push(...Array.from({ length: 120 }, (_, i) => ({ id: `bulk${i}`, owner: `${ME}::me@x.com`, text: 't', quote: 'q', sourceMessageId: 'msg1', createdAt: '2026-01-02T00:00:00Z' })));
  const receipt = await deleteEverything(store.gql, fakeDdb().ddb, 'usage', ME, noAccount, now);
  assert.equal(receipt.memories, 121);
  assert.equal(store.mine(), 0);
});

test('a delete that leaves anything behind is reported, not called done', async () => {
  const { gql } = fakeStore();
  const stubborn: Gql = async (query, vars) => (query.includes('deleteMessage(') ? { deleteMessage: { id: vars.id } } : gql(query, vars));
  let accountDeleted = false;
  await assert.rejects(deleteEverything(stubborn, fakeDdb().ddb, 'usage', ME, async () => { accountDeleted = true; }, now), /2 messages could not be deleted/);
  assert.ok(!accountDeleted, 'the account stays until the data is really gone, so the user can retry');
});

test('Claude down or refusing gives a clear error instead of a reply', async () => {
  const failing = { messages: { create: async (p: any) => { if (p.output_config) return { stop_reason: 'end_turn', content: [] }; throw new Error('529 overloaded'); } } } as unknown as MessagesClient;
  await assert.rejects(chat(failing, 'hello', null), { message: CLAUDE_DOWN });
  const refusing = { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } as unknown as MessagesClient;
  await assert.rejects(chat(refusing, 'hello', null), { message: REFUSED });
  await assert.rejects(chat(refusing, 'hello', null, { date: '2026-01-01', memories: [], messages: [{ content: 'x', createdAt: '2026-01-01T00:00:00Z' }] }), { message: REFUSED });
});
