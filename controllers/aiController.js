import Habit from "../models/Habit.js";
import HabitLog from "../models/Habitlog.js";
import AIInsight from "../models/AIInsight.js";

import { chatCompletion , SYSTEM_PROMPTS } from "../utils/aiService.js";
import { lastNDays , calcStreak , todayKey } from "../utils/dateHelpers.js";
import { HarmBlockThreshold } from "@google/genai";

const buildWeeklyContext = async(userId) =>{
    const habits = await Habit.find({userId , isArchived : false});
    const days = lastNDays(7);
    const logs = await HabitLog.find({
        userId,
        completedDate : {$gte : days[0] , $lte : days[days.length - 1]}
    });
    const preHabit = habits.map((h)=>{
        const completed = logs.filter((l) => l.habitId.toString() === h._id.toString()).length;

        return {
            name : h.name, category :h.category, frequency : h.frequency, targetDays : h.targetDays, completedDays : completed,
        }
    })

return {days , preHabit}
}
export const WeeklyReport = async (req,res)=>{
try{

const ctx = await buildWeeklyContext(req.user._id);
if(!ctx.preHabit.length){
    return res.json({content : "Not enough data to generate insights. Please log some habits this week!"});
}

const habitLines = ctx.preHabit
    .map(h => `- ${h.name} (${h.category}), ${h.frequency}: completed ${h.completedDays} of the past 7 days, target ${h.targetDays} days`)
    .join("\n");

const userMsg = `Here is the user's habit data for the past 7 days (${ctx.days[0]} to ${ctx.days[6]}):\n${habitLines}`;

const {content} = await chatCompletion({
    system : SYSTEM_PROMPTS.weekly,
    user : userMsg,

});
await AIInsight.create({
    userId : req.user._id,
    type : "weekly",
    content
})
res.json({content});
}catch(err){
    console.error(err);
    res.status(500).json({message : "Server error"});
}

}

