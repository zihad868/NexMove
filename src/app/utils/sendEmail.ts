import nodemailer from "nodemailer"
import config from "../../config"

export const sendEmail = async (to: string, subject: string, html: string) => {
  try {
    const transporter = nodemailer.createTransport({
      host: config.brevo.smtp_host,
      port: config.brevo.smtp_port,
      secure: false, // STARTTLS on port 587
      auth: {
        user: config.brevo.smtp_login, // Brevo SMTP login
        pass: config.brevo.smtp_key,   // Brevo SMTP key
      },
    })

    const mailOptions = {
      from: `"Support Team" <${config.email}>`,
      to,
      subject,
      text: html.replace(/<[^>]+>/g, ""),
      html,
    }

    const info = await transporter.sendMail(mailOptions)
    console.log(`Email sent: ${info.messageId}`)
    return info.messageId
  } catch (error) {
    // @ts-ignore
    console.error(`Error sending email: ${error.message}`)
    throw new Error("Failed to send email. Please try again later.")
  }
}
