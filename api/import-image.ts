import type { VercelRequest, VercelResponse } from "@vercel/node";
import { generateObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";

// This exactly matches the source schema you provided earlier
const SourceExerciseSchema = z.object({
  name: z.string(),
  force: z.enum(["push", "pull", "static"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  mechanic: z.enum(["compound", "isolation"]),
  equipment: z.string(),
  primaryMuscles: z.array(z.string()),
  secondaryMuscles: z.array(z.string()),
  instructions: z.array(z.string()),
  category: z.string(),
  id: z.string().describe("Create a unique ID using the name with underscores, e.g., Alternating_Floor_Press"),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });
    // Expecting a base64 encoded image string from the React frontend
    const { imageBase64 } = req.body; 

    const result = await generateObject({
      model: google("gemini-3-flash-preview"),
      schema: SourceExerciseSchema,
      messages: [
        {
          role: "user",
          content: [
            { 
              type: "text", 
              text: "Analyze this fitness image. Identify the exercise and fill out all the details according to the required format. Give step-by-step instructions on how to perform it." 
            },
            { 
              type: "image", 
              image: imageBase64 // Pass the image directly to Gemini
            }
          ]
        }
      ],
    });

    return res.status(200).json(result.object);
  } catch (error) {
    console.error("Image import error:", error);
    return res.status(500).json({ error: "Failed to import from image" });
  }
}