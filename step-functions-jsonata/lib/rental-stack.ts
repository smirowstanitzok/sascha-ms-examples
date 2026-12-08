// lib/rental-stack.ts
import { Stack, type StackProps, RemovalPolicy } from 'aws-cdk-lib';
import { AttributeType, Billing, TableV2 } from 'aws-cdk-lib/aws-dynamodb';
import { DefinitionBody, LogLevel, StateMachine, StateMachineType } from 'aws-cdk-lib/aws-stepfunctions';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

export class RentalReturnStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const invoices = new TableV2(this, 'Invoices', {
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      billing: Billing.onDemand(),
      removalPolicy: RemovalPolicy.DESTROY, // demo only: deletes data on cdk destroy
    });

    // The same ASL file is used by the local tests and by the deployment
    const machine = new StateMachine(this, 'RentalReturn', {
      stateMachineType: StateMachineType.STANDARD,
      definitionBody: DefinitionBody.fromFile('statemachine/rental-return.asl.json'),
      definitionSubstitutions: { InvoiceTable: invoices.tableName },
      logs: {
        destination: new LogGroup(this, 'RentalReturnLogs', { retention: RetentionDays.ONE_WEEK }),
        level: LogLevel.ERROR,
      },
    });

    invoices.grantWriteData(machine);
  }
}
