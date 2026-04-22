import dotenv from "dotenv"
import path from "path"

dotenv.config({ path: path.join(process.cwd(), ".env") })

export default {
  env: process.env.NODE_ENV,
  stripe_key: process.env.STRIPE_SECRET_KEY,
  port: process.env.PORT,
  bcrypt_salt_rounds: process.env.BCRYPT_SALT_ROUNDS,
  jwt: {
    jwt_secret: process.env.JWT_SECRET,
    expires_in: process.env.EXPIRES_IN,
    refresh_token_secret: process.env.REFRESH_TOKEN_SECRET,
    refresh_token_expires_in: process.env.REFRESH_TOKEN_EXPIRES_IN,
    reset_pass_secret: process.env.RESET_PASS_TOKEN,
    reset_pass_token_expires_in: process.env.RESET_PASS_TOKEN_EXPIRES_IN,
  },
  reset_pass_link: process.env.RESET_PASS_LINK,
  email: process.env.EMAIL,

  brevo: {
    smtp_host: process.env.BREVO_SMTP_HOST,
    smtp_port: Number(process.env.BREVO_SMTP_PORT) || 587,
    smtp_login: process.env.BREVO_SMTP_LOGIN,
    smtp_key: process.env.BREVO_SMTP_KEY,
  },

  twilio: {
    authToken: process.env.TWILIO_AUTH_TOKEN,
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    phoneNumber: process.env.TWILIO_PHONE_NUMBER,
    serviceSid: process.env.TWILIO_SERVICE_SID,
  },

  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,

  DO_SPACES_ENDPOINT: process.env.DO_SPACES_ENDPOINT,
  DO_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
  DO_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
  DO_SPACES_BUCKET: process.env.AWS_BUCKET_NAME,
  DO_SPACES_REGION: process.env.AWS_REGION,
  
  google_maps_api_key: process.env.GOOGLE_MAPS_API_KEY,
}
