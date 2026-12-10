// test/stack.test.ts
import { test } from "node:test";
import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { ContractArchiveStack } from "../lib/contract-archive-stack.js";

test("bucket has Object Lock with an event hold as default", () => {
  const app = new App();
  const stack = new ContractArchiveStack(app, "Test", { lockMode: "COMPLIANCE", holdDays: 2190 });
  const template = Template.fromStack(stack);

  template.hasResourceProperties("AWS::S3::Bucket", {
    VersioningConfiguration: { Status: "Enabled" },
    ObjectLockEnabled: true,
    ObjectLockConfiguration: {
      ObjectLockEnabled: "Enabled",
      Rule: { DefaultRetention: { Mode: "COMPLIANCE", DefaultEventHold: { Days: 2190 } } },
    },
  });

  template.hasResourceProperties("AWS::S3::BucketPolicy", {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Sid: "DenyShortEventHold",
          Effect: "Deny",
          Condition: { NumericLessThan: { "s3:object-lock-event-hold-duration-days": "2190" } },
        }),
      ]),
    },
  });
});
