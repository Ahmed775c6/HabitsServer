import mongoose from "mongoose";
const CATEGORIES = ["Health",
     "Productivity",
      "Mindfulness", 
      "Learning", 
      "Other" , 
      "Fitness",
       "Nutrition",
        "Sleep",
         "Hobbies", 
         "Social",
         'Creative',
          "Work", 
          "Personal Development  ",
           "Financial", 
           "Spirituality",
            "Creativity",
             "Family",
             'Finance',
              "Self-Care",
               "Outdoor Activities", 
               "Mental Health", 
               "Time Management", 
    "Gratitude"];
    const habitSchema = new mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
        required : true
    },
    name : {
        type : String,
        required : true,
        trim : true
    },
    description : {
        type : String,
        trim : true,
        default : "",
    },
    category : {
        type : String,
        enum : CATEGORIES,
        default : "Other"
    },
    frequency : {
        type : String,
        enum : ["daily", "weekly"],
        default : "daily"
    },
    targetDays :{
        type : Number,
        default : 7,
        min : 1,
        max : 7,
    },
    color :{
type : String,
default : "#4CAF50",
    },
icon :{ type : String,
default : "check"
}   ,
isArchived : {
    type : Boolean,
    default : false
},
order :{
    type : Number,
    default : 0,
},

   
  
},{
    timestamps : true
});
export const HABIT_CATEGORIES = CATEGORIES;
const Habit = mongoose.model("Habit", habitSchema);

export default Habit;