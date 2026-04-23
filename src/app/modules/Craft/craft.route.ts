import express from "express";
import { CraftController } from "./craft.controller";
import { upload } from "../../utils/multer";

const uploadSingle = upload.single("image")

const router = express.Router();

router.post("/", uploadSingle, CraftController.createCraft);
router.get("/", CraftController.getAllCrafts);
router.get("/:id", CraftController.getCraftById);
router.patch("/:id", uploadSingle, CraftController.updateCraft);
router.delete("/:id", CraftController.deleteCraft);

export const CraftRoutes = router;
