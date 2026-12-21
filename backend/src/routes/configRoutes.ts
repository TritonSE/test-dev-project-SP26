import express from "express";

import {
  authVerify,
  debugConfig,
  getSessionMember,
  selectMember,
} from "../controllers/configControllers";
import { validateAuthVerifyBody, validateSelectMemberBody } from "../validators/configValidators";

const router = express.Router();

router.post("/verify", validateAuthVerifyBody, authVerify);
router.post("/select-member", validateSelectMemberBody, selectMember);
router.get("/session-member", getSessionMember);
router.get("/debug", debugConfig);

export default router;
