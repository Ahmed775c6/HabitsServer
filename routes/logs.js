import express from "express";
import { markComplete , unmarkComplete , getToday , getRange , getHeatmap , getHabitsStats , getAllStats  } from "../controllers/logController.js";
import { protect } from "../middelware/auth.js";

const router = express.Router();

router.use(protect);

router.post("/", markComplete);
router.delete("/", unmarkComplete);
router.get("/today", getToday);
router.get("/range", getRange);
router.get("/heatmap", getHeatmap);
router.get("/stats/:habitId", getHabitsStats);
router.get("/stats", getAllStats);

export default router;