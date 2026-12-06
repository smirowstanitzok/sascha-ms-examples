// src/lifecycle-check.ts
// Checks an S3 lifecycle configuration (as returned by
// `aws s3api get-bucket-lifecycle-configuration`) for common mistakes.

export type StorageClass =
  | 'STANDARD_IA'
  | 'ONEZONE_IA'
  | 'INTELLIGENT_TIERING'
  | 'GLACIER_IR'
  | 'GLACIER'
  | 'DEEP_ARCHIVE';

export interface Transition {
  Days?: number;
  Date?: string;
  StorageClass: StorageClass;
}

export interface Tag {
  Key: string;
  Value: string;
}

export interface Filter {
  Prefix?: string;
  Tag?: Tag;
  ObjectSizeGreaterThan?: number;
  ObjectSizeLessThan?: number;
  And?: {
    Prefix?: string;
    Tags?: Tag[];
    ObjectSizeGreaterThan?: number;
    ObjectSizeLessThan?: number;
  };
}

export interface Rule {
  ID?: string;
  Status: 'Enabled' | 'Disabled';
  Prefix?: string;
  Filter?: Filter;
  Transitions?: Transition[];
  Expiration?: { Days?: number; Date?: string; ExpiredObjectDeleteMarker?: boolean };
  NoncurrentVersionTransitions?: { NoncurrentDays?: number; StorageClass: StorageClass }[];
  NoncurrentVersionExpiration?: { NoncurrentDays?: number; NewerNoncurrentVersions?: number };
  AbortIncompleteMultipartUpload?: { DaysAfterInitiation: number };
}

export interface LifecycleConfiguration {
  Rules: Rule[];
  TransitionDefaultMinimumObjectSize?: string;
}

export type Severity = 'error' | 'warning' | 'info';

export interface Finding {
  severity: Severity;
  code: string;
  rule?: string;
  message: string;
}

export interface CheckOptions {
  /** Versioning status of the bucket: 'Enabled', 'Suspended' or undefined. */
  versioning?: 'Enabled' | 'Suspended';
}

/** Minimum storage duration in days per storage class. */
export const MIN_STORAGE_DAYS: Record<StorageClass, number> = {
  STANDARD_IA: 30,
  ONEZONE_IA: 30,
  INTELLIGENT_TIERING: 0,
  GLACIER_IR: 90,
  GLACIER: 90,
  DEEP_ARCHIVE: 180,
};

const SMALL_OBJECT_BYTES = 128 * 1024;

const prefixOf = (rule: Rule): string | undefined =>
  rule.Filter?.Prefix ?? rule.Filter?.And?.Prefix ?? rule.Prefix;

const hasTagFilter = (rule: Rule): boolean =>
  Boolean(rule.Filter?.Tag) || (rule.Filter?.And?.Tags?.length ?? 0) > 0;

const sizeFilter = (rule: Rule) => ({
  greaterThan: rule.Filter?.ObjectSizeGreaterThan ?? rule.Filter?.And?.ObjectSizeGreaterThan,
  lessThan: rule.Filter?.ObjectSizeLessThan ?? rule.Filter?.And?.ObjectSizeLessThan,
});

