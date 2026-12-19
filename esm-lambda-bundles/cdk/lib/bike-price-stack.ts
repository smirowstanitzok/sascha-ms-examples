// cdk/lib/bike-price-stack.ts
import path from 'node:path';
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';

export class BikePriceStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const discount = new StringParameter(this, 'DiscountPercent', {
      parameterName: '/bike-rental/discount-percent',
      stringValue: '10',
    });

    const priceFunction = new NodejsFunction(this, 'PriceFunction', {
      // import.meta.dirname replaces __dirname in ES modules
      entry: path.join(import.meta.dirname, '../../src/handler.ts'),
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(5),
      environment: { DISCOUNT_PARAMETER: discount.parameterName },
      bundling: {
        format: OutputFormat.ESM,
        target: 'node24',
        mainFields: ['module', 'main'],
        // CommonJS dependencies still need require() at runtime
        banner: "import { createRequire as topLevelCreateRequire } from 'node:module'; const require = topLevelCreateRequire(import.meta.url);",
      },
    });
    discount.grantRead(priceFunction);

    const api = new HttpApi(this, 'BikeApi');
    api.addRoutes({
      path: '/price',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('PriceIntegration', priceFunction),
    });

    new CfnOutput(this, 'PriceUrl', { value: `${api.apiEndpoint}/price?bike=ebike&minutes=75` });
  }
}
