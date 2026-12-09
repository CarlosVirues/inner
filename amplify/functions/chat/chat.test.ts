import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { chat, parseHistory, validateMemories, type MessagesClient } from './chat';
import { consumeDailyQuota, DAILY_LIMIT } from './quota';

// Fake Anthropic client: the call with output_config is the extraction, the other is the reply.
function fakeClient(reply: string, extraction: string, extractionStop = 'end_turn', extractionFails = false) {
  const calls: any[] = [];
  const client = {
    messages: {
      create: async (params: any) => {
        calls.push(params);
        const isExtraction = Boolean(params.output_config);
        if (isExtraction && extractionFails) throw new Error('529 overloaded');
        return {
          stop_reason: isExtraction ? extractionStop : 'end_turn',
          content: [{ type: 'text', text: isExtraction ? extraction : reply }],
        };
      },
    },
  } as unknown as MessagesClient;
  return { client, calls };
}

const message = 'I want to run a marathon in May. My sister Ana keeps me going.';

test('returns the reply and memories whose quotes are in the message', async () => {
  const extraction = JSON.stringify({
    memories: [
      { text: 'You want to run a marathon in May.', quote: 'I want to run a marathon in May.' },
      { text: 'Your sister Ana supports you.', quote: 'My sister Ana keeps me going' },
      { text: 'Invented fact.', quote: 'I live in Paris' },
    ],
  });
  const { client, calls } = fakeClient('That sounds like a big goal.', extraction);
  const result = await chat(client, message, JSON.stringify([{ role: 'assistant', content: 'hi' }, { role: 'user', content: 'hello' }, { role: 'assistant', content: 'hey' }]));

  assert.equal(result.reply, 'That sounds like a big goal.');
  assert.deepEqual(result.memories.map((m) => m.quote), ['I want to run a marathon in May.', 'My sister Ana keeps me going']);
  assert.equal(calls.length, 2);
  const replyCall = calls.find((c) => !c.output_config);
  assert.equal(replyCall.model, 'claude-sonnet-5-5');
  assert.deepEqual(replyCall.messages.map((m: any) => m.role), ['user', 'assistant', 'user']);
  assert.equal(calls.find((c) => c.output_config).output_config.format.type, 'json_schema');
});

test('a malformed or truncated extraction keeps the reply and drops memories', async () => {
  for (const [extraction, stop] of [['not json', 'end_turn'], ['{"memories": [', 'max_tokens']]) {
    const { client } = fakeClient('ok', extraction, stop);
    assert.deepEqual(await chat(client, message, null), { reply: 'ok', memories: [] });
  }
  const { client } = fakeClient('still here', '', 'end_turn', true);
  assert.deepEqual(await chat(client, message, null), { reply: 'still here', memories: [] });
});

test('rejects empty and oversized messages before calling Claude', async () => {
  const { client, calls } = fakeClient('x', '{"memories":[]}');
  await assert.rejects(chat(client, '   ', null), /empty/);
  await assert.rejects(chat(client, 'a'.repeat(4001), null), /longer than/);
  assert.equal(calls.length, 0);
});

test('parseHistory keeps well-formed turns, starts with the user, caps at 20', () => {
  assert.deepEqual(parseHistory('"not an array"'), []);
  assert.deepEqual(parseHistory([{ role: 'system', content: 'x' }, { role: 'user', content: 5 }, { role: 'user', content: 'a' }]), [{ role: 'user', content: 'a' }]);
  const long = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
  const kept = parseHistory(long);
  assert.ok(kept.length <= 20 && kept[0].role === 'user');
});

test('validateMemories ignores anything that is not a list of text+quote', () => {
  assert.deepEqual(validateMemories(null, message), []);
  assert.deepEqual(validateMemories({ memories: [{ text: 'x' }] }, message), []);
});

test('daily quota: allows while under the limit, refuses with a clear error at the limit', async () => {
  const sent: any[] = [];
  const ok = { send: async (cmd: any) => { sent.push(cmd.input); return {}; } };
  await consumeDailyQuota(ok as any, 'usage', 'user-1', new Date('2026-12-09T10:00:00Z'));
  assert.equal(sent[0].Key.pk.S, 'user-1#2026-12-09');
  assert.equal(sent[0].ExpressionAttributeValues[':limit'].N, String(DAILY_LIMIT));

  const full = { send: async () => { throw new ConditionalCheckFailedException({ message: 'no', $metadata: {} }); } };
  await assert.rejects(consumeDailyQuota(full as any, 'usage', 'user-1'), /Daily limit of 50/);
});
