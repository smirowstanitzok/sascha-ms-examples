// src/handlers/send-reminder.ts
interface ReminderInput {
  rentalId: string;
  customerEmail: string;
}

export const handler = async (event: ReminderInput) => {
  // In a real project you would send an email via SES or a message via SNS here
  console.log(JSON.stringify({ message: 'return reminder sent', rentalId: event.rentalId }));
  return { rentalId: event.rentalId, reminded: true };
};
