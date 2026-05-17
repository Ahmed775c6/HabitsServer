import Stripe from 'stripe';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Plan configurations
const PLANS = {
  free: {
    name: 'Free',
    price: 0,
    features: {
      maxHabits: 5,
      aiInsights: false,
      advancedAnalytics: false,
      coachAccess: false,
      exportData: false,
      prioritySupport: false
    },
    priceId: null
  },
  pro: {
    name: 'Pro',
    price: 9.99,
    features: {
      maxHabits: 20,
      aiInsights: true,
      advancedAnalytics: true,
      coachAccess: true,
      exportData: true,
      prioritySupport: false
    },
    priceId: process.env.STRIPE_PRO_PRICE_ID
  },
  premium: {
    name: 'Premium',
    price: 19.99,
    features: {
      maxHabits: 'unlimited',
      aiInsights: true,
      advancedAnalytics: true,
      coachAccess: true,
      exportData: true,
      prioritySupport: true
    },
    priceId: process.env.STRIPE_PREMIUM_PRICE_ID
  }
};

// Create or get subscription
export const getSubscription = async (req, res) => {
  try {
    let subscription = await Subscription.findOne({ userId: req.user._id });
    
    if (!subscription) {
      // Create a new Stripe customer
      const customer = await stripe.customers.create({
        email: req.user.email,
        name: req.user.name,
        metadata: {
          userId: req.user._id.toString()
        }
      });
      
      subscription = await Subscription.create({
        userId: req.user._id,
        stripeCustomerId: customer.id,
        plan: 'free',
        features: PLANS.free.features
      });
    }
    
    res.json({ subscription, plans: PLANS });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create checkout session
export const createCheckoutSession = async (req, res) => {
  try {
    const { planId, successUrl, cancelUrl } = req.body;
    
    if (!PLANS[planId] || !PLANS[planId].priceId) {
      return res.status(400).json({ message: 'Invalid plan' });
    }
    
    let subscription = await Subscription.findOne({ userId: req.user._id });
    
    if (!subscription) {
      const customer = await stripe.customers.create({
        email: req.user.email,
        name: req.user.name,
        metadata: { userId: req.user._id.toString() }
      });
      
      subscription = await Subscription.create({
        userId: req.user._id,
        stripeCustomerId: customer.id,
        plan: 'free',
        features: PLANS.free.features
      });
    }
    
    const session = await stripe.checkout.sessions.create({
      customer: subscription.stripeCustomerId,
      payment_method_types: ['card'],
      line_items: [{
        price: PLANS[planId].priceId,
        quantity: 1
      }],
      mode: 'subscription',
      success_url: successUrl || `${process.env.FRONTEND_URL}/dashboard?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl || `${process.env.FRONTEND_URL}/pricing`,
      metadata: {
        userId: req.user._id.toString(),
        planId
      }
    });
    
    res.json({ sessionId: session.id, url: session.url });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create portal session (for managing subscription)
export const createPortalSession = async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ userId: req.user._id });
    
    if (!subscription || !subscription.stripeCustomerId) {
      return res.status(400).json({ message: 'No subscription found' });
    }
    
    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${process.env.FRONTEND_URL}/dashboard`
    });
    
    res.json({ url: session.url });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Cancel subscription
export const cancelSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ userId: req.user._id });
    
    if (!subscription || !subscription.stripeSubscriptionId) {
      return res.status(400).json({ message: 'No active subscription' });
    }
    
    // Cancel at period end
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true
    });
    
    subscription.cancelAtPeriodEnd = true;
    await subscription.save();
    
    res.json({ message: 'Subscription will be canceled at period end' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Webhook handler
export const handleWebhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  
  switch (event.type) {
    case 'checkout.session.completed':
      const session = event.data.object;
      await handleCheckoutSessionCompleted(session);
      break;
      
    case 'invoice.payment_succeeded':
      const invoice = event.data.object;
      await handlePaymentSucceeded(invoice);
      break;
      
    case 'customer.subscription.updated':
      const subscription = event.data.object;
      await handleSubscriptionUpdated(subscription);
      break;
      
    case 'customer.subscription.deleted':
      const deletedSubscription = event.data.object;
      await handleSubscriptionDeleted(deletedSubscription);
      break;
  }
  
  res.json({ received: true });
};

// Helper functions
async function handleCheckoutSessionCompleted(session) {
  const { userId, planId } = session.metadata;
  const subscription = await Subscription.findOne({ userId });
  
  if (subscription) {
    subscription.plan = planId;
    subscription.stripeSubscriptionId = session.subscription;
    subscription.status = 'active';
    subscription.currentPeriodStart = new Date();
    subscription.currentPeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    subscription.cancelAtPeriodEnd = false;
    subscription.features = PLANS[planId].features;
    await subscription.save();
    
    // Update user's plan in User model
    await User.findByIdAndUpdate(userId, { plan: planId });
  }
}

async function handleSubscriptionUpdated(stripeSubscription) {
  const subscription = await Subscription.findOne({ 
    stripeSubscriptionId: stripeSubscription.id 
  });
  
  if (subscription) {
    subscription.status = stripeSubscription.status;
    subscription.currentPeriodStart = new Date(stripeSubscription.current_period_start * 1000);
    subscription.currentPeriodEnd = new Date(stripeSubscription.current_period_end * 1000);
    subscription.cancelAtPeriodEnd = stripeSubscription.cancel_at_period_end;
    await subscription.save();
  }
}

async function handleSubscriptionDeleted(stripeSubscription) {
  const subscription = await Subscription.findOne({ 
    stripeSubscriptionId: stripeSubscription.id 
  });
  
  if (subscription) {
    subscription.plan = 'free';
    subscription.status = 'canceled';
    subscription.features = PLANS.free.features;
    await subscription.save();
    
    await User.findByIdAndUpdate(subscription.userId, { plan: 'free' });
  }
}