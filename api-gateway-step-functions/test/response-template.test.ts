// test/response-template.test.ts
// Renders the VTL template with velocityjs and mocked API Gateway variables.
// velocityjs is close to, but not identical with, API Gateway's VTL engine –
// a final check in a test stage is still needed.
import { render } from 'velocityjs';
import { describe, expect, it } from 'vitest';
import { responseTemplate } from '../lib/response-template';

function respond(sfnResponse: Record<string, unknown>) {
  const context = { requestId: 'req-123', responseOverride: { status: 200 } as { status: number } };
  const input = { path: (p: string) => (p === '$' ? sfnResponse : sfnResponse[p.replace('$.', '')]) };
  const body = render(responseTemplate, { input, context }).trim();
  return { status: context.responseOverride.status, body: JSON.parse(body) };
}

describe('response template', () => {
  it('returns the workflow output on success', () => {
    const res = respond({ status: 'SUCCEEDED', output: '{"priceCents":1200}' });
    expect(res).toEqual({ status: 200, body: { priceCents: 1200 } });
  });

  it('maps UnknownStation to 404', () => {
    expect(respond({ status: 'FAILED', error: 'UnknownStation' }).status).toBe(404);
  });

  it('maps BikeUnavailable to 409', () => {
    expect(respond({ status: 'FAILED', error: 'BikeUnavailable' }).status).toBe(409);
  });

  it('hides technical errors behind 502', () => {
    const res = respond({ status: 'FAILED', error: 'States.QueryEvaluationError', cause: 'secret details' });
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });

  it('treats a timeout as 502', () => {
    expect(respond({ status: 'TIMED_OUT' }).status).toBe(502);
  });
});
