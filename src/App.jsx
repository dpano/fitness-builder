import { useState } from 'react';
import exerciseData from './data/exercises.json'; // Load the JSON file
import './App.css'; // Optional: for basic styling



function App() {
  // Function to convert the source data into your target format
const formatExerciseForExport = (source) => {
  // Helper to capitalize the first letter of a word (e.g., "strength" -> "Strength")
  const capitalize = (text) => {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  return {
    // Convert "Alternating_Floor_Press" to "alternating-floor-press"
    id: source.id.toLowerCase().replace(/_/g, '-'), 
    name: source.name,
    type: capitalize(source.category),
    
    // Take the first primary muscle and capitalize it, or default to "Full Body"
    muscleGroup: source.primaryMuscles && source.primaryMuscles.length > 0 
      ? capitalize(source.primaryMuscles[0]) 
      : "Full Body",
      
    equipment: capitalize(source.equipment),
    difficulty: capitalize(source.level),
    
    // Prepend /exercises/ and change .jpg to .webp based on your target example
    imageUrl: source.images 
      ? source.images.map((imgPath) => `/exercises/${imgPath.replace('.jpg', '.webp')}`)
      : [],
      
    // Defaulting to "reps" as shown in your target schema
    executionType: "reps", 
    instructions: source.instructions || []
  };
};

  // 1. State for the search input
  const [searchTerm, setSearchTerm] = useState('');
  
  // 2. State to keep track of which exercise IDs are selected
  const [selectedIds, setSelectedIds] = useState(new Set());

  // 3. Filter the list based on what the user types
  const filteredExercises = exerciseData.filter((exercise) =>
    exercise.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 4. Function to check or uncheck an exercise
  const toggleSelection = (id) => {
    const newSelectedIds = new Set(selectedIds);
    if (newSelectedIds.has(id)) {
      newSelectedIds.delete(id); // Uncheck
    } else {
      newSelectedIds.add(id); // Check
    }
    setSelectedIds(newSelectedIds);
  };

  // 5. Function to export the selected items as a new JSON file
  const handleExport = () => {
    // 1. Get the original data for the selected exercises
    const selectedExercises = exerciseData.filter((exercise) =>
      selectedIds.has(exercise.id)
    );

    // 2. Transform the data into the new target format
    const formattedExercises = selectedExercises.map(formatExerciseForExport);

    // 3. Create a downloadable file in the browser
    // We are directly stringifying the formatted list to match your exact target structure
    const blob = new Blob([JSON.stringify(formattedExercises, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = 'formatted_workout_plan.json'; // The downloaded file name
    link.click();
    
    // Clean up the URL to free memory
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
      <h1>Fitness Exercise Builder</h1>

      {/* Search Input */}
      <input
        type="text"
        placeholder="Search exercises..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        style={{ width: '100%', padding: '10px', marginBottom: '20px' }}
      />

      {/* Export Button */}
      <button 
        onClick={handleExport} 
        disabled={selectedIds.size === 0}
        style={{ marginBottom: '20px', padding: '10px', cursor: selectedIds.size === 0 ? 'not-allowed' : 'pointer' }}
      >
        Export Selected ({selectedIds.size})
      </button>

      {/* List of Exercises */}
      <div style={{ border: '1px solid #ccc', borderRadius: '5px', padding: '10px' }}>
        {filteredExercises.length > 0 ? (
          filteredExercises.map((exercise) => (
            <div 
              key={exercise.id} 
              style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}
            >
              <input
                type="checkbox"
                id={`exercise-${exercise.id}`}
                checked={selectedIds.has(exercise.id)}
                onChange={() => toggleSelection(exercise.id)}
                style={{ marginRight: '10px' }}
              />
              <label htmlFor={`exercise-${exercise.id}`} style={{ cursor: 'pointer' }}>
                <strong>{exercise.name}</strong> - {exercise.category} 
                <span style={{ fontSize: '0.8em', color: 'gray', marginLeft: '5px' }}>
                  ({exercise.difficulty})
                </span>
              </label>
            </div>
          ))
        ) : (
          <p>No exercises found.</p>
        )}
      </div>
    </div>
  );
}

export default App;