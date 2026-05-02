import type { VercelRequest, VercelResponse } from "@vercel/node";
import { generateObject } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";

// Schema for the AI to return a list of suspected duplicates
const DuplicatesSchema = z.object({
  duplicateGroups: z.array(
    z.object({
      originalId: z.string().describe("The ID of the exercise you consider the main one"),
      duplicateIds: z.array(z.string()).describe("IDs of exercises that are basically the exact same movement"),
      reason: z.string().describe("Briefly explain why these are duplicates"),
    })
  ),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const google = createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY });
    const { library } = req.body; // Pass your source or target array here

    // We only send the name and ID to save tokens and speed up the AI
    const simplifiedLibrary = library.map((ex: any) => ({ id: ex.id, name: ex.name }));

    const result = await generateObject({
      model: google("gemini-3-flash-preview"),
      schema: DuplicatesSchema,
      prompt: `
        You are a fitness database expert. Review the following list of exercises and identify any duplicates.
        Look for slight spelling variations, missing hyphens, or plural vs singular names.
        
        Exercise List:
        ${JSON.stringify(simplifiedLibrary)}
        
        Return ONLY the items you are highly confident are duplicates. If there are no duplicates, return an empty array.
      `,
    });

    return res.status(200).json(result.object);
  } catch (error) {
    console.error("Duplicate checking error:", error);
    return res.status(500).json({ error: "Failed to check duplicates" });
  }
}