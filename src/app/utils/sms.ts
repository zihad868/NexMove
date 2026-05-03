import Twilio from "twilio";
import config from "../../config";

const client = Twilio(config.twilio.accountSid, config.twilio.authToken);

export const sendSMS = async (to: string, body: string): Promise<void> => {
  try {
    await client.messages.create({
      from: config.twilio.phoneNumber,
      to,
      body,
    });
    console.log(`[SMS] Sent to ${to}: ${body}`);
  } catch (error) {
    console.error(`[SMS] Failed to send to ${to}:`, error);
    throw error;
  }
};
