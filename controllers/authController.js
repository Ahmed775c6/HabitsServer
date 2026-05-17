import jwt from "jsonwebtoken";
import User from "../models/User.js";
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const signToken = (id) => {
    return jwt.sign({id}, process.env.JWT_SECRET, {
        expiresIn : process.env.JWT_EXPIRES_IN
    });
}

export const register = async (req, res) => {
    try{
        const {name, email, password} = req.body ;
         if(!name || !email || !password){
            return res.status(400).json({message : "Please provide name, email and password"});
        }
        const userExists = await User.findOne({email});
        if(userExists){
            return res.status(400).json({message : "User already exists"});
        }
        if(password.length < 6){
            return res.status(400).json({message : "Password must be at least 6 characters"});
        }
        const user = await User.create({
            name,
            email: email.toLowerCase(),
            password, 
            avatar: name.charAt(0).toUpperCase(),
        });
        const token = signToken(user._id);
        
        // Don't send password in response
        const userResponse = user.toObject();
        delete userResponse.password;
        
        res.status(201).json({user: userResponse, token});
    }catch(error){
        console.error(error);
        res.status(500).json({message : error.message || "Server error"});
    }
};

export const login = async (req, res) => {
    try{
        const {email, password} = req.body || {};
        if( !email || !password){
            return res.status(400).json({message : "Please provide email and password"});
        }
        const user = await User.findOne({email});
        if(!user){
            return res.status(400).json({message : "Invalid email or password"});
        }
        const isMatch = await user.matchPassword(password);
        if(!isMatch){
            return res.status(400).json({message : "Invalid email or password"});
        }
        const token = signToken(user._id);
        
        // Don't send password in response
        const userResponse = user.toObject();
        delete userResponse.password;
        
        res.status(200).json({user: userResponse, token});
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};

export const me = async (req, res) => {
    try{
        const user = await User.findById(req.user._id);
        if(!user){
            return res.status(404).json({message : "User not found"});
        }
        
        // Don't send password in response
        const userResponse = user.toObject();
        delete userResponse.password;
        
        res.status(200).json({user: userResponse});
    }catch(error){
        console.error(error);
        res.status(500).json({message : "Server error"});
    }
};

// Configure multer for avatar uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/avatars/';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files (jpeg, jpg, png, gif) are allowed'));
  }
};

export const uploadAvatar = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: fileFilter
});

export const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    const { name, morningMotivation } = req.body || {};
    
    if (name !== undefined && name.trim() !== "") {
      user.name = name.trim();
      // Update avatar initial if name changed and no custom avatar
      if (!user.avatarUrl) {
        user.avatar = name.charAt(0).toUpperCase();
      }
    }
    
    if (morningMotivation !== undefined) {
      user.morningMotivation = morningMotivation;
    }
    
    await user.save();
    
    // Don't send sensitive data
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(200).json({ user: userResponse });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

export const uploadUserAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }
    
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Delete old avatar file if exists
    if (user.avatarUrl) {
      const oldAvatarPath = path.join(process.cwd(), user.avatarUrl);
      if (fs.existsSync(oldAvatarPath)) {
        try {
          fs.unlinkSync(oldAvatarPath);
        } catch (err) {
          console.error("Error deleting old avatar:", err);
        }
      }
    }
    
    // Update user with new avatar URL
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    user.avatarUrl = avatarUrl;
    user.avatar = null; // Clear the text avatar since we have an image
    await user.save();
    
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(200).json({ user: userResponse });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

export const removeAvatar = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Delete avatar file if exists
    if (user.avatarUrl) {
      const avatarPath = path.join(process.cwd(), user.avatarUrl);
      if (fs.existsSync(avatarPath)) {
        try {
          fs.unlinkSync(avatarPath);
        } catch (err) {
          console.error("Error deleting avatar:", err);
        }
      }
    }
    
    // Remove avatar URL from user and restore text avatar
    user.avatarUrl = null;
    user.avatar = user.name.charAt(0).toUpperCase();
    await user.save();
    
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(200).json({ user: userResponse });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};