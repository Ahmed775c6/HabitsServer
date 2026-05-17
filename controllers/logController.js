import HabitLog from "../models/Habitlog.js";
import Habit from "../models/Habit.js";
import { todayKey, last90Days, lastNDays, calcStreak } from "../utils/dateHelpers.js";

export const markComplete = async (req, res) => {
    try{
        const {habitId, date} = req.body;
const completedDate = date || todayKey();
    const habit = await Habit.findOne({_id : habitId, userId : req.user._id});
    if(!habit){
        return res.status(404).json({message : "Habit not found"});
    }
    const log = await HabitLog.findOneAndUpdate({
        userId : req.user._id,
        habitId,
        completedDate
    }, {
        $set: {
            userId : req.user._id,
            habitId,
            completedDate
        }
    }, {upsert : true , new : true});
 
        res.status(200).json(log);
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};
export const unmarkComplete = async (req, res) => {
    try{
        const {habitId, date} = req.body;
  const completedDate = date || todayKey();
    const habit = await Habit.findOne({_id : habitId, userId : req.user._id});
    if(!habit){
        return res.status(404).json({message : "Habit not found"});
    }
    await HabitLog.findOneAndDelete({
        userId : req.user._id,
        habitId,
        completedDate
    });
 
        res.status(200).json({message : "Habit unmarked as complete for today"});
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};

export const getToday = async (req, res) => {
    try {
   const logs = await HabitLog.find({ userId: req.user._id, completedDate: todayKey() });
        res.json(logs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error" });
    }
};
export const getRange = async(req,res)=>{
    try{

const {start , end} = req.query;
if(!start || !end){
    return res.status(400).json({message : "Please provide start and end date"});
}
const logs = await HabitLog.find({
    userId : req.user._id,
    completedDate : {
        $gte : start,
        $lte : end
    }
});
res.json(logs);

    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
}
export const getHeatmap = async(req,res)=>{
try {
const days = lastNDays(90);
const logs = await HabitLog.find({
    userId : req.user._id,
    completedDate : {
        $gte : days[0],
        $lte : days[days.length - 1]
    }
});
const counts = {}
for(const d of days) counts[d] = 0;
for (const l of logs) counts[l.completedDate] = (counts[l.completedDate] || 0) + 1;
const data = days.map((d) => ({ date: d, count: counts[d] || 0 }));
res.json(data);
}catch(error){
    console.error(error);
    res.status(500).json({message : "Server error"});   }


}
export const getHabitsStats = async(req,res)=>{
try{
const habit = await Habit.findOne({_id : req.params.id, userId : req.user._id});
if(!habit){
    return res.status(404).json({message : "Habit not found"});
}
const logs = await HabitLog.find({habitId : habit._id, userId : req.user._id}).sort({completedDate : -1});

const dateKeys = logs.map((l) => l.completedDate);
const {current , longest} = calcStreak(dateKeys);


const createdKey = habit.createdAt.toISOString().slice(0,10);
const today = todayKey();
const start = new Date(createdKey) ;
const end= new Date(today);
const totalDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
const completedDays = Math.round((logs.length / totalDays) * 100);
const monthly = {};
for (const l of logs){
    const month = l.completedDate.slice(0,7);
    monthly[month] = (monthly[month] || 0) + 1;
}


res.json({habit, totalCompletions: logs.length, currentStreak : current, longestStreak : longest, completionRate , monthly});

}catch(err){
    console.error(err);
    res.status(500).json({message : "Server error"});
}


}
export const getAllStats = async(req,res)=>{
    try{
const habits = await Habit.find({userId : req.user._id , isArchived : false});
const days = lastNDays(90);
const logs = await HabitLog.find({
    userId : req.user._id,
    completedDate : {
        $gte : days[0],
        $lte : days[days.length - 1]
    }
});

const perHabit = habits.map((h)=>{
    const hLogs = logs.filter(l => l.habitId.toString() === h._id.toString());
    const keys = hLogs.map((l) => l.completedDate).sort().reverse();
    const {current, longest} = calcStreak(keys);
    return {
        habitId : h._id,
        name : h.name,
        currentStreak : current,
        longestStreak : longest,
        color : h.color,
        icon : h.icon,
        category : h.category,

        completions30d : hLogs.length
    }

})

res.json({perHabit , days});
    }catch(err){
        console.error(err);
        res.status(500).json({message : "Server error"});
    }
}