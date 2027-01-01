// src/reminder.ts
const sendReminder = async (customerId: string): Promise<void> => {
  if (!customerId) throw new Error('customerId is missing');
  // This is where you would send an email via Amazon SES, for example.
};

export const handler = async (event: { customerIds: string[] }): Promise<void> => {
  await Promise.all(event.customerIds.map((id) => sendReminder(id)));
};
