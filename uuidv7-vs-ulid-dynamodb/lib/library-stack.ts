// lib/library-stack.ts
import { CfnOutput, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { AttributeType, Billing, TableV2 } from 'aws-cdk-lib/aws-dynamodb';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import type { Construct } from 'constructs';

export class LibraryLoansStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const table = new TableV2(this, 'LoansTable', {
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billing: Billing.onDemand(),
      removalPolicy: RemovalPolicy.DESTROY, // demo only, use RETAIN in production
    });

    const loansFunction = new NodejsFunction(this, 'LoansFunction', {
      entry: 'src/handler.ts',
      handler: 'handler',
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 256,
      environment: { TABLE_NAME: table.tableName },
      bundling: {
        format: OutputFormat.ESM, // uuid and ulid ship as ES modules
        target: 'node24',
        mainFields: ['module', 'main'],
      },
    });
    table.grantReadWriteData(loansFunction);

    const api = new HttpApi(this, 'LoansApi');
    api.addRoutes({
      path: '/readers/{readerId}/loans',
      methods: [HttpMethod.GET, HttpMethod.POST],
      integration: new HttpLambdaIntegration('LoansIntegration', loansFunction),
    });

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
  }
}
