import Anthropic from '@anthropic-ai/sdk';
import type { Schema } from '../../data/resource';
import { env } from '$amplify/env/chat';

const MAX_MESSAGE_CHARS = 4000;

export const handler: Schema['chat']['functionHandler'] = async (event) => {
  const message = event.arguments.message.trim();
  if (!message) throw new Error('Message is empty.');
  if (message.length > MAX_MESSAGE_CHARS) throw new Error(`Message is longer than ${MAX_MESSAGE_CHARS} characters.`);

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const response = await client.messages.create({
    model: 'claude-sonnet-5-5',
    max_tokens: 2000,
    messages: [{ role: 'user', content: message }],
  });

  if (response.stop_reason === 'refusal') return 'Claude declined to answer that message.';
  return response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
};
