import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { chat } from './functions/chat/resource';

const backend = defineBackend({ auth, data, chat });

// Every chat call spends Anthropic credits, so accounts are created by an admin in Cognito, not by self sign-up.
backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = { allowAdminCreateUserOnly: true };
