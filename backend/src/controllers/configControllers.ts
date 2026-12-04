import { Config } from "../models/Config";

import type { Request, Response } from "express";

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
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, message: "Incorrect code, try again" });
  }
};

export const debugConfig = async (_req: Request, res: Response) => {
  const all = await Config.find({}).lean();
  res.json(all);
};
