import express from "express";
import { getHabits, createHabit, deleteHabit, updateHabit, archiveHabit, reorderHabits } from "../controllers/habitController.js";
import { protect } from "../middelware/auth.js";

const router = express.Router();

router.use(protect);

router.get("/", getHabits);
router.post("/", createHabit);
router.delete("/:id", deleteHabit);
router.put("/:id", updateHabit);
router.put("/:id/archive", archiveHabit);
router.put("/reorder", reorderHabits);

export default router;