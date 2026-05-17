import express from 'express';
import {
  getSubscription,
  createCheckoutSession,
  createPortalSession,
  cancelSubscription
} from '../controllers/subscriptionController.js';
import { protect } from "../middelware/auth.js";

const router = express.Router();

router.use(protect);

router.get('/subscription', getSubscription);
router.post('/create-checkout', createCheckoutSession);
router.post('/create-portal', createPortalSession);
router.post('/cancel', cancelSubscription);

export default router;