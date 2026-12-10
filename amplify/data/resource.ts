import { a, defineData, type ClientSchema } from '@aws-amplify/backend';
import { account } from '../functions/account/resource';
import { chat } from '../functions/chat/resource';

const schema = a.schema({
  Conversation: a
    .model({
      title: a.string(),
      messages: a.hasMany('Message', 'conversationId'),
    })
    .authorization((allow) => [allow.owner()]),

  Message: a
    .model({
      conversationId: a.id().required(),
      conversation: a.belongsTo('Conversation', 'conversationId'),
      role: a.enum(['user', 'assistant']),
      content: a.string().required(),
      memories: a.hasMany('Memory', 'sourceMessageId'),
    })
    .authorization((allow) => [allow.owner()]),

  // A memory always cites the user message it came from; the owner can edit its text or delete it.
  Memory: a
    .model({
      text: a.string().required(),
      quote: a.string().required(),
      sourceMessageId: a.id().required(),
      sourceMessage: a.belongsTo('Message', 'sourceMessageId'),
    })
    .authorization((allow) => [allow.owner()]),

  MemoryDraft: a.customType({
    text: a.string().required(),
    quote: a.string().required(),
  }),

  ChatReply: a.customType({
    reply: a.string().required(),
    memories: a.ref('MemoryDraft').required().array().required(),
  }),

  chat: a
    .mutation()
    .arguments({ message: a.string().required(), history: a.json(), asOf: a.string(), timeZone: a.string() })
    .returns(a.ref('ChatReply'))
    .handler(a.handler.function(chat))
    .authorization((allow) => [allow.authenticated()]),

  // Everything the caller owns, as JSON, read with the caller's own token.
  exportMyData: a
    .query()
    .returns(a.json())
    .handler(a.handler.function(account))
    .authorization((allow) => [allow.authenticated()]),

  DeleteReceipt: a.customType({
    memories: a.integer().required(),
    messages: a.integer().required(),
    conversations: a.integer().required(),
    usageCounters: a.integer().required(),
    deletedAt: a.datetime().required(),
  }),

  // Hard-deletes everything the caller owns; the Cognito account is deleted by the client right after.
  deleteMyData: a
    .mutation()
    .returns(a.ref('DeleteReceipt'))
    .handler(a.handler.function(account))
    .authorization((allow) => [allow.authenticated()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});
