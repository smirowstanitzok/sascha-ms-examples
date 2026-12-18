// bin/app.ts
import { App } from 'aws-cdk-lib';
import { SecurityHubBaselineStack } from '../lib/security-hub-baseline-stack.ts';

const app = new App();

const alertEmail = app.node.tryGetContext('alertEmail');
if (!alertEmail) {
  throw new Error('Please provide an email: npx cdk deploy --all -c alertEmail=you@example.com');
}

const homeRegion = 'eu-central-1';
const linkedRegions = ['eu-west-1', 'us-east-1'];
const enableGuardDuty = app.node.tryGetContext('guardDuty') === 'true';
const account = process.env.CDK_DEFAULT_ACCOUNT;

// Linked Regions first, then the home Region with the aggregator
const linkedStacks = linkedRegions.map(
  (region) =>
    new SecurityHubBaselineStack(app, `SecurityHubBaseline-${region}`, {
      env: { account, region },
      alertEmail,
      enableGuardDuty,
    }),
);

const home = new SecurityHubBaselineStack(app, `SecurityHubBaseline-${homeRegion}`, {
  env: { account, region: homeRegion },
  alertEmail,
  enableGuardDuty,
  linkedRegions,
});
linkedStacks.forEach((stack) => home.addStackDependency(stack));
