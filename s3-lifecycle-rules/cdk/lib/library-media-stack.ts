// cdk/lib/library-media-stack.ts
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  StorageClass,
  TransitionDefaultMinimumObjectSize,
} from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

export class LibraryMediaStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const bucket = new Bucket(this, 'MediaBucket', {
      versioned: true,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      transitionDefaultMinimumObjectSize: TransitionDefaultMinimumObjectSize.ALL_STORAGE_CLASSES_128_K,
      lifecycleRules: [
        { id: 'temp-uploads-expire', prefix: 'uploads/tmp/', expiration: Duration.days(1) },
        {
          id: 'scans-archive',
          prefix: 'scans/',
          transitions: [
            { storageClass: StorageClass.GLACIER_INSTANT_RETRIEVAL, transitionAfter: Duration.days(60) },
            { storageClass: StorageClass.DEEP_ARCHIVE, transitionAfter: Duration.days(365) },
          ],
          noncurrentVersionExpiration: Duration.days(30),
          noncurrentVersionsToRetain: 3,
        },
        { id: 'exports-expire', prefix: 'exports/', expiration: Duration.days(30) },
        { id: 'logs-expire', prefix: 'logs/', expiration: Duration.days(400) },
        {
          id: 'cleanup',
          expiredObjectDeleteMarker: true,
          abortIncompleteMultipartUploadAfter: Duration.days(7),
        },
      ],
    });

    new CfnOutput(this, 'MediaBucketName', { value: bucket.bucketName });
  }
}
