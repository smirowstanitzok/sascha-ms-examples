// lib/stacks.ts
import { Stack, StackProps } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { createDataResources, createRentalFunction } from './rental-resources.js';

// Before: everything in one stack.
export class MonolithStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    const { bikes, receipts } = createDataResources(this);
    createRentalFunction(this, bikes, receipts);
  }
}

// After (1): data only.
export class DataStack extends Stack {
  readonly bikes: dynamodb.Table;
  readonly receipts: s3.Bucket;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    const { bikes, receipts } = createDataResources(this);
    this.bikes = bikes;
    this.receipts = receipts;
  }
}

// After (2): code only. References become exports/imports.
export interface AppStackProps extends StackProps {
  bikes: dynamodb.ITable;
  receipts: s3.IBucket;
}

export class AppStack extends Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);
    createRentalFunction(this, props.bikes, props.receipts);
  }
}
