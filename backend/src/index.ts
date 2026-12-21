import "dotenv/config";
import MongoStore from "connect-mongo";
import cors from "cors";
import express from "express";
import session from "express-session";
import multer from "multer";

import { database_url, frontend_origin, session_secret } from "./config";
import configRouter from "./routes/configRoutes";
import membersRouter from "./routes/memberRoutes";
import rankingsRouter from "./routes/rankingRoutes";
import submissionsRouter from "./routes/submissionRoutes";
import teamsRouter from "./routes/teamRoutes";

import type { ErrorRequestHandler, Request, Response } from "express";

const app = express();

app.use(
  cors({
    origin: frontend_origin,
    credentials: true,
  }),
);

app.use(express.json());

app.use(
  session({
    secret: session_secret,
    store: MongoStore.create({
      mongoUrl: database_url,
      collectionName: "sessions",
      ttl: 60 * 60 * 24 * 7,
    }),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

app.use("/api/members", membersRouter);
app.use("/api/rankings", rankingsRouter);
app.use("/api/submissions", submissionsRouter);
app.use("/api/teams", teamsRouter);

app.use("/api/config", configRouter);

app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "TSE Social Points API is running!" });
});

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    res.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof Error && error.message === "Only image files are allowed.") {
    res.status(400).json({ error: "Only image files up to 10 MB are allowed." });
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Internal server error" });
};

app.use(handleError);

export default app;
