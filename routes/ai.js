import express from "express";
import { WeeklyReport , suggestHabits,recoveryPlan , chatAnalysis , morningMotivation } from "../controllers/aiController.js";
import { protect } from "../middelware/auth.js";

const router = express.Router();

router.use(protect);

router.post("/weekly-report", WeeklyReport);
router.post("/recovery-plan", recoveryPlan);
router.post("/chat", chatAnalysis);
router.get("/morning", morningMotivation);
router.post("/suggest-habits", suggestHabits);

export default router;