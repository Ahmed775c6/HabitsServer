import { GoogleGenAI } from "@google/genai";

let client = null;

const getClient = () => {
    if(!client){
    
        client = new GoogleGenAI({
            apiKey : process.env.GOOGLE_GENAI_API_KEY,
        });
    }

    return client;
}
const MODEL = process.env.GOOGLE_GENAI_MODEL || "gemini-2.5-flash";

export const isAiEnabled = () => {
    return !!process.env.GOOGLE_GENAI_API_KEY;
}
export const parseJSON = (text)=>{
    let cleaned = (text || "").trim();
    if(cleaned.startsWith("```json")){
        cleaned = cleaned.replace(/^```json\n?/g, "").replace(/```\n?/g, "");
    }else if(cleaned.startsWith("```")){
        cleaned = cleaned.replace(/^```\n?/g, "");
    }
    return JSON.parse(cleaned.trim());
}

export const chatCompletion = async({system , user , temperature = 0.7}) => {
const c = getClient();
if(!c){
return {ok : false , content : "AI features are disabled - set API KEY in the Backend .env file"}
}
try{


const res = await c.models.generateContent({
    model : MODEL,
    contents : user,
    config : {
        systemInstructions : system,
        temperature,
        
    }
});

return {ok : true , content : (res.text || "").trim()};



}catch(error){
    console.error("Error in chatCompletion : ", error);
    return {ok : false , content : "Error generating AI response"}; 
}

}

export const SYSTEM_PROMPTS = {
    weekly : "You are a helpful assistant for a habit tracking app. Your task is to analyze the user's habit completion data for the past week and provide insights and suggestions. Focus on identifying patterns, suggesting improvements, and encouraging consistency. Be concise and supportive in your response.",
    suggestion : "You are a helpful assistant for a habit tracking app. Your task is to analyze the user's habit completion data and provide personalized suggestions to help them improve their habits. Focus on identifying potential barriers, suggesting actionable steps, and providing encouragement. Be concise and supportive in your response.",   

    recovery : "You are a helpful assistant for a habit tracking app. Your task is to analyze the user's habit completion data and provide insights and suggestions to help them recover from a bad streak. Focus on identifying potential reasons for the streak, suggesting actionable steps to get back on track, and providing encouragement. Be concise and supportive in your response.",
    chat : "You are a helpful assistant for a habit tracking app. Answer the user's questions related to their habits, provide suggestions, and offer support. Be concise and supportive in your response."
   , morning : "You are a helpful assistant for a habit tracking app. Your task is to analyze the user's habit completion data from the previous day and provide insights and suggestions for the new day. Focus on identifying patterns, suggesting improvements, and encouraging consistency. Be concise and supportive in your response." 
}