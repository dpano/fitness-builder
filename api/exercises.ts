import type { VercelRequest, VercelResponse } from "@vercel/node";
import fs from "fs";
import path from "path";

const sourceFilePath = path.join(process.cwd(), "src", "data", "exercises.json");

const readLibrary = () => {
  if (!fs.existsSync(sourceFilePath)) return [];
  const fileData = fs.readFileSync(sourceFilePath, "utf8");
  return JSON.parse(fileData);
};

const writeLibrary = (data: any) => {
  fs.writeFileSync(sourceFilePath, JSON.stringify(data, null, 2), "utf8");
};

// --- NEW: Helper function to save Base64 images to the filesystem ---
const processImages = (exerciseId: string, imagesToKeep: string[], newImagesBase64: string[]) => {
  const finalImages = [...(imagesToKeep || [])];

  if (newImagesBase64 && newImagesBase64.length > 0) {
    // Ensure the folder exists: public/exercises/{exerciseId}/
    const dirPath = path.join(process.cwd(), "public", "exercises", exerciseId);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    newImagesBase64.forEach((base64Str, index) => {
      // Decode the Base64 string
      const matches = base64Str.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const buffer = Buffer.from(matches[2], 'base64');
        
        // Determine extension (default to jpg if unknown)
        let ext = matches[1].replace('image/', '');
        if (ext === 'jpeg') ext = 'jpg';

        // Create a unique file name using a timestamp
        const fileName = `${Date.now()}_${index}.${ext}`;
        const filePath = path.join(dirPath, fileName);
        
        // Write the file to the public directory
        fs.writeFileSync(filePath, new Uint8Array(buffer));
        
        // Add the new relative path to our JSON array
        finalImages.push(`${exerciseId}/${fileName}`);
      }
    });
  }

  return finalImages;
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  const method = req.method;

  try {
    if (method === "GET") {
      return res.status(200).json(readLibrary());
    }

    if (method === "POST") {
      const newExercise = req.body;
      const library = readLibrary();
      
      if (library.some((ex: any) => ex.id === newExercise.id)) {
        return res.status(400).json({ error: "Exercise with this ID already exists." });
      }

      // Process and save any uploaded images
      newExercise.images = processImages(newExercise.id, newExercise.images, newExercise.newImages);
      delete newExercise.newImages; // Remove base64 data before saving JSON

      library.push(newExercise);
      writeLibrary(library);
      return res.status(201).json({ message: "Exercise added successfully" });
    }

    if (method === "PUT") {
      const updatedExercise = req.body;
      const exerciseId = req.query.id as string || updatedExercise.id;

      let library = readLibrary();
      const index = library.findIndex((ex: any) => ex.id === exerciseId);

      if (index === -1) {
        return res.status(404).json({ error: "Exercise not found." });
      }

      // Process and save any uploaded images
      updatedExercise.images = processImages(exerciseId, updatedExercise.images, updatedExercise.newImages);
      delete updatedExercise.newImages; // Remove base64 data before saving JSON

      library[index] = updatedExercise;
      writeLibrary(library);
      return res.status(200).json({ message: "Exercise updated successfully" });
    }

    // DELETE: Remove an exercise and its image folder
    if (method === "DELETE") {
      const exerciseId = req.query.id as string;
      if (!exerciseId) return res.status(400).json({ error: "Exercise ID is required." });

      let library = readLibrary();
      const initialLength = library.length;
      library = library.filter((ex: any) => ex.id !== exerciseId);

      if (library.length === initialLength) {
        return res.status(404).json({ error: "Exercise not found." });
      }

      // --- NEW: Delete the associated image folder ---
      const dirPath = path.join(process.cwd(), "public", "exercises", exerciseId);
      if (fs.existsSync(dirPath)) {
        // recursive: true deletes the folder and everything inside it
        // force: true ensures it doesn't throw an error if the folder is empty
        fs.rmSync(dirPath, { recursive: true, force: true });
      }

      writeLibrary(library);
      return res.status(200).json({ message: "Exercise and images deleted successfully" });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}