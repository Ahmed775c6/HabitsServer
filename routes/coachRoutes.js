import express from 'express';
import { 
  saveCoach, 
  getCoach, 
  deleteCoach, 
  getMessages, 
  deleteMessages, 
  sendMessage,
  uploadCoachAvatar
} from '../controllers/coachController.js';
import { protect } from '../middelware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getCoach);
router.post('/', uploadCoachAvatar.single('avatar'), saveCoach);
router.delete('/', deleteCoach);

router.get('/messages', getMessages);
router.delete('/messages', deleteMessages);
router.post('/messages', sendMessage);

export default router;