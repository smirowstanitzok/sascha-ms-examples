// cdk/controls-stack.ts
import { App, CfnParameter, Stack, type StackProps } from "aws-cdk-lib";
import { CfnHookTypeConfig } from "aws-cdk-lib/aws-cloudformation";
import type { Construct } from "constructs";

// Controls that should check strictly (or only warn) in this account
const CONTROLS = [
  "AWS::Controls::DynamoDBTableInUseRemoved",
  "AWS::Controls::IAMRoleInUseRemoved",
];

export class ProactiveControlsStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const mode = new CfnParameter(this, "FailureMode", {
      type: "String",
      allowedValues: ["FAIL", "WARN"],
      default: "FAIL",
    });

    CONTROLS.forEach((typeName, i) => {
      new CfnHookTypeConfig(this, `Control${i}`, {
        typeName,
        configuration: JSON.stringify({
          CloudFormationConfiguration: {
            HookConfiguration: {
              HookInvocationStatus: "ENABLED",
              FailureMode: mode.valueAsString,
              // Only check the bike rental's production stacks
              StackFilters: {
                FilteringCriteria: "ALL",
                StackNames: { Include: ["bike-rental-prod*"] },
              },
            },
          },
        }),
      });
    });
  }
}

const app = new App();
new ProactiveControlsStack(app, "ProactiveControls");
