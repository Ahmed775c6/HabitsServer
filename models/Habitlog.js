import mongoose from "mongoose";

const habitLogSchema = new mongoose.Schema({
    habitId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Habit",
        required : true,
        index : true,
    },
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
        required : true,
        index : true,
    },
    completedDate : {
        type : String,
        required : true
    },
    notes : {
        type : String,
      default : "",
    }
},{
    timestamps : true
});
habitLogSchema.index({ habitId: 1, userId: 1, completedDate: 1 }, { unique: true });
const HabitLog = mongoose.model("HabitLog", habitLogSchema);

export default HabitLog;    