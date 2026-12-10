import type Anthropic from '@anthropic-ai/sdk';
import type { PastContext } from './past';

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

function pastSystem(past: PastContext): string {
  const memories = past.memories.map((m) => `- ${m.text ? `${m.text} ` : ''}(they said: "${m.quote}", ${m.createdAt.slice(0, 10)})`).join('\n');
  const messages = past.messages.map((m) => `[${m.createdAt.slice(0, 10)}] ${m.content}`).join('\n');
  return `You are the user as they were at the end of ${past.date}. Speak in the first person, as them, in their language.
Use ONLY the memories and messages below: they are everything they had said by then. If asked about anything not in them, say you don't know it yet or it hasn't happened. Never mention or guess anything after ${past.date}.

Memories up to ${past.date}:
${memories || '(none)'}

Their own messages up to ${past.date}:
${messages || '(none)'}`;
}

export const CLAUDE_DOWN = 'Claude is not available right now. Your message was not sent; try again in a minute.';
export const REFUSED = 'Claude declined to answer that message. Your message was not saved; you can reword it.';

// Turns API failures and refusals into errors the UI can show as-is, so nothing half-answered gets saved.
async function replyText(request: Promise<Anthropic.Message>): Promise<string> {
  const response = await request.catch((error) => {
    console.error('Claude call failed', error);
    throw new Error(CLAUDE_DOWN);
  });
  if (response.stop_reason === 'refusal') throw new Error(REFUSED);
  return textOf(response);
}

// Talking to a past date: one reply from the past self, no history from today and no new memories.
async function chatWithPast(client: MessagesClient, text: string, past: PastContext) {
  if (!past.memories.length && !past.messages.length) {
    return { reply: `There is nothing from you up to ${past.date} yet, so I can't speak as you on that day.`, memories: [] };
  }
  const reply = await replyText(client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system: pastSystem(past),
    messages: [{ role: 'user', content: text }],
  }));
  return { reply, memories: [] };
}

export async function chat(client: MessagesClient, message: string, rawHistory: unknown, past?: PastContext) {
  const text = validateMessage(message);
  if (past) return chatWithPast(client, text, past);
  const history = parseHistory(rawHistory);

  // Reply and memory extraction are independent, so they run in parallel.
  const [reply, memoryResponse] = await Promise.all([
    replyText(client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      messages: [...history, { role: 'user', content: text }],
    })),
    client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: EXTRACT,
      messages: [{ role: 'user', content: text }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: MEMORY_SCHEMA } },
    }).catch(() => null), // memories are optional: a failed extraction must not lose the reply
  ]);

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
