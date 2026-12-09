// test/stack.test.ts
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { TenantFilesStack } from '../lib/tenant-files-stack';

const template = Template.fromStack(
  new TenantFilesStack(new App(), 'TestStack', {
    jwtIssuer: 'https://login.example.com/',
    jwtAudience: 'test',
    webOrigin: 'https://app.example.com',
  }),
);

describe('IAM policies of the club file store', () => {
  it('limits object access to the folder from the session tag', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: 'TenantObjects',
            Resource: {
              'Fn::Join': ['', Match.arrayWith(['/tenants/${aws:PrincipalTag/tenantId}/*'])],
            },
          }),
          Match.objectLike({
            Sid: 'TenantListing',
            Condition: { StringLike: { 's3:prefix': ['tenants/${aws:PrincipalTag/tenantId}/*'] } },
          }),
        ]),
      },
    });
  });

  it('requires sts:TagSession and the tenantId tag in the trust policy', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: ['sts:AssumeRole', 'sts:TagSession'],
            Condition: {
              Null: { 'aws:RequestTag/tenantId': 'false' },
              'ForAllValues:StringEquals': { 'aws:TagKeys': ['tenantId'] },
            },
          }),
        ]),
      },
    });
  });

  it('gives the Lambda function itself no S3 permissions', () => {
    const policies = template.findResources('AWS::IAM::Policy');
    const lambdaPolicy = Object.entries(policies).find(([id]) => id.startsWith('FilesApiFn'));
    expect(lambdaPolicy).toBeDefined();
    expect(JSON.stringify(lambdaPolicy![1])).not.toContain('s3:');
  });
});
