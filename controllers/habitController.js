import Habit from "../models/Habit.js";
import HabitLog from "../models/Habitlog.js";


export const getHabits = async (req, res) => {
try{
    const {includeArchived} = req.query;
    const filter = {userId : req.user._id};
    if(includeArchived !== "true"){
        filter.archived = false;
    }
    const habits = await Habit.find(filter).sort({ order: 1, createdAt: 1 });
    res.status(200).json(habits);

}catch(err){
    console.error(err);
    res.status(500).json({message : "Server error"});
}
};

export const createHabit = async (req, res) => {
    try{
        const {name, description , category, frequency , targetDays , color, icon,} = req.body;
        if(!name){
            return res.status(400).json({message : "Name is required"});
        }
   const count = await Habit.countDocuments({userId : req.user._id});
        const habit = new Habit({
            userId : req.user._id,
            name,
            description,
            category,
            frequency,
            targetDays,
            color,
            icon,
            order : count
        });
        await habit.save();
        res.status(201).json(habit);
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};

export const deleteHabit = async (req, res) => {
    try{
        const habit = await Habit.findOne({_id : req.params.id, userId : req.user._id});
        if(!habit){
            return res.status(404).json({message : "Habit not found"});
        }
        
        // Fix: Use deleteOne() instead of delete()
        await habit.deleteOne();
        // OR use: await habit.remove(); (deprecated in newer Mongoose versions)
      
        res.status(200).json({message : "Habit deleted"});
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};      
export const updateHabit = async (req, res) => {
    try{
        const habit = await Habit.findOne({_id : req.params.id, userId : req.user._id});
        if(!habit){
            return res.status(404).json({message : "Habit not found"});
        }
        const fieldsToUpdate = ['name', 'description', 'category', 'frequency', 'targetDays', 'color', 'icon', "order"];
        fieldsToUpdate.forEach(field => {
            if(req.body[field] !== undefined) {
                habit[field] = req.body[field];
            }
        });


        await habit.save();
        res.status(200).json(habit);
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};

export const archiveHabit = async (req, res) => {
    try{
        const habit = await Habit.findOne({_id : req.params.id, userId : req.user._id});
        if(!habit){
            return res.status(404).json({message : "Habit not found"});
        }
        habit.isArchived = !habit.isArchived;
        await habit.save();
        res.status(200).json(habit);
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};
export const reorderHabits = async (req, res) => {
    try{
        const {order} = req.body;
if(!Array.isArray(order)){
    return res.status(400).json({message : "orderedIds must be an array"});
}
await Promise.all(order.map((id, index) =>
    Habit.updateOne({_id : id, userId : req.user._id}, {$set : {order : index}})
));
const habits = await Habit.find({userId : req.user._id}).sort({order : 1});
res.status(200).json({message : "Habits reordered"});

    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};