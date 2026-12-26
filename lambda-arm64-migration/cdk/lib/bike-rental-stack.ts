// cdk/lib/bike-rental-stack.ts
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Alias, Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import type { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';

export class BikeRentalStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const quoteFn = new NodejsFunction(this, 'QuoteFunction', {
      entry: fileURLToPath(new URL('../../src/handler.ts', import.meta.url)),
      handler: 'handler',
      runtime: Runtime.NODEJS_22_X,
      // The decisive line: Graviton instead of x86_64
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(10),
      bundling: { minify: true },
    });

    // The alias keeps the URL stable while versions change underneath
    const live = new Alias(this, 'LiveAlias', {
      aliasName: 'live',
      version: quoteFn.currentVersion,
    });

    const api = new HttpApi(this, 'QuoteApi');
    api.addRoutes({
      path: '/quote',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('QuoteIntegration', live),
    });

    new CfnOutput(this, 'QuoteUrl', { value: `${api.apiEndpoint}/quote?minutes=90` });
  }
}
