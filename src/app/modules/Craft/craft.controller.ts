import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { CraftServices } from "./craft.service";
import { uploadImageToSpaces } from "../../utils/uploadImage";

const createCraft = catchAsync(async (req: Request, res: Response) => {
  let image = "";

  if (req.file) {
    image = await uploadImageToSpaces(req.file);
  } else if (req.body.image) {
    image = req.body.image;
  }

  const payload = {
    name: JSON.parse(req.body.data).name,
    image,
  };

  console.log(payload);
  const result = await CraftServices.createCraft(payload);

  sendResponse(res, {
    statusCode: 201,
    message: "Craft created successfully",
    data: result,
  });
});

const getAllCrafts = catchAsync(async (req: Request, res: Response) => {
  const result = await CraftServices.getAllCrafts();

  sendResponse(res, {
    statusCode: 200,
    message: "Crafts retrieved successfully",
    data: result,
  });
});

const getCraftById = catchAsync(async (req: Request, res: Response) => {
  const result = await CraftServices.getCraftById(req.params.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Craft retrieved successfully",
    data: result,
  });
});

const updateCraft = catchAsync(async (req: Request, res: Response) => {
  let image = req.body.image;

  if (req.file) {
    image = await uploadImageToSpaces(req.file);
  }

  const payload = {
    ...(req.body.data ? JSON.parse(req.body.data) : {}),
    ...(image && { image }),
  };

  const result = await CraftServices.updateCraft(req.params.id, payload);

  sendResponse(res, {
    statusCode: 200,
    message: "Craft updated successfully",
    data: result,
  });
});

const deleteCraft = catchAsync(async (req: Request, res: Response) => {
  const result = await CraftServices.deleteCraft(req.params.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Craft deleted successfully",
    data: result,
  });
});

export const CraftController = {
  createCraft,
  getAllCrafts,
  getCraftById,
  updateCraft,
  deleteCraft,
};
