import type Anthropic from '@anthropic-ai/sdk';

export const MODEL = 'claude-sonnet-5-5';
export const MAX_MESSAGE_CHARS = 4000;
const MAX_HISTORY = 20;
const MAX_MEMORIES = 10;

type Turn = { role: 'user' | 'assistant'; content: string };
export type MemoryDraft = { text: string; quote: string };
// Only the slice of the SDK client we call, so tests can pass a fake.
export type MessagesClient = { messages: Pick<Anthropic['messages'], 'create'> };

const SYSTEM = `You are Inner, a quiet companion for someone talking to themselves.
Reply briefly and warmly, in the user's language. Reflect their own words back; do not lecture or diagnose.`;

const EXTRACT = `Extract durable facts the user states about themselves in their message: goals, plans, feelings, preferences, people and events in their life.
Each memory has "text" (one short sentence in the user's language, written about "you") and "quote" (an exact, verbatim substring of the message that supports it).
Return an empty list when the message holds nothing worth remembering.`;

const MEMORY_SCHEMA = {
  type: 'object',
  properties: {
    memories: {
      type: 'array',
      items: {
        type: 'object',
        properties: { text: { type: 'string' }, quote: { type: 'string' } },
        required: ['text', 'quote'],
        additionalProperties: false,
      },
    },
  },
  required: ['memories'],
  additionalProperties: false,
};

// history comes from the client (AWSJSON: a string or already parsed); keep only well-formed turns.
export function parseHistory(raw: unknown): Turn[] {
  const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!Array.isArray(value)) return [];
  const turns = value
    .filter((t): t is Turn => (t?.role === 'user' || t?.role === 'assistant') && typeof t.content === 'string' && t.content.trim() !== '')
    .map((t) => ({ role: t.role, content: t.content.slice(0, MAX_MESSAGE_CHARS) }))
    .slice(-MAX_HISTORY);
  while (turns[0]?.role === 'assistant') turns.shift();
  return turns;
}

// A memory is kept only if its quote really is in the user's message: the citation must be checkable.
export function validateMemories(raw: unknown, message: string): MemoryDraft[] {
  const list = (raw as { memories?: unknown })?.memories;
  if (!Array.isArray(list)) return [];
  return list
    .filter((m): m is MemoryDraft => typeof m?.text === 'string' && typeof m?.quote === 'string')
    .map((m) => ({ text: m.text.trim().slice(0, 500), quote: m.quote.trim() }))
    .filter((m) => m.text && m.quote && message.includes(m.quote))
    .slice(0, MAX_MEMORIES);
}

function textOf(response: Anthropic.Message): string {
  return response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
}

export function validateMessage(message: string): string {
  const text = message.trim();
  if (!text) throw new Error('Message is empty.');
  if (text.length > MAX_MESSAGE_CHARS) throw new Error(`Message is longer than ${MAX_MESSAGE_CHARS} characters.`);
  return text;
}

export async function chat(client: MessagesClient, message: string, rawHistory: unknown) {
  const text = validateMessage(message);
  const history = parseHistory(rawHistory);

  // Reply and memory extraction are independent, so they run in parallel.
  const [replyResponse, memoryResponse] = await Promise.all([
    client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      messages: [...history, { role: 'user', content: text }],
    }),
    client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: EXTRACT,
      messages: [{ role: 'user', content: text }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: MEMORY_SCHEMA } },
    }).catch(() => null), // memories are optional: a failed extraction must not lose the reply
  ]);

  const reply = replyResponse.stop_reason === 'refusal' ? 'Claude declined to answer that message.' : textOf(replyResponse);
  let memories: MemoryDraft[] = [];
  if (memoryResponse?.stop_reason === 'end_turn') {
    try {
      memories = validateMemories(JSON.parse(textOf(memoryResponse)), text);
    } catch {
      memories = []; // a malformed extraction must never cost the user their reply
    }
  }
  return { reply, memories };
}
