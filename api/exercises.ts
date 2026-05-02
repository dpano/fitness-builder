import type { VercelRequest, VercelResponse } from "@vercel/node";
import fs from "fs";
import path from "path";

// Define the path to your source file
// We use process.cwd() to start from the root of the project
const sourceFilePath = path.join(process.cwd(), "src", "data", "exercises.json");

// Helper function to safely read the JSON file
const readLibrary = () => {
  if (!fs.existsSync(sourceFilePath)) {
    return [];
  }
  const fileData = fs.readFileSync(sourceFilePath, "utf8");
  return JSON.parse(fileData);
};

// Helper function to safely write to the JSON file
const writeLibrary = (data: any) => {
  fs.writeFileSync(sourceFilePath, JSON.stringify(data, null, 2), "utf8");
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  const method = req.method;

  try {
    // GET: Return all exercises
    if (method === "GET") {
      const library = readLibrary();
      return res.status(200).json(library);
    }

    // POST: Add a new exercise
    if (method === "POST") {
      const newExercise = req.body;
      const library = readLibrary();
      
      // Basic check to prevent duplicate IDs
      if (library.some((ex: any) => ex.id === newExercise.id)) {
        return res.status(400).json({ error: "Exercise with this ID already exists." });
      }

      library.push(newExercise);
      writeLibrary(library);
      return res.status(201).json({ message: "Exercise added successfully", exercise: newExercise });
    }

    // PUT: Update an existing exercise
    if (method === "PUT") {
      const updatedExercise = req.body;
      const exerciseId = req.query.id; // We'll pass the ID in the URL, e.g., /api/exercises?id=my_id
      
      // If no ID in query, check the body (fallback)
      const targetId = exerciseId || updatedExercise.id;

      let library = readLibrary();
      const index = library.findIndex((ex: any) => ex.id === targetId);

      if (index === -1) {
        return res.status(404).json({ error: "Exercise not found." });
      }

      library[index] = updatedExercise;
      writeLibrary(library);
      return res.status(200).json({ message: "Exercise updated successfully" });
    }

    // DELETE: Remove an exercise
    if (method === "DELETE") {
      const exerciseId = req.query.id;

      if (!exerciseId) {
         return res.status(400).json({ error: "Exercise ID is required." });
      }

      let library = readLibrary();
      const initialLength = library.length;
      
      library = library.filter((ex: any) => ex.id !== exerciseId);

      if (library.length === initialLength) {
        return res.status(404).json({ error: "Exercise not found." });
      }

      writeLibrary(library);
      return res.status(200).json({ message: "Exercise deleted successfully" });
    }

    // If it's a method we haven't defined
    return res.status(405).json({ error: "Method not allowed" });

  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}