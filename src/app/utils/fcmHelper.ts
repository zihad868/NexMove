import admin from "firebase-admin"

let initialized = false

// Initialize firebase-admin using a JSON string in FIREBASE_SERVICE_ACCOUNT or a path in FIREBASE_SERVICE_ACCOUNT_PATH
const initFirebase = () => {
  if (initialized) return

  try {
    const json = process.env.FIREBASE_SERVICE_ACCOUNT
    const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH

    if (json) {
      const creds = JSON.parse(json)
      admin.initializeApp({ credential: admin.credential.cert(creds) })
      initialized = true
    } else if (path) {
      const creds = require(path)
      admin.initializeApp({ credential: admin.credential.cert(creds) })
      initialized = true
    }
  } catch (error) {
    console.error("Failed to initialize Firebase admin:", error)
  }
}

export const sendFcm = async (
  tokens: string[],
  notification: { title: string; body: string },
  data?: Record<string, string>,
) => {
  if (!tokens.length) return
  initFirebase()
  if (!initialized) return

  try {
    await admin.messaging().sendEachForMulticast({
      tokens,
      notification,
      data,
    })
  } catch (error) {
    console.error("Failed to send FCM:", error)
  }
}