export function checkLifecycle(
  config: LifecycleConfiguration,
  options: CheckOptions = {},
): Finding[] {
  const findings: Finding[] = [];
  const rules = config.Rules ?? [];
  const enabled = rules.filter((r) => r.Status === 'Enabled');
  const seenIds = new Set<string>();

  rules.forEach((rule, index) => {
    const name = rule.ID ?? `rule #${index + 1}`;

    if (rule.ID) {
      if (seenIds.has(rule.ID)) {
        findings.push({ severity: 'error', code: 'DUPLICATE_ID', rule: name, message: 'Rule ID is used more than once.' });
      }
      seenIds.add(rule.ID);
    }

    if (rule.Status === 'Disabled') {
      findings.push({ severity: 'info', code: 'RULE_DISABLED', rule: name, message: 'Rule is disabled and has no effect.' });
      return;
    }

    const prefix = prefixOf(rule);
    if (prefix?.startsWith('/')) {
      findings.push({
        severity: 'error',
        code: 'PREFIX_LEADING_SLASH',
        rule: name,
        message: `Prefix "${prefix}" starts with "/". Object keys normally have no leading slash, so the rule most likely matches nothing.`,
      });
    }

    const transitions = [...(rule.Transitions ?? [])]
      .filter((t): t is Transition & { Days: number } => typeof t.Days === 'number')
      .sort((a, b) => a.Days - b.Days);

    for (const t of transitions) {
      if ((t.StorageClass === 'STANDARD_IA' || t.StorageClass === 'ONEZONE_IA') && t.Days < 30) {
        findings.push({
          severity: 'error',
          code: 'IA_TOO_EARLY',
          rule: name,
          message: `Transition to ${t.StorageClass} after ${t.Days} days. Objects must be at least 30 days old.`,
        });
      }
    }

    for (let i = 1; i < transitions.length; i++) {
      const previous = transitions[i - 1];
      const current = transitions[i];
      const gap = current.Days - previous.Days;
      const minimum = MIN_STORAGE_DAYS[previous.StorageClass];
      if (gap < minimum) {
        findings.push({
          severity: 'error',
          code: 'TRANSITION_GAP',
          rule: name,
          message: `${previous.StorageClass} → ${current.StorageClass} after only ${gap} days. Minimum is ${minimum} days.`,
        });
      }
    }

    const last = transitions.at(-1);
    const expirationDays = rule.Expiration?.Days;
    if (last && typeof expirationDays === 'number') {
      const paidUntil = last.Days + MIN_STORAGE_DAYS[last.StorageClass];
      if (expirationDays < paidUntil) {
        findings.push({
          severity: 'warning',
          code: 'EARLY_EXPIRATION',
          rule: name,
          message: `Objects expire on day ${expirationDays}, but ${last.StorageClass} is billed until day ${paidUntil} (early deletion fee).`,
        });
      }
    }

    const { greaterThan, lessThan } = sizeFilter(rule);
    const allowsSmallObjects =
      (typeof greaterThan === 'number' && greaterThan < SMALL_OBJECT_BYTES) ||
      (typeof lessThan === 'number' && lessThan <= SMALL_OBJECT_BYTES);
    if (transitions.length > 0 && allowsSmallObjects) {
      findings.push({
        severity: 'warning',
        code: 'SMALL_OBJECT_TRANSITION',
        rule: name,
        message: 'Size filter lets objects below 128 KB transition. Each object costs one transition request.',
      });
    }

    if (rule.AbortIncompleteMultipartUpload && hasTagFilter(rule)) {
      findings.push({
        severity: 'error',
        code: 'ABORT_MPU_WITH_TAGS',
        rule: name,
        message: 'AbortIncompleteMultipartUpload cannot be combined with a tag filter.',
      });
    }
  });

  const abortsUploads = enabled.some((r) => r.AbortIncompleteMultipartUpload && !hasTagFilter(r));
  if (!abortsUploads) {
    findings.push({
      severity: 'warning',
      code: 'NO_ABORT_MPU',
      message: 'No rule aborts incomplete multipart uploads. Their parts are stored and billed until removed.',
    });
  }

  if (options.versioning) {
    if (!enabled.some((r) => r.NoncurrentVersionExpiration)) {
      findings.push({
        severity: 'warning',
        code: 'NO_NONCURRENT_EXPIRATION',
        message: 'Bucket is versioned, but no rule deletes noncurrent versions. Old versions pile up.',
      });
    }
    if (!enabled.some((r) => r.Expiration?.ExpiredObjectDeleteMarker === true)) {
      findings.push({
        severity: 'info',
        code: 'NO_DELETE_MARKER_CLEANUP',
        message: 'No rule removes expired object delete markers.',
      });
    }
  }

  return findings;
}
