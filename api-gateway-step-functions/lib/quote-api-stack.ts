// lib/quote-api-stack.ts
import * as path from 'node:path';
import { CfnOutput, RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';
import { responseTemplate } from './response-template';

export class QuoteApiStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Offers per station and bike type
    const offers = new dynamodb.TableV2(this, 'Offers', {
      partitionKey: { name: 'stationId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'bikeType', type: dynamodb.AttributeType.STRING },
      removalPolicy: RemovalPolicy.DESTROY, // demo only
    });

    // Express workflows keep no history – logs are the only insight
    const workflowLogs = new logs.LogGroup(this, 'QuoteWorkflowLogs', {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const workflow = new sfn.StateMachine(this, 'QuoteWorkflow', {
      stateMachineType: sfn.StateMachineType.EXPRESS,
      definitionBody: sfn.DefinitionBody.fromFile(
        path.join(__dirname, '../statemachine/quote.asl.json'),
      ),
      definitionSubstitutions: { TableName: offers.tableName },
      logs: {
        destination: workflowLogs,
        level: sfn.LogLevel.ERROR,
        includeExecutionData: false,
      },
    });
    offers.grantReadData(workflow);

    const api = new apigw.RestApi(this, 'QuoteApi', {
      restApiName: 'bike-quote-api',
      deployOptions: { throttlingRateLimit: 50, throttlingBurstLimit: 100 },
    });

    // Reject invalid bodies before a workflow starts (and costs money)
    const quoteModel = api.addModel('QuoteRequest', {
      contentType: 'application/json',
      schema: {
        schema: apigw.JsonSchemaVersion.DRAFT4,
        type: apigw.JsonSchemaType.OBJECT,
        required: ['stationId', 'bikeType', 'hours'],
        additionalProperties: false,
        properties: {
          stationId: { type: apigw.JsonSchemaType.STRING, pattern: '^[a-z0-9-]{3,40}$' },
          bikeType: { type: apigw.JsonSchemaType.STRING, enum: ['city', 'ebike', 'cargo'] },
          hours: { type: apigw.JsonSchemaType.INTEGER, minimum: 1, maximum: 72 },
        },
      },
    });

    // Readable 400 response including the validation message
    api.addGatewayResponse('BadBody', {
      type: apigw.ResponseType.BAD_REQUEST_BODY,
      statusCode: '400',
      templates: {
        'application/json':
          '{"type":"about:blank","title":"Invalid request","status":400,"detail":"$context.error.validationErrorString"}',
      },
    });

    const integration = apigw.StepFunctionsIntegration.startExecution(workflow, {
      querystring: false,
      path: false,
      useDefaultMethodResponses: false,
      integrationResponses: [
        {
          statusCode: '200',
          responseTemplates: { 'application/json': responseTemplate },
        },
      ],
    });

    api.root.addResource('quotes').addMethod('POST', integration, {
      requestModels: { 'application/json': quoteModel },
      requestValidatorOptions: { validateRequestBody: true },
      methodResponses: ['200', '400', '404', '409', '502'].map((statusCode) => ({ statusCode })),
    });

    new CfnOutput(this, 'OffersTableName', { value: offers.tableName });
  }
}
