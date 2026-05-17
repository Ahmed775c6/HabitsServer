import "dotenv/config";
import express from "express";
import cors from "cors";
import {connectDB} from "./config/db.js";
import { notFound } from "./middelware/errorHandler.js";
import { errorHandler } from "./middelware/errorHandler.js";
import authRoutes from "./routes/auth.js";
import habitRoutes from "./routes/habits.js"
import logRoutes from "./routes/logs.js"
import aiRoutes from "./routes/ai.js"
import coachRoutes from "./routes/coachRoutes.js"
import path from 'path';
import { handleWebhook } from './controllers/subscriptionController.js';
import { fileURLToPath } from 'url';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();



// origins 
const allowedOrigins = (process.env.CLIENT_URL || "*").split(",").map(origin => origin.trim()).filter(Boolean);
// cors options
const corsOptions = {
origin(origin, cb) {
  if (!origin) return cb(null, true);
  if (allowedOrigins.includes(origin)) return cb(null, true);
  if (/https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(origin)) return cb(null, true);
  cb(new Error("Not allowed by CORS"));
},
credentials : true,
methods : ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
allowedHeaders : ["Content-Type", "Authorization"] ,
}
// Connect to MongoDB
connectDB();

// Middleware
app.use(cors(corsOptions));

app.use(express.json({limit : "10mb"}));
// Add this middleware to serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


// Routes
app.get("/", (req, res) => {
  res.send("API is running...");
});
app.get("/api/health", (req, res) => {
    res.json({message : "Health check route is working"});
});
app.use("/api/auth", authRoutes);
app.use("/api/habits", habitRoutes);
app.use("/api/logs", logRoutes);
app.use("/api/ai", aiRoutes);
app.use('/api/coach', coachRoutes);
app.post('/webhook', express.raw({ type: 'application/json' }), handleWebhook);
// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Start the server
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});