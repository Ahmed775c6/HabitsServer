import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema({
    name : {
        type : String,
        required : true,
        trim : true
    },
    email : {
        type : String,
        required : true,
        unique : true,
        lowercase : true,
        trim : true,
    },
    password : {
        type : String,
        required : true,
        minlength : 6,

    },
    avatar : {
        type : String,
        default : "https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y"
    },
    morningMotivation: {
        type: Boolean,
        default: false
    },
      avatarUrl: {
    type: String,
    default: null
  },

},{
    timestamps : true
});

userSchema.pre("save", async function(){
    if(!this.isModified("password")){
        return;
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function(enteredPassword){
    return await bcrypt.compare(enteredPassword, this.password);
}
userSchema.methods.toJSON = function(){
    const userObject = this.toObject();
    delete userObject.password;
    return userObject;
}


const User = mongoose.model("User", userSchema);

export default User;