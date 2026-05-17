import express from "express";
import { register, login, me, updateProfile , uploadAvatar , uploadUserAvatar , removeAvatar } from "../controllers/authController.js";
import { protect } from "../middelware/auth.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, me);
router.put("/profile", protect, updateProfile);


router.put('/profile', updateProfile);
router.post('/upload-avatar', protect, uploadAvatar.single('avatar'), uploadUserAvatar);
router.delete('/avatar', protect, removeAvatar);

export default router;