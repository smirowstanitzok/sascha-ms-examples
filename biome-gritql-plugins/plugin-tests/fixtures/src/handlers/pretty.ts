export const handler = async (order: object) => {
  process.stdout.write(JSON.stringify(order, null, 2));
  process.stdout.write(JSON.stringify(order));
};
