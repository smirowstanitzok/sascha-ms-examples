// lib/library-api-stack.ts
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

export class LibraryApiStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const graphqlFunction = new NodejsFunction(this, 'GraphqlFunction', {
      entry: 'src/handler.ts',
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(10),
      logGroup: new LogGroup(this, 'GraphqlLogs', { retention: RetentionDays.TWO_WEEKS }),
      environment: {
        NODE_ENV: 'production',
        MAX_FRAGMENT_REUSE_WORK: '2000',
      },
      bundling: { minify: true, sourceMap: true },
    });

    const api = new HttpApi(this, 'LibraryApi');
    api.addRoutes({
      path: '/graphql',
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration('GraphqlIntegration', graphqlFunction),
    });

    new CfnOutput(this, 'GraphqlUrl', { value: `${api.apiEndpoint}/graphql` });
  }
}
