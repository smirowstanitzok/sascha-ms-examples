// test/stack.test.ts
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { describe, it } from 'vitest';
import { addHttpQuoteApi } from '../lib/http-api-variant';
import { QuoteApiStack } from '../lib/quote-api-stack';

const template = Template.fromStack(new QuoteApiStack(new App(), 'Test'));

describe('QuoteApiStack', () => {
  it('creates an Express state machine', () => {
    template.hasResourceProperties('AWS::StepFunctions::StateMachine', { StateMachineType: 'EXPRESS' });
  });

  it('calls StartSyncExecution directly from API Gateway', () => {
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'POST',
      Integration: {
        Type: 'AWS',
        Uri: { 'Fn::Join': ['', Match.arrayWith([':states:action/StartSyncExecution'])] },
      },
    });
  });

  it('validates the request body', () => {
    template.hasResourceProperties('AWS::ApiGateway::RequestValidator', { ValidateRequestBody: true });
  });

  it('only allows StartSyncExecution for the API role', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: { Statement: [Match.objectLike({ Action: 'states:StartSyncExecution' })] },
    });
  });
});

describe('HTTP API variant', () => {
  it('passes the request body as workflow input', () => {
    const stack = new Stack(new App(), 'HttpVariant');
    const workflow = new sfn.StateMachine(stack, 'Wf', {
      stateMachineType: sfn.StateMachineType.EXPRESS,
      definitionBody: sfn.DefinitionBody.fromChainable(new sfn.Pass(stack, 'Echo')),
    });
    addHttpQuoteApi(stack, workflow);
    Template.fromStack(stack).hasResourceProperties('AWS::ApiGatewayV2::Integration', {
      IntegrationSubtype: 'StepFunctions-StartSyncExecution',
      RequestParameters: Match.objectLike({ Input: '$request.body' }),
    });
  });
});
