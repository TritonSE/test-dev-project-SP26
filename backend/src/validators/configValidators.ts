import { body, validationResult } from "express-validator";

import type { NextFunction, Request, Response } from "express";

const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

export const validateSelectMemberBody = [
  body("memberId").isMongoId().withMessage("memberId must be a valid MongoDB ID").bail(),
  handleValidationErrors,
];

export const validateAuthVerifyBody = [
  body("code")
    .isString()
    .withMessage("code must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("code cannot be empty nor only whitespace")
    .bail(),
  body("accountType")
    .isIn(["admin", "member"])
    .withMessage("accountType must be either 'admin' or 'member'")
    .bail(),
  handleValidationErrors,
];
