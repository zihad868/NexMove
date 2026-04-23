import { Craft } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import httpStatus from "http-status";

const createCraft = async (payload: { name: string; image: string }): Promise<Craft> => {
  const result = await prisma.craft.create({
    data: payload,
  });
  return result;
};

const getAllCrafts = async (): Promise<Craft[]> => {
  const result = await prisma.craft.findMany();
  return result;
};

const getCraftById = async (id: string): Promise<Craft | null> => {
  const result = await prisma.craft.findUnique({
    where: { id },
  });
  return result;
};

const updateCraft = async (
  id: string,
  payload: Partial<{ name: string; image: string }>
): Promise<Craft> => {
  const result = await prisma.craft.update({
    where: { id },
    data: payload,
  });
  return result;
};

const deleteCraft = async (id: string) => {

  const craft = await prisma.craft.findUnique({
    where: { id },
  });

  if (!craft) {
    throw new ApiError(httpStatus.NOT_FOUND,"Craft not found")
  }

  await prisma.craft.delete({
    where: { id },
  });
};

export const CraftServices = {
  createCraft,
  getAllCrafts,
  getCraftById,
  updateCraft,
  deleteCraft,
};
