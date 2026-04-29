import nodemailer from "nodemailer";

// ============ TRANSPORTER ============

const transporter = nodemailer.createTransport({
  host: process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com",
  port: Number(process.env.BREVO_SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.BREVO_SMTP_LOGIN,
    pass: process.env.BREVO_SMTP_KEY,
  },
});

// ============ TYPES ============

export interface IDeliveryPinEmailPayload {
  recipientEmail: string;
  recipientName: string;
  role: "sender" | "receiver";
  pin: string;
  deliveryId: string;
  senderName: string;
  receiverName: string;
  pickupAddress: string;
  destinationAddress: string;
}

// ============ HTML TEMPLATE ============

const buildPinEmailHtml = (payload: IDeliveryPinEmailPayload): string => {
  const roleLabel =
    payload.role === "sender" ? "Package Sender" : "Package Recipient";

  const instructionText =
    payload.role === "sender"
      ? "Please share this PIN with the courier when they arrive to pick up your package."
      : "Please provide this PIN to the courier upon delivery to confirm receipt of your package.";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Delivery PIN – HDPro</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f4f6f9; font-family: 'Segoe UI', Arial, sans-serif; color: #333; }
    .wrapper { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); padding: 36px 40px; text-align: center; }
    .header h1 { margin: 0; color: #ffffff; font-size: 26px; font-weight: 700; letter-spacing: 0.5px; }
    .header p { margin: 6px 0 0; color: #a8c8ff; font-size: 14px; }
    .body { padding: 36px 40px; }
    .greeting { font-size: 16px; color: #444; margin-bottom: 8px; }
    .greeting strong { color: #0f3460; }
    .role-badge { display: inline-block; background: #e8f0fe; color: #1a73e8; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 20px; margin-bottom: 20px; letter-spacing: 0.5px; text-transform: uppercase; }
    .instruction { font-size: 15px; color: #555; line-height: 1.7; margin-bottom: 28px; }
    .pin-box { background: linear-gradient(135deg, #0f3460, #1a73e8); border-radius: 12px; padding: 28px; text-align: center; margin-bottom: 28px; }
    .pin-label { color: #cde4ff; font-size: 13px; font-weight: 600; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 10px; }
    .pin-value { color: #ffffff; font-size: 48px; font-weight: 800; letter-spacing: 12px; font-family: 'Courier New', monospace; }
    .pin-note { color: #a8d0ff; font-size: 12px; margin-top: 10px; }
    .details-card { background: #f8f9fc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px 24px; margin-bottom: 28px; }
    .details-title { font-size: 13px; font-weight: 700; color: #0f3460; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
    .detail-row { display: flex; justify-content: space-between; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid #f0f2f5; }
    .detail-row:last-child { border-bottom: none; }
    .detail-key { font-size: 13px; color: #888; font-weight: 500; flex: 0 0 40%; }
    .detail-val { font-size: 13px; color: #333; font-weight: 600; flex: 0 0 58%; text-align: right; }
    .warning-box { background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 6px; padding: 14px 18px; margin-bottom: 24px; font-size: 13px; color: #92400e; line-height: 1.6; }
    .footer { background: #f8f9fc; border-top: 1px solid #e2e8f0; padding: 24px 40px; text-align: center; }
    .footer p { margin: 4px 0; font-size: 12px; color: #aaa; line-height: 1.6; }
    .footer strong { color: #0f3460; }
  </style>
</head>
<body>
  <div class="wrapper">
    <!-- Header -->
    <div class="header">
      <h1>🚀 HDPro Courier</h1>
      <p>Reliable Package Delivery Service</p>
    </div>

    <!-- Body -->
    <div class="body">
      <p class="greeting">Hi, <strong>${payload.recipientName}</strong></p>
      <div class="role-badge">${roleLabel}</div>

      <p class="instruction">
        ${instructionText}
      </p>

      <!-- PIN Box -->
      <div class="pin-box">
        <div class="pin-label">Your Delivery PIN</div>
        <div class="pin-value">${payload.pin}</div>
        <div class="pin-note">Keep this PIN secure — do not share with anyone other than the courier.</div>
      </div>

      <!-- Delivery Details -->
      <div class="details-card">
        <div class="details-title">Delivery Information</div>
        <div class="detail-row">
          <span class="detail-key">Delivery ID</span>
          <span class="detail-val">#${payload.deliveryId.slice(-8).toUpperCase()}</span>
        </div>
        <div class="detail-row">
          <span class="detail-key">Sender</span>
          <span class="detail-val">${payload.senderName}</span>
        </div>
        <div class="detail-row">
          <span class="detail-key">Recipient</span>
          <span class="detail-val">${payload.receiverName}</span>
        </div>
        <div class="detail-row">
          <span class="detail-key">Pickup</span>
          <span class="detail-val">${payload.pickupAddress || "—"}</span>
        </div>
        <div class="detail-row">
          <span class="detail-key">Destination</span>
          <span class="detail-val">${payload.destinationAddress || "—"}</span>
        </div>
      </div>

      <!-- Warning -->
      <div class="warning-box">
        ⚠️ <strong>Security Notice:</strong> Never share this PIN via phone, chat, or any other channel before verifying the courier's identity in person. HDPro support will never ask for your PIN.
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p>This email was sent by <strong>HDPro Courier Services</strong>.</p>
      <p>If you did not request a delivery, please contact us immediately.</p>
      <p style="margin-top: 10px; color: #ccc;">© ${new Date().getFullYear()} HDPro. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `.trim();
};

// ============ SEND FUNCTION ============

export const sendDeliveryPinEmail = async (
  payload: IDeliveryPinEmailPayload,
): Promise<void> => {
  const subject =
    payload.role === "sender"
      ? `🚀 Your Pickup PIN for Delivery #${payload.deliveryId.slice(-8).toUpperCase()}`
      : `📦 Your Delivery PIN for Package from ${payload.senderName}`;

  const html = buildPinEmailHtml(payload);

  await transporter.sendMail({
    from: `"HDPro Courier" <${process.env.EMAIL}>`,
    to: payload.recipientEmail,
    subject,
    html,
  });
};
