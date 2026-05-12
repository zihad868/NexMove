import { Secret } from "jsonwebtoken"
import config from "../../../config"
import { jwtHelpers } from "../../../helpers/jwtHelpers"
import prisma from "../../../shared/prisma"
import * as bcrypt from "bcrypt"
import ApiError from "../../../errors/ApiErrors"
import { UserStatus, UserRole } from "@prisma/client"
import httpStatus from "http-status"
import { sendEmail } from "../../utils/sendEmail"
import Twilio from "twilio";

const client = Twilio(config.twilio.accountSid, config.twilio.authToken);

// user login
const loginUser = async (payload: { email: string; password: string }) => {
  const userData = await prisma.user.findUnique({
    where: {
      email: payload.email,
    },
  })

  if (!userData?.isVerified) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "User is not verified!")
  }

  if (!userData?.email || !userData?.password) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "User not found! with this email " + payload.email,
    )
  }
  const isCorrectPassword: boolean = await bcrypt.compare(
    payload.password,
    userData.password,
  )

  if (!isCorrectPassword) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Password incorrect!")
  }
  const accessToken = jwtHelpers.generateToken(
    {
      id: userData.id,
      email: userData.email,
      role: userData.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string,
  )

  return { token: accessToken }
}

const sendOtp = async (email: string, skipEmail: boolean = false) => {
  const user = await prisma.user.findUnique({
    where: { email },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString()

  const existingOtp = await prisma.otp.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  })

  console.log("OTP ---->", otp)

  if (existingOtp) {
    await prisma.otp.update({
      where: { id: existingOtp.id },
      data: { otp, expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
    })
  } else {
    await prisma.otp.create({
      data: {
        userId: user.id,
        otp,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    })
  }

  if (!skipEmail) {
    const messageTemplate = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6;">
      <p>Dear ${user.firstName},</p>

      <p>Your OTP for email verification is:</p>

      <div style="font-size: 24px; font-weight: bold;">${otp}</div>

      <p>This OTP will expire in 5 minutes.</p>

      <p>If you did not request this OTP, please ignore this email or contact support if you have any concerns.</p>

      <p>Thank you</p>
    </div>
  `
    await sendEmail(user.email, "Verify Your Email", messageTemplate)
  }

  return otp
}

const addPhoneNumber = async (id: string, phoneNumber: string) => {
  const user = await prisma.user.findUnique({ where: { id: id } });


  if (!phoneNumber.startsWith("+")) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Phone number must start with + and country code",
    );
  }

  // update phone number
  await prisma.user.update({
    where: { id: id },
    data: { phoneNumber: phoneNumber },
  })

  const channel = "sms";

  console.log(channel)

  try {
    // Send OTP
    const verification = await client.verify.v2
      .services(`${config.twilio.serviceSid}`)
      .verifications.create({ to: phoneNumber, channel });


    return {
      message: "OTP sent successfully",
      status: verification.status, // usually "pending"
    };
  } catch (error: any) {
    console.error("Twilio OTP Error:", error.code, error.message);

    switch (error.code) {
      case 60200:
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Invalid phone number format",
        );
      case 60202:
      case 60203:
        throw new ApiError(
          httpStatus.TOO_MANY_REQUESTS,
          "Too many OTP requests. Try later.",
        );
      case 60205:
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "SMS not supported for this number",
        );
      default:
        throw new ApiError(
          httpStatus.INTERNAL_SERVER_ERROR,
          "Failed to send OTP.",
        );
    }
  }
};

const verifyPhoneNumberOTP = async (
  phoneNumber: string,
  otp: string,
) => {
  const user = await prisma.user.findFirst({ where: { phoneNumber: phoneNumber } });
  if (!user) throw new ApiError(httpStatus.NOT_FOUND, "User not found");

  try {
    const verificationCheck = await client.verify.v2
      .services(`${config.twilio.serviceSid}`)
      .verificationChecks.create({
        to: phoneNumber,
        code: otp,
      });

    if (verificationCheck.status !== "approved") {
      throw new ApiError(httpStatus.BAD_REQUEST, "Invalid or expired OTP");
    }
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { isPhoneVerified: true },
    });

    return {
      message: "Phone number updated successfully",
    };
  } catch (error: any) {
    console.error("Twilio Verification Error:", error.code, error.message);

    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "OTP verification failed. Please try again.",
    );
  }
};

const checkOtp = async (email: string, otp: string) => {
  const user = await prisma.user.findUnique({
    where: { email },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  const existingOtp = await prisma.otp.findFirst({
    where: { userId: user.id, otp },
  })

  if (!existingOtp) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid OTP")
  }

  if (existingOtp.expiresAt < new Date()) {
    throw new ApiError(httpStatus.BAD_REQUEST, "OTP expired")
  }

  await prisma.otp.delete({
    where: { id: existingOtp.id },
  })

  return { message: "OTP is valid" }
}

const verifyOtp = async (email: string, otp: string) => {
  const user = await prisma.user.findUnique({
    where: { email },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  await checkOtp(email, otp)

  const accessToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string,
  )

  return { token: accessToken }
}

// get user profile
const getMyProfile = async (userId: string) => {
  const userProfile = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      profileImage: true,
      role: true,
      status: true,
      phoneNumber: true,
      createdAt: true,
      updatedAt: true,
      Driver: {
        select: {
          id: true,
          licenseNumber: true,
          vehicleDetails: true,
          registration: {
            select: {
              registrationRole: true,
              currentStep: true,
            }
          }
        }
      }
    },
  })

  return userProfile
}



// change password

const changePassword = async (
  userToken: string,
  newPassword: string,
  oldPassword: string,
) => {
  const decodedToken = jwtHelpers.verifyToken(userToken, config.jwt.jwt_secret!)

  const user = await prisma.user.findUnique({
    where: { id: decodedToken?.id },
  })

  if (!user || !user.password) {
    throw new ApiError(404, "User not found")
  }

  const isPasswordValid = await bcrypt.compare(oldPassword, user?.password)

  if (!isPasswordValid) {
    throw new ApiError(401, "Incorrect old password")
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12)

  const result = await prisma.user.update({
    where: {
      id: decodedToken.id,
    },
    data: {
      password: hashedPassword,
    },
  })
  return { message: "Password changed successfully" }
}

const forgotPassword = async (payload: { email: string }) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: {
      email: payload.email,
    },
  })

  const otp = await sendOtp(userData.email, true) // skip generic email, send reset email below

  const resetMessageTemplate = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6;">
      <p>Dear ${userData.firstName},</p>

      <p>We received a request to reset your password. Please use the following OTP to reset your password:</p>

      <div style="font-size: 24px; font-weight: bold;">${otp}</div>

      <p>This OTP will expire in 5 minutes.</p>

      <p>If you did not request a password reset, please ignore this email or contact support if you have any concerns.</p>

      <p>Thank you</p>
    </div>
  `

  await sendEmail(userData.email, "Reset Your Password", resetMessageTemplate)

  return { message: "Reset password link sent via your email successfully" }
}

const verifyForgetPassword = async (payload: {
  email: string
  otp: string
}) => {
  const user = await prisma.user.findUnique({
    where: { email: payload.email },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  await checkOtp(payload.email, payload.otp)

  const userData = await prisma.user.update({
    where: { id: user.id },
    data: {
      needsPasswordChange: true,
    },
  })

  const accessToken = jwtHelpers.generateToken(
    {
      id: userData.id,
      email: userData.email,
      role: userData.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string,
  )

  return { token: accessToken }
}

// reset password
const resetPassword = async (payload: { email: string; password: string }) => {
  const user = await prisma.user.findUnique({
    where: { email: payload.email, needsPasswordChange: true },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  // hash password
  const password = await bcrypt.hash(payload.password, 12)

  // update into database
  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      password,
      needsPasswordChange: false,
    },
  })
  return { message: "Password reset successfully" }
}

const loginWithPhone = async (payload: { phoneNumber: string }) => {
  const user = await prisma.user.findFirst({
    where: { phoneNumber: payload.phoneNumber },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found with this phone number")
  }

  // Send OTP via phone
  await addPhoneNumber(user.id, payload.phoneNumber)

  return { message: "OTP sent successfully" }
}

const verifyPhoneLogin = async (payload: { phoneNumber: string; otp: string }) => {
  const user = await prisma.user.findFirst({
    where: { phoneNumber: payload.phoneNumber },
  })

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  // Verify OTP using Twilio
  try {
    const verificationCheck = await client.verify.v2
      .services(`${config.twilio.serviceSid}`)
      .verificationChecks.create({
        to: payload.phoneNumber,
        code: payload.otp,
      })

    if (verificationCheck.status !== "approved") {
      throw new ApiError(httpStatus.BAD_REQUEST, "Invalid or expired OTP")
    }
  } catch (error: any) {
    throw new ApiError(httpStatus.BAD_REQUEST, "OTP verification failed")
  }

  // Generate Token
  const accessToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string,
  )

  return { token: accessToken }
}

const googleLogin = async (payload: {
  email: string
  firstName?: string
  lastName?: string
  profileImage?: string
}) => {
  let user = await prisma.user.findUnique({
    where: { email: payload.email },
  })

  if (!user) {
    user = await prisma.user.create({
      data: {
        email: payload.email,
        firstName: payload.firstName,
        lastName: payload.lastName,
        profileImage: payload.profileImage,
        isVerified: true,
        role: UserRole.USER,
      },
    })
  }

  const accessToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string,
  )

  return { token: accessToken }
}

export const AuthServices = {
  loginUser,
  loginWithPhone,
  verifyPhoneLogin,
  getMyProfile,
  sendOtp,
  verifyOtp,
  changePassword,
  forgotPassword,
  resetPassword,
  verifyForgetPassword,
  addPhoneNumber,
  verifyPhoneNumberOTP,
  googleLogin,
}
