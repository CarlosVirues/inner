import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chat, type MessagesClient } from './chat';
import { loadPastContext, type Gql } from './past';
import { endOfDayUtc, resolveAsOf } from './time';

function fakeClient() {
  const calls: any[] = [];
  const client = {
    messages: {
      create: async (params: any) => {
        calls.push(params);
        return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'I was nervous about the race.' }] };
      },
    },
  } as unknown as MessagesClient;
  return { client, calls };
}

// Fake AppSync that ignores the filter, to prove the cutoff also holds in our own code.
function fakeGql(memories: any[], messages: any[]) {
  const variables: any[] = [];
  const gql: Gql = async (query, vars) => {
    variables.push(vars);
    return query.includes('listMemories')
      ? { listMemories: { items: memories, nextToken: null } }
      : { listMessages: { items: messages, nextToken: null } };
  };
  return { gql, variables };
}

const cutoff = endOfDayUtc('2026-03-10', 'America/Guayaquil'); // 2026-03-11T04:59:59.999Z

test('nothing created after the chosen day reaches the prompt', async () => {
  const { gql, variables } = fakeGql(
    [
      { text: 'You signed up for a marathon.', quote: 'I signed up', createdAt: '2026-03-02T15:00:00.000Z' },
      { text: 'AFTER-MEMORY', quote: 'later', createdAt: '2026-03-11T05:00:00.000Z' },
      { text: 'EDITED-LATER: you ran it in 4 hours', quote: 'I hope to finish it', createdAt: '2026-03-03T15:00:00.000Z', updatedAt: '2026-06-01T10:00:00.000Z' },
    ],
    [
      { role: 'user', content: 'I signed up for the May marathon', createdAt: '2026-03-02T15:00:00.000Z' },
      { role: 'assistant', content: 'INNER-REPLY', createdAt: '2026-03-02T15:00:01.000Z' },
      { role: 'user', content: 'late at night in Quito, still the 10th', createdAt: '2026-03-11T04:30:00.000Z' },
      { role: 'user', content: 'AFTER-MESSAGE', createdAt: '2026-03-12T10:00:00.000Z' },
    ],
  );
  const past = await loadPastContext(gql, '2026-03-10', cutoff);
  assert.ok(variables.every((v) => v.cutoff === cutoff), 'the query itself filters by the cutoff');

  const { client, calls } = fakeClient();
  const history = JSON.stringify([{ role: 'user', content: 'TODAY-HISTORY' }]);
  const result = await chat(client, 'How did you feel about running?', history, past);

  const prompt = JSON.stringify(calls);
  assert.ok(prompt.includes('I signed up for the May marathon'));
  assert.ok(prompt.includes('late at night in Quito, still the 10th'), 'end of day is in the user time zone');
  assert.ok(prompt.includes('I hope to finish it'), 'an edited memory keeps its original quote');
  for (const later of ['EDITED-LATER', 'AFTER-MEMORY', 'AFTER-MESSAGE', 'TODAY-HISTORY', 'INNER-REPLY']) assert.ok(!prompt.includes(later), `${later} leaked`);
  assert.equal(result.reply, 'I was nervous about the race.');
});

test('past mode extracts no new memories', async () => {
  const { client, calls } = fakeClient();
  const past = { date: '2026-03-10', memories: [], messages: [{ content: 'I want to run', createdAt: '2026-03-01T00:00:00.000Z' }] };
  const result = await chat(client, 'I just got a new job', null, past);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].output_config, undefined);
  assert.deepEqual(result.memories, []);
});

test('a day with nothing before it says so and does not call Claude', async () => {
  const { client, calls } = fakeClient();
  const result = await chat(client, 'Who were you?', null, { date: '2020-01-01', memories: [], messages: [] });
  assert.equal(calls.length, 0);
  assert.match(result.reply, /nothing from you up to 2020-01-01/);
});

test('the past starts at the end of the day in the user time zone', () => {
  const now = new Date('2026-03-11T02:00:00Z'); // still the 10th in Guayaquil, already the 11th in Tokyo
  assert.equal(resolveAsOf('2026-03-10', 'America/Guayaquil', now), null, 'today is not the past');
  assert.deepEqual(resolveAsOf('2026-03-10', 'Asia/Tokyo', now), { date: '2026-03-10', cutoff: '2026-03-10T14:59:59.999Z' });
  assert.equal(resolveAsOf('2026-03-12', 'Asia/Tokyo', now), null, 'a future date talks to you now');
  assert.equal(endOfDayUtc('2026-03-08', 'America/New_York'), '2026-03-09T03:59:59.999Z', 'DST start');
  assert.equal(endOfDayUtc('2026-11-01', 'America/New_York'), '2026-11-02T04:59:59.999Z', 'DST end');
  assert.throws(() => resolveAsOf('2026-03-10', 'Mars/Olympus', now), /Unknown time zone/);
  assert.throws(() => resolveAsOf('10/03/2026', 'UTC', now), /asOf must be a date/);
});
