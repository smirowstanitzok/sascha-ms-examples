// lib/bookshop-stack.ts
import { Stack, type StackProps, CfnOutput } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';

export class BookshopStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Only pick up runtime updates on deployment (FunctionUpdate)
    const catalog = new lambda.Function(this, 'CatalogFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(
        "exports.handler = async () => ({ statusCode: 200, body: JSON.stringify({ node: process.version }) });",
      ),
      runtimeManagementMode: lambda.RuntimeManagementMode.FUNCTION_UPDATE,
    });

    // Every code or configuration change creates a new version.
    // In FunctionUpdate mode, a version freezes code, configuration AND runtime version.
    const live = new lambda.Alias(this, 'CatalogLive', {
      aliasName: 'live',
      version: catalog.currentVersion,
    });

    // Emergency pin: enable only for a temporary rollback, ARN taken from the INIT_START log line
    const pinArn = this.node.tryGetContext('catalogRuntimePin') as string | undefined;
    if (pinArn) {
      const cfn = catalog.node.defaultChild as lambda.CfnFunction;
      cfn.runtimeManagementConfig = {
        updateRuntimeOn: 'Manual',
        runtimeVersionArn: pinArn,
      };
    }

    new CfnOutput(this, 'CatalogAliasArn', { value: live.functionArn });
  }
}
