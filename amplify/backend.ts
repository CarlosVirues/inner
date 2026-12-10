import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy, Stack } from 'aws-cdk-lib';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { account } from './functions/account/resource';
import { chat } from './functions/chat/resource';

const backend = defineBackend({ auth, data, chat, account });

// Every chat call spends Anthropic credits, so accounts are created by an admin in Cognito, not by self sign-up.
backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = { allowAdminCreateUserOnly: true };

// Per-user daily message counter (see functions/chat/quota.ts); same stack as the function (the data stack) to avoid cross-stack cycles.
const chatLambda = backend.chat.resources.lambda;
const usageTable = new Table(Stack.of(chatLambda), 'DailyUsage', {
  partitionKey: { name: 'pk', type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: 'expiresAt',
  removalPolicy: RemovalPolicy.DESTROY,
});
usageTable.grantReadWriteData(chatLambda);
backend.chat.addEnvironment('USAGE_TABLE', usageTable.tableName);
// The function reads the user's past through AppSync with the user's own token (see functions/chat/past.ts).
backend.chat.addEnvironment('GRAPHQL_URL', backend.data.graphqlUrl);

// Export and delete-everything read and delete through AppSync as the user, and clear that user's usage counters.
usageTable.grantReadWriteData(backend.account.resources.lambda);
backend.account.addEnvironment('USAGE_TABLE', usageTable.tableName);
backend.account.addEnvironment('GRAPHQL_URL', backend.data.graphqlUrl);
// Delete everything also deletes the Cognito account, in the same call, so it cannot be used to reset the daily limit.
const userPool = backend.auth.resources.userPool;
backend.account.addEnvironment('USER_POOL_ID', userPool.userPoolId);
backend.account.resources.lambda.addToRolePolicy(new PolicyStatement({ actions: ['cognito-idp:AdminDeleteUser'], resources: [userPool.userPoolArn] }));
