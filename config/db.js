import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

export const connectDB = async () => {
  try {

const uri = process.env.MONGO_URI;
if(!uri){
    throw new Error("MONGO_URI is not defined in environment variables");

}
const conn = await mongoose.connect(uri)


        console.log("MongoDB connected successfully");
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};
