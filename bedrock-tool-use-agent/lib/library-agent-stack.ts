// lib/library-agent-stack.ts
import { CfnOutput, Duration, Stack, type StackProps } from "aws-cdk-lib";
import { HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { Architecture, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import type { Construct } from "constructs";

export class LibraryAgentStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // ID of an inference profile, e.g. via context: cdk deploy -c modelId=eu.anthropic...
    const modelId = this.node.tryGetContext("modelId") ?? "SET_MODEL_ID";

    const fn = new NodejsFunction(this, "LibraryAgentFn", {
      entry: "src/handler.ts",
      handler: "handler",
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(60),
      environment: { MODEL_ID: modelId },
      bundling: { format: OutputFormat.ESM, minify: true },
    });

    // Inference profiles need permissions on the profile AND the models behind it
    fn.addToRolePolicy(
      new PolicyStatement({
        actions: ["bedrock:InvokeModel"],
        resources: [
          `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/${modelId}`,
          "arn:aws:bedrock:*::foundation-model/*",
        ],
      }),
    );

    const api = new HttpApi(this, "LibraryAgentApi");
    api.addRoutes({
      path: "/ask",
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration("AskIntegration", fn),
    });

    new CfnOutput(this, "AskUrl", { value: `${api.apiEndpoint}/ask` });
  }
}
