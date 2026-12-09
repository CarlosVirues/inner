import { a, defineData, type ClientSchema } from '@aws-amplify/backend';
import { chat } from '../functions/chat/resource';

const schema = a.schema({
  chat: a
    .query()
    .arguments({ message: a.string().required() })
    .returns(a.string())
    .handler(a.handler.function(chat))
    .authorization((allow) => [allow.authenticated()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});
