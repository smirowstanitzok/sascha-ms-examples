// scripts/smoke.mjs
process.env.DEBUG ??= 'bike-rental:*';

const { handler } = await import('../dist/index.mjs');
const response = await handler({ queryStringParameters: { bike: 'ebike', minutes: '75' } });
console.log(response.statusCode, response.body);
if (response.statusCode !== 200) process.exit(1);