export const suggestHabits = async (req, res) => {
  try {
    const { goals, productiveTime, struggles } = req.body;
    
    // Validate input
    if (!goals || !productiveTime || !struggles) {
      return res.status(400).json({ 
        message: "Please provide goals, productiveTime, and struggles" 
      });
    }
    
    const userMsg = `The user's goals are: ${goals}. Their most productive time of day is: ${productiveTime}. They struggle with: ${struggles}. 
    
    Based on this information, suggest 5 habits they could adopt to improve their productivity and well-being.
    
    Return your response as a JSON object with this exact structure:
    {
      "suggestions": [
        {
          "name": "habit name",
          "description": "detailed description of the habit",
          "frequency": "daily" or "weekly",
          "category": "Health" or "Productivity" or "Learning" or "Mindfulness" or "Other",
          "icon": "single emoji",
          "color": "hex color code",
          "reason": "why this habit would help"
        }
      ]
    }
    
    Make sure your response is ONLY valid JSON, no other text before or after.`;
    
    const { content } = await chatCompletion({
      system: SYSTEM_PROMPTS.suggestion,
      user: userMsg,
      temperature: 0.7,
    });
    
    let suggestions = [];
    
    // Clean the response
    let cleanedContent = content.trim();
    
    // Remove markdown code blocks if present
    cleanedContent = cleanedContent.replace(/```json\s*/g, '');
    cleanedContent = cleanedContent.replace(/```\s*/g, '');
    
    // Try to extract JSON if there's extra text
    const jsonMatch = cleanedContent.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanedContent = jsonMatch[0];
    }
    
    try {
      const parsed = JSON.parse(cleanedContent);
      suggestions = parsed.suggestions || [];
    } catch (err) {
      console.error("Error parsing AI response: ", err);
      console.log("Raw content:", content);
      
      // Fallback suggestions if parsing fails
      suggestions = [
        {
          name: "Morning hydration",
          description: "Drink a glass of water immediately after waking up",
          frequency: "daily",
          category: "Health",
          icon: "💧",
          color: "#0ea5e9",
          reason: "Hydration boosts energy and cognitive function throughout the day"
        },
        {
          name: "Focused work session",
          description: `Use your most productive time (${productiveTime}) to work on your most important goal: ${goals.split(',')[0]}`,
          frequency: "daily",
          category: "Productivity",
          icon: "🎯",
          color: "#6366f1",
          reason: "Aligning work with your natural energy peaks maximizes output"
        },
        {
          name: "Evening reflection",
          description: "Spend 5 minutes journaling about what went well and what could improve",
          frequency: "daily",
          category: "Mindfulness",
          icon: "📝",
          color: "#8b5cf6",
          reason: "Regular reflection builds self-awareness and identifies growth opportunities"
        },
        {
          name: "Learning block",
          description: "Dedicate 20 minutes daily to learning something related to your goals",
          frequency: "daily",
          category: "Learning",
          icon: "📚",
          color: "#10b981",
          reason: "Consistent learning compounds knowledge and skills over time"
        },
        {
          name: "Overcoming procrastination",
          description: `When facing ${struggles}, use the 5-minute rule: commit to just 5 minutes of the task`,
          frequency: "daily",
          category: "Productivity",
          icon: "⚡",
          color: "#f59e0b",
          reason: "Small starts overcome inertia and often lead to continued momentum"
        }
      ];
    }
    
    // Ensure we have exactly 5 suggestions (or as many as possible)
    suggestions = suggestions.slice(0, 5);
    
    // Save to database
    await AIInsight.create({
      userId: req.user._id,
      type: "suggestion",
      content: JSON.stringify({ suggestions }),
      meta: { goals, productiveTime, struggles }
    });
    
    res.json({ suggestions });
    
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};
export const recoveryPlan = async (req,res)=>{
    try{
const {habitId} = req.body;
const habit = await Habit.findOne({_id : habitId, userId : req.user._id});
if(!habit){
    return res.status(404).json({message : "Habit not found"});
}
const logs = await HabitLog.find({habitId : habit._id, userId : req.user._id}).sort({completedDate : -1});
const keys  = logs.map((l) => l.completedDate);
const {current, longest} = calcStreak(keys);

const useMsg = `The user has a habit called "${habit.name}" which is a ${habit.category} habit with a frequency of ${habit.frequency}. Their target is to complete it ${habit.targetDays} days per week. Currently, they have a streak of ${current} days and their longest streak is ${longest} days. Based on this information, suggest a recovery plan to help them get back on track and build momentum. Be specific and actionable in your suggestions.`;

const {content} = await chatCompletion({
    system : SYSTEM_PROMPTS.recovery,
    user : useMsg,
});
await AIInsight.create({
    userId : req.user._id,
    type : "recovery",
    content,
    meta : {habitId}
})
res.json({content});


    }catch(err){
 console.error(err);
    res.status(500).json({message : "Server error"});

    }

}
export const chatAnalysis = async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) {
      return res.status(400).json({ message: "Please provide a question for analysis" });
    }
    
    const habits = await Habit.find({ userId: req.user._id, isArchived: false });
    if (!habits.length) {
      return res.json({ 
        content: "You don't have any habits yet. Create some habits to get personalized insights!" 
      });
    }
    
    const days = lastNDays(30);
    const logs = await HabitLog.find({
      userId: req.user._id,
      completedDate: { $gte: days[0], $lte: days[days.length - 1] }
    });
    
    // Build a more comprehensive context
    const context = habits.map((h) => {
      const hLogs = logs.filter((l) => l.habitId.toString() === h._id.toString());
      const byDow = [0, 0, 0, 0, 0, 0, 0];
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      
      for (const l of hLogs) {
        const dow = new Date(l.completedDate).getDay();
        byDow[dow] += 1;
      }
      
      // Create a readable format for each habit
      const dayStats = dayNames.map((day, index) => `${day}: ${byDow[index]} completions`).join(", ");
      
      return `Habit: "${h.name}" (${h.category})
        - Frequency: ${h.frequency}
        - Target days per week: ${h.targetDays}
        - Completions by day of week: ${dayStats}
        - Total completions in last 30 days: ${hLogs.length}`;
    }).join("\n\n");
    
    // Calculate overall completion statistics
    const totalPossibleCompletions = habits.length * 30;
    const totalActualCompletions = logs.length;
    const completionRate = ((totalActualCompletions / totalPossibleCompletions) * 100).toFixed(1);
    
    const userMsg = `User Question: "${question}"
    
User's Habit Data (Last 30 Days):
${context}

Overall Statistics:
- Total habits: ${habits.length}
- Total possible completions (30 days): ${totalPossibleCompletions}
- Actual completions: ${totalActualCompletions}
- Overall completion rate: ${completionRate}%

Please answer the user's question based on this habit tracking data. Provide specific, actionable insights and reference actual numbers from their data when possible.`;
    
    const { content } = await chatCompletion({
      system: SYSTEM_PROMPTS.chat,
      user: userMsg,
      temperature: 0.7,
    });
    
    // Save the insight
    await AIInsight.create({
      userId: req.user._id,
      type: "chat",
      content: content,
      meta: { question }
    });
    
    res.json({ content });
    
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};



export const morningMotivation = async(req,res)=>{
try{

const habits = await Habit.find({userId : req.user._id , isArchived : false});
if(!habits.length){
    return res.json({content : "No habits found. Please create some habits to receive morning motivation!"});  
} 

const days = lastNDays(30)
const logs = await HabitLog.find({
    userId : req.user._id,
    completedDate : {$gte : days[0] , $lte : days[days.length - 1]}
})  

const ctx = habits.map((h)=>{
    const hLogs = logs.filter((l) => l.habitId.toString() === h._id.toString()).map((l) => l.completedDate).sort().reverse();

   const {current} = calcStreak(hLogs);
   return `Habit: ${h.name} (${h.category}), current streak: ${current} days.`}).join("\n");


const today = todayKEy()
const todayLogs = logs.filter((l) => l.completedDate === today);
const done = todayLogs.length;
const total = habits.length;

const userMsg = `Today's habits and streaks:\n${ctx}\n\nDone today : ${done} / ${total} .Whrite the morning motivation message for the user based on this information. Be encouraging and specific to their current progress.`;

const {content} = await chatCompletion({
    system : SYSTEM_PROMPTS.morning,
    user : userMsg,
    temperature : 0.8,
});
await AIInsight.create({
    userId : req.user._id,
    type : "morning",
    content,
})
res.json({content});

}catch(err){
    console.error(err);
    res.status(500).json({message : "Server error"});
}

}