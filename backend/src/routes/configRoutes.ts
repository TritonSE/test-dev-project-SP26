import express from "express";

import { authVerify, debugConfig } from "../controllers/configControllers";
import { validateAuthVerifyBody } from "../validators/configValidators";

const router = express.Router();

router.post("/verify", validateAuthVerifyBody, authVerify);
router.get("/debug", debugConfig);

export default router;
