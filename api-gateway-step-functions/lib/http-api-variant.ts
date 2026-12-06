// lib/http-api-variant.ts
// Variant with an HTTP API: cheaper, but no request validation
// and no response mapping – the client gets the raw StartSyncExecution answer.
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpStepFunctionsIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';

export function addHttpQuoteApi(scope: Construct, workflow: sfn.StateMachine): apigwv2.HttpApi {
  const httpApi = new apigwv2.HttpApi(scope, 'QuoteHttpApi');
  httpApi.addRoutes({
    path: '/quotes',
    methods: [apigwv2.HttpMethod.POST],
    integration: new HttpStepFunctionsIntegration('StartQuote', {
      stateMachine: workflow,
      subtype: apigwv2.HttpIntegrationSubtype.STEPFUNCTIONS_START_SYNC_EXECUTION,
      // Without "Input" the workflow starts with an empty input!
      parameterMapping: new apigwv2.ParameterMapping()
        .custom('StateMachineArn', workflow.stateMachineArn)
        .custom('Input', '$request.body'),
    }),
  });
  return httpApi;
}
