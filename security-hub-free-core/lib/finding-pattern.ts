// lib/finding-pattern.ts
// Pattern for “Findings Imported V2” events: only High (4), Critical (5) and Fatal (6),
// and only findings that originated in this Region. Each Region reports its own
// findings exactly once, even if the home Region sees copies.
export function criticalFindingPattern(region: string) {
  return {
    source: ['aws.securityhub'],
    'detail-type': ['Findings Imported V2'],
    detail: {
      findings: {
        severity_id: [{ numeric: ['>=', 4] }],
        cloud: { region: [region] },
      },
    },
  };
}
