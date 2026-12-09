export type PastMemory = { text: string; quote: string; createdAt: string };
export type PastMessage = { content: string; createdAt: string; role?: string | null };
export type PastContext = { date: string; memories: PastMemory[]; messages: PastMessage[] };
export type Gql = (query: string, variables: Record<string, unknown>) => Promise<any>;

const MAX_ITEMS = 200;

const MEMORIES = `query ($cutoff: String!, $nextToken: String) {
  listMemories(filter: { createdAt: { le: $cutoff } }, limit: 1000, nextToken: $nextToken) { items { text quote createdAt } nextToken }
}`;
const MESSAGES = `query ($cutoff: String!, $nextToken: String) {
  listMessages(filter: { createdAt: { le: $cutoff } }, limit: 1000, nextToken: $nextToken) { items { role content createdAt } nextToken }
}`;

async function listUpTo<T extends { createdAt: string }>(gql: Gql, query: string, field: string, cutoff: string): Promise<T[]> {
  const all: T[] = [];
  let nextToken: string | null = null;
  do {
    const page: { items: T[]; nextToken: string | null } = (await gql(query, { cutoff, nextToken }))[field];
    all.push(...page.items);
    nextToken = page.nextToken;
  } while (nextToken);
  // The query already filters; filtering again here guarantees nothing after the cutoff reaches the prompt.
  return all
    .filter((item) => item.createdAt <= cutoff)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-MAX_ITEMS);
}

// Reads with the user's own token, so owner-based authorization still decides what is visible.
export async function loadPastContext(gql: Gql, date: string, cutoff: string): Promise<PastContext> {
  const [memories, messages] = await Promise.all([
    listUpTo<PastMemory>(gql, MEMORIES, 'listMemories', cutoff),
    listUpTo<PastMessage>(gql, MESSAGES, 'listMessages', cutoff),
  ]);
  // Only the user's own words speak for their past self, not Inner's replies.
  return { date, memories, messages: messages.filter((m) => m.role === 'user').map(({ content, createdAt }) => ({ content, createdAt })) };
}

export function appSyncGql(url: string, authorization: string): Gql {
  return async (query, variables) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await response.json()) as { data?: any; errors?: { message: string }[] };
    if (!response.ok || body.errors?.length) throw new Error(`Could not read your past: ${body.errors?.map((e) => e.message).join('; ') ?? response.status}`);
    return body.data;
  };
}
