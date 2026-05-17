import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  stripeCustomerId: {
    type: String,
    required: true
  },
  stripeSubscriptionId: {
    type: String,
    default: null
  },
  plan: {
    type: String,
    enum: ['free', 'pro', 'premium'],
    default: 'free'
  },
  status: {
    type: String,
    enum: ['active', 'canceled', 'past_due', 'trialing', 'incomplete'],
    default: 'active'
  },
  currentPeriodStart: {
    type: Date,
    default: Date.now
  },
  currentPeriodEnd: {
    type: Date,
    default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  },
  cancelAtPeriodEnd: {
    type: Boolean,
    default: false
  },
  features: {
    maxHabits: { type: mongoose.Schema.Types.Mixed, default: 5 },
    aiInsights: { type: Boolean, default: false },
    advancedAnalytics: { type: Boolean, default: false },
    coachAccess: { type: Boolean, default: false },
    exportData: { type: Boolean, default: false },
    prioritySupport: { type: Boolean, default: false }
  }
}, {
  timestamps: true
});

// Add index for faster queries
subscriptionSchema.index({ userId: 1 });
subscriptionSchema.index({ stripeCustomerId: 1 });
subscriptionSchema.index({ stripeSubscriptionId: 1 });

const Subscription = mongoose.model('Subscription', subscriptionSchema);
export default Subscription;