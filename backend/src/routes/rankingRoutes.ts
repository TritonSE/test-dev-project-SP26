import express from "express";

import { createRanking, deleteRanking, getRankings } from "../controllers/rankingControllers";

const router = express.Router();

router.get("/", getRankings);
router.post("/", createRanking);
router.delete("/:id", deleteRanking);

export default router;
