// cdk/loans-stack.ts
import { Duration, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { ManagedPolicy } from 'aws-cdk-lib/aws-iam';
import { Architecture, LayerVersion, Runtime, Tracing } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';

// Look up the current ARN for your Region in the ADOT docs
const OTEL_LAYER_ARN = 'arn:aws:lambda:eu-central-1:615299751070:layer:AWSOpenTelemetryDistroJs:18';

export class LoansStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const table = new Table(this, 'LoansTable', {
      partitionKey: { name: 'bookId', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
    });

    const borrowBook = new NodejsFunction(this, 'BorrowBook', {
      entry: 'src/borrow-book.ts',
      handler: 'handler',
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64,
      timeout: Duration.seconds(10),
      tracing: Tracing.ACTIVE, // Lambda service traces stay switched on
      layers: [LayerVersion.fromLayerVersionArn(this, 'OtelLayer', OTEL_LAYER_ARN)],
      environment: {
        LOANS_TABLE: table.tableName,
        MEMBER_API_URL: 'https://members.example.org',
        AWS_LAMBDA_EXEC_WRAPPER: '/opt/otel-instrument',
        OTEL_SERVICE_NAME: 'library-loans',
        OTEL_NODE_ENABLED_INSTRUMENTATIONS: 'aws-sdk,aws-lambda,http,undici',
        // only traces, no Application Signals metrics (set to "true" if you want them)
        OTEL_AWS_APPLICATION_SIGNALS_ENABLED: 'false',
      },
      bundling: {
        format: OutputFormat.CJS,
        // use the AWS SDK from the Lambda runtime so the layer can instrument it
        externalModules: ['@aws-sdk/*'],
      },
    });

    borrowBook.role?.addManagedPolicy(
      ManagedPolicy.fromAwsManagedPolicyName('CloudWatchLambdaApplicationSignalsExecutionRolePolicy'),
    );
    table.grant(borrowBook, 'dynamodb:PutItem');

    const api = new HttpApi(this, 'LoansApi');
    api.addRoutes({
      path: '/loans',
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration('BorrowBookIntegration', borrowBook),
    });
  }
}
