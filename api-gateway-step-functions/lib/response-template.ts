// lib/response-template.ts
// Maps the StartSyncExecution response to HTTP status codes.
// StartSyncExecution always answers 200 – the real result is in "status".
export const responseTemplate = [
  "#set($status = $input.path('$.status'))",
  "#set($error = $input.path('$.error'))",
  '#if($status == "SUCCEEDED")',
  "$input.path('$.output')",
  '#elseif($error == "UnknownStation")',
  '#set($context.responseOverride.status = 404)',
  '{"type":"https://example.com/probs/unknown-station","title":"Unknown station or bike type","status":404}',
  '#elseif($error == "BikeUnavailable")',
  '#set($context.responseOverride.status = 409)',
  '{"type":"https://example.com/probs/bike-unavailable","title":"No bike of this type available","status":409}',
  '#else',
  '#set($context.responseOverride.status = 502)',
  '{"type":"about:blank","title":"Workflow failed","status":502,"requestId":"$context.requestId"}',
  '#end',
].join('\n');
