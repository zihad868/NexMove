import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { userService } from "./user.services";
import { Request, Response } from "express";
import { uploadImageToSpaces } from "../../utils/uploadImage";
import ApiError from "../../../errors/ApiErrors";

const createUser = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.createUserIntoDb(req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Otp sent to email successfully!",
    data: result,
  });
});

const verifyOtpAndRegister = catchAsync(async (req: Request, res: Response) => {
  const { email, otp } = req.body;
  const result = await userService.verifyOtpAndRegister(email, otp);

  res.cookie("token", result.token, { httpOnly: true });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User verified and registered successfully!",
    data: result,
  });
});

// get all user form db
const getUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getUsersFromDb(req.query);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Users retrieve successfully!",
    data: result,
  });
});

// get all user form db
const updateProfile = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const user = req?.user;

    const result = await userService.updateProfile(user, req.body);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "Profile updated successfully!",
      data: result,
    });
  },
);

// *! update my profile image only
const updateProfileImage = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const userId = req?.user?.id;

    if (!req.file) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Profile image is required");
    }

    const imageUrl = await uploadImageToSpaces(req.file);
    const result = await userService.updateProfileImage(userId, imageUrl);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "Profile image updated successfully!",
      data: result,
    });
  },
);

// *! update user role and account status
const updateUser = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id;
  const result = await userService.updateUserIntoDb(req.body, id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User updated successfully!",
    data: result,
  });
});

const switchRole = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id; // from auth middleware

  const result = await userService.switchDriverRole(userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Driver role switched successfully!",
    data: result,
  });
});

const getRecentActivity = catchAsync(async (req: Request & { user?: any }, res: Response) => {
  const userId = req.user.id;
  const result = await userService.getUserRecentActivity(userId, req.query);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Recent activity retrieved successfully!",
    data: result,
  });
});

export const userController = {
  createUser,
  getUsers,
  updateProfile,
  updateProfileImage,
  updateUser,
  verifyOtpAndRegister,
  switchRole,
  getRecentActivity,
};

