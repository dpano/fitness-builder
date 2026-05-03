import type { VercelRequest, VercelResponse } from "@vercel/node";
import fs from "fs";
import path from "path";

const targetFilePath = path.join(process.cwd(), "src", "data", "defaultExercises.json");

const readTarget = () => {
  if (!fs.existsSync(targetFilePath)) {
    return { version: "1.3", exercises: [] };
  }
  const fileData = fs.readFileSync(targetFilePath, "utf8");
  try {
    return JSON.parse(fileData);
  } catch (error) {
    return { version: "1.3", exercises: [] };
  }
};

const writeTarget = (data: any) => {
  fs.writeFileSync(targetFilePath, JSON.stringify(data, null, 2), "utf8");
};

// --- NEW: Helper function to process Target Library base64 images ---
const processTargetImages = (exerciseId: string, imagesToKeep: string[], newImagesBase64: string[]) => {
  const finalImages = [...(imagesToKeep || [])];

  if (newImagesBase64 && newImagesBase64.length > 0) {
    const dirPath = path.join(process.cwd(), "public", "exercises", exerciseId);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    newImagesBase64.forEach((base64Str, index) => {
      const matches = base64Str.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const buffer = Buffer.from(matches[2], 'base64');
        let ext = matches[1].replace('image/', '');
        if (ext === 'jpeg') ext = 'jpg';

        const fileName = `${Date.now()}_${index}.${ext}`;
        const filePath = path.join(dirPath, fileName);
        
        fs.writeFileSync(filePath, new Uint8Array(buffer));
        
        // Target library uses absolute paths starting with /exercises/
        finalImages.push(`/exercises/${exerciseId}/${fileName}`);
      }
    });
  }

  return finalImages;
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  const method = req.method;

  try {
    if (method === "GET") {
      const library = readTarget();
      if (!library.exercises) library.exercises = [];
      return res.status(200).json(library);
    }

    if (method === "POST") {
      const payload = req.body;
      const library = readTarget();
      if (!library.exercises) library.exercises = [];
      
      if (Array.isArray(payload)) {
         const newItems = payload.filter(newItem => !library.exercises.some((ex: any) => ex.id === newItem.id));
         library.exercises.push(...newItems);
      } else {
         if (library.exercises.some((ex: any) => ex.id === payload.id)) {
           return res.status(400).json({ error: "Exercise already exists." });
         }
         library.exercises.push(payload);
      }
      
      writeTarget(library);
      return res.status(201).json({ message: "Successfully saved to target library" });
    }

    // --- UPDATED: Process images when updating an existing target exercise ---
    if (method === "PUT") {
      const updatedExercise = req.body;
      const exerciseId = req.query.id as string || updatedExercise.id;

      const library = readTarget();
      if (!library.exercises) library.exercises = [];

      const index = library.exercises.findIndex((ex: any) => ex.id === exerciseId);

      if (index === -1) {
        return res.status(404).json({ error: "Exercise not found in target library." });
      }

      updatedExercise.imageUrl = processTargetImages(exerciseId, updatedExercise.imageUrl, updatedExercise.newImages);
      delete updatedExercise.newImages; // Clean up payload before saving

      library.exercises[index] = updatedExercise;
      writeTarget(library);
      return res.status(200).json({ message: "Target exercise updated successfully" });
    }

    if (method === "DELETE") {
      const exerciseId = req.query.id as string;
      if (!exerciseId) return res.status(400).json({ error: "Exercise ID is required." });

      const library = readTarget();
      if (!library.exercises) library.exercises = [];
      
      library.exercises = library.exercises.filter((ex: any) => ex.id !== exerciseId);
      
      // Also delete the target's image folder if it exists
      const dirPath = path.join(process.cwd(), "public", "exercises", exerciseId);
      if (fs.existsSync(dirPath)) {
        fs.rmSync(dirPath, { recursive: true, force: true });
      }

      writeTarget(library);
      return res.status(200).json({ message: "Deleted from target successfully" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("Target API Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}