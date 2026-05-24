import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";

// Initialize the Gemini SDK
const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { exercises } = req.body;

    if (!exercises || !Array.isArray(exercises)) {
      return res.status(400).json({ error: "Invalid payload. Expected an array of exercises." });
    }

    // We only need to send the names and muscle groups to the AI to save tokens
    const promptData = exercises.map(ex => ({
      id: ex.id,
      name: ex.name,
      muscle: ex.muscleGroup || ex.primaryMuscles?.join(', ') || "Full Body"
    }));

    const prompt = `
      You are an expert fitness coach. I will give you a JSON array of exercises. 
      For each exercise, generate a 'coachNote' (2 sentences) providing an encouraging, 
      pro-tip about form, breathing, or motivation. Show if applicable alternative execution or equipment.
      
      Input Exercises:
      ${JSON.stringify(promptData)}

      Return a JSON array of objects with ONLY two keys: 'id' and 'coachNote'.
    `;

    // Call Gemini 2.5 Flash using structured JSON output
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    // FIX: Remove the () here!
    const aiText = response.text;
    
    if (!aiText) throw new Error("Empty response from AI");

    const notes = JSON.parse(aiText);

    // Merge the AI notes back into the original exercises array
    const decoratedExercises = exercises.map(ex => {
      const generatedNote = notes.find((n: any) => n.id === ex.id);
      return {
        ...ex,
        coachNote: generatedNote ? generatedNote.coachNote : "No coach note generated."
      };
    });

    return res.status(200).json({ decoratedExercises });

  } catch (error) {
    console.error("AI Generation Error:", error);
    return res.status(500).json({ error: "Failed to generate coach notes." });
  }
}