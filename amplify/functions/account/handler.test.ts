import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handler } from './handler';

// The event shape Amplify Gen 2 really sends (seen in production): fieldName at the top level, no `info`.
test('handler routes by the top-level fieldName Amplify sends', async () => {
  process.env.GRAPHQL_URL = 'https://example.invalid/graphql';
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    const field = ['listMemories', 'listMessages', 'listConversations'].find((f) => init.body.includes(f))!;
    const items = field === 'listMemories' ? [{ id: 'm1', owner: 'sub-1::me', text: 't', quote: 'q', createdAt: '2026-12-10T00:00:00Z' }] : [];
    return new Response(JSON.stringify({ data: { [field]: { items, nextToken: null } } }));
  }) as typeof fetch;
  try {
    const event = { typeName: 'Query', fieldName: 'exportMyData', arguments: {}, identity: { sub: 'sub-1' }, request: { headers: { authorization: 'token' } } };
    const out = await (handler as any)(event, {} as any, () => {});
    assert.equal(typeof out, 'object', 'a string would reach the browser double-encoded');
    assert.equal(out.memories[0].quote, 'q');
    await assert.rejects((handler as any)({ ...event, fieldName: 'nope' }, {}, () => {}), /Unknown field nope/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
