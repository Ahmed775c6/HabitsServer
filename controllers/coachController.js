import Coach from '../models/Coach.js';
import Message from '../models/Message.js';
import Habit from '../models/Habit.js';
import HabitLog from '../models/Habitlog.js';
import { chatCompletion, SYSTEM_PROMPTS } from '../utils/aiService.js';
import { lastNDays, calcStreak } from '../utils/dateHelpers.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Configure multer for coach avatar uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/coach-avatars/';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'coach-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'));
  }
};

export const uploadCoachAvatar = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: fileFilter
});

// Create or update coach
export const saveCoach = async (req, res) => {
  try {
    const { name, gender, description } = req.body;
    
    if (!name || !gender || !description) {
      return res.status(400).json({ message: "Please provide name, gender, and description" });
    }
    
    let coach = await Coach.findOne({ userId: req.user._id, isActive: true });
    
    if (coach) {
      // Update existing coach
      coach.name = name;
      coach.gender = gender;
      coach.description = description;
      if (req.file) {
        // Delete old avatar if exists
        if (coach.avatarUrl) {
          const oldPath = path.join(process.cwd(), coach.avatarUrl);
          if (fs.existsSync(oldPath)) {
            fs.unlinkSync(oldPath);
          }
        }
        coach.avatarUrl = `/uploads/coach-avatars/${req.file.filename}`;
      }
      await coach.save();
    } else {
      // Create new coach
      coach = await Coach.create({
        userId: req.user._id,
        name,
        gender,
        description,
        avatarUrl: req.file ? `/uploads/coach-avatars/${req.file.filename}` : null
      });
    }
    
    res.json({ coach });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Get user's coach
export const getCoach = async (req, res) => {
  try {
    const coach = await Coach.findOne({ userId: req.user._id, isActive: true });
    res.json({ coach });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete coach
export const deleteCoach = async (req, res) => {
  try {
    const coach = await Coach.findOne({ userId: req.user._id, isActive: true });
    if (!coach) {
      return res.status(404).json({ message: "Coach not found" });
    }
    
    // Delete avatar if exists
    if (coach.avatarUrl) {
      const avatarPath = path.join(process.cwd(), coach.avatarUrl);
      if (fs.existsSync(avatarPath)) {
        fs.unlinkSync(avatarPath);
      }
    }
    
    // Delete all messages for this coach
    await Message.deleteMany({ coachId: coach._id });
    
    // Delete coach
    await coach.deleteOne();
    
    res.json({ message: "Coach deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Get conversation history
export const getMessages = async (req, res) => {
  try {
    const coach = await Coach.findOne({ userId: req.user._id, isActive: true });
    if (!coach) {
      return res.json({ messages: [] });
    }
    
    const messages = await Message.find({ 
      userId: req.user._id, 
      coachId: coach._id 
    }).sort({ createdAt: 1 });
    
    res.json({ messages });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete all messages
export const deleteMessages = async (req, res) => {
  try {
    const coach = await Coach.findOne({ userId: req.user._id, isActive: true });
    if (!coach) {
      return res.status(404).json({ message: "Coach not found" });
    }
    
    await Message.deleteMany({ coachId: coach._id });
    res.json({ message: "Messages deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// Send message and get AI response
export const sendMessage = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ message: "Please provide a message" });
    }
    
    const coach = await Coach.findOne({ userId: req.user._id, isActive: true });
    if (!coach) {
      return res.status(404).json({ message: "Please create a coach first" });
    }
    
    // Save user message
    const userMessage = await Message.create({
      userId: req.user._id,
      coachId: coach._id,
      role: 'user',
      content: message
    });
    
    // Get user's habit data for context
    const habits = await Habit.find({ userId: req.user._id, isArchived: false });
    const last30Days = lastNDays(30);
    const logs = await HabitLog.find({
      userId: req.user._id,
      completedDate: { $gte: last30Days[0], $lte: last30Days[last30Days.length - 1] }
    });
    
    // Get recent conversation (last 10 messages for context)
    const recentMessages = await Message.find({ 
      userId: req.user._id, 
      coachId: coach._id 
    }).sort({ createdAt: -1 }).limit(10);
    
    // Build context
    let habitsContext = "";
    let totalCompletions = 0;
    
    for (const habit of habits) {
      const habitLogs = logs.filter(l => l.habitId.toString() === habit._id.toString());
      const streak = calcStreak(habitLogs.map(l => l.completedDate).sort().reverse());
      totalCompletions += habitLogs.length;
      
      habitsContext += `
- ${habit.name} (${habit.category}): 
  * Completed ${habitLogs.length} times in last 30 days
  * Current streak: ${streak.current} days
  * Target: ${habit.targetDays} days/week
  * Frequency: ${habit.frequency}`;
    }
    
    const completionRate = habits.length ? Math.round((totalCompletions / (habits.length * 30)) * 100) : 0;
    
    // Build conversation history
    let conversationHistory = "";
    for (const msg of recentMessages.reverse()) {
      conversationHistory += `${msg.role === 'user' ? 'User' : coach.name}: ${msg.content}\n`;
    }
    
    const systemPrompt = `You are ${coach.name}, a ${coach.gender} AI habit coach. 
Your personality and approach: ${coach.description}

User's Habit Data:
${habitsContext || "No habits created yet. Encourage them to start with small, simple habits."}

Overall Stats:
- Total habits: ${habits.length}
- Overall completion rate (last 30 days): ${completionRate}%

Conversation History (recent):
${conversationHistory}

Guidelines:
1. Be empathetic, encouraging, and personalized in your responses
2. Reference specific habits and numbers from their data when relevant
3. Give actionable advice based on their patterns
4. If they're struggling, focus on small wins and consistency over perfection
5. Celebrate their progress and streaks
6. Keep responses concise but meaningful (2-4 sentences usually)
7. Ask questions to understand their challenges better

Respond as ${coach.name} would, being warm, supportive, and practical.`;
    
    // Get AI response
    const { content: aiResponse } = await chatCompletion({
      system: systemPrompt,
      user: message,
      temperature: 0.8
    });
    
    // Save coach response
    const coachMessage = await Message.create({
      userId: req.user._id,
      coachId: coach._id,
      role: 'coach',
      content: aiResponse,
      context: {
        habitsCount: habits.length,
        completionRate
      }
    });
    
    res.json({ 
      userMessage, 
      coachMessage 
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};