import { Config } from "../models/Config";
import Member from "../models/Member";
import { getPresignedImageUrl } from "../utils/s3";

import type { Request, Response } from "express";

declare module "express-session" {
  // Module augmentation requires an interface.
  // eslint-disable-next-line ts/consistent-type-definitions
  interface SessionData {
    codeVerified?: boolean;
    memberId?: string;
  }
}

type authVerifyBody = {
  code: string;
  accountType: "admin" | "member";
};

export const authVerify = async (req: Request, res: Response) => {
  const { code, accountType } = req.body as authVerifyBody;
  const config = await Config.findOne({ key: accountType }).lean();
  const correctCode = config?.value;

  if (!correctCode) {
    res.status(500).json({ success: false, message: "Server misconfigured" });
    return;
  }

  if (code === correctCode) {
    if (accountType === "member") {
      req.session.codeVerified = true;
    }

    await new Promise<void>((resolve, reject) => {
      req.session.save((error) => (error ? reject(error) : resolve()));
    });

    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, message: "Incorrect code, try again" });
  }
};

type SelectMemberBody = {
  memberId: string;
};

export const selectMember = async (req: Request, res: Response) => {
  if (!req.session.codeVerified) {
    res.status(401).json({ success: false, message: "Code must be verified first" });
    return;
  }

  const { memberId } = req.body as SelectMemberBody;
  const member = await Member.findById(memberId);

  if (!member) {
    res.status(404).json({ success: false, message: "Member not found" });
    return;
  }

  req.session.memberId = member._id.toString();

  await new Promise<void>((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });

  res.json({ success: true, member });
};

export const getSessionMember = async (req: Request, res: Response) => {
  if (!req.session.codeVerified || !req.session.memberId) {
    res.status(401).json({ success: false, message: "No member is selected" });
    return;
  }

  const member = await Member.findById(req.session.memberId);

  if (!member) {
    res.status(404).json({ success: false, message: "Selected member not found" });
    return;
  }

  const { photoKey, ...memberData } = member.toObject();
  const photoUrl = photoKey ? await getPresignedImageUrl(photoKey) : null;

  res.json({ success: true, member: { ...memberData, photoUrl } });
};

export const debugConfig = async (_req: Request, res: Response) => {
  const all = await Config.find({}).lean();
  res.json(all);
};
