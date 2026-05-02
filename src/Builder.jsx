import { useState, useMemo, useEffect } from 'react';
import './App.css';

const formatExerciseForExport = (source) => {
  const capitalize = (text) => {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  return {
    id: source.id.toLowerCase().replace(/_/g, '-'), 
    name: source.name,
    type: capitalize(source.category),
    muscleGroup: source.primaryMuscles && source.primaryMuscles.length > 0 
      ? capitalize(source.primaryMuscles[0]) 
      : "Full Body",
    equipment: capitalize(source.equipment),
    difficulty: capitalize(source.level),
    imageUrl: source.images 
      ? source.images.map((imgPath) => `/exercises/${imgPath}`)
      : [],
    executionType: "reps", 
    instructions: source.instructions || []
  };
};

function Builder() {
  // We now store the exercise data in state so it can be updated dynamically
  const [exerciseData, setExerciseData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState('');
  const [selectedForce, setSelectedForce] = useState('');
  
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Fetch the live data from our API when the page loads
  useEffect(() => {
    const fetchExercises = async () => {
      try {
        const response = await fetch('/api/exercises');
        const data = await response.json();
        setExerciseData(data);
      } catch (error) {
        console.error("Failed to load exercises:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchExercises();
  }, []);

  // Notice that we pass `exerciseData` into the dependency array here
  const filterOptions = useMemo(() => {
    const muscles = new Set();
    const levels = new Set();
    const equipments = new Set();
    const forces = new Set();

    exerciseData.forEach((ex) => {
      if (ex.level) levels.add(ex.level);
      if (ex.equipment) equipments.add(ex.equipment);
      if (ex.force) forces.add(ex.force);
      if (ex.primaryMuscles) {
        ex.primaryMuscles.forEach(m => muscles.add(m));
      }
    });

    return {
      muscles: Array.from(muscles).sort(),
      levels: Array.from(levels).sort(),
      equipments: Array.from(equipments).sort(),
      forces: Array.from(forces).sort(), 
    };
  }, [exerciseData]);

  const filteredExercises = exerciseData.filter((exercise) => {
    const matchesSearch = exercise.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesMuscle = selectedMuscle === '' || (exercise.primaryMuscles && exercise.primaryMuscles.includes(selectedMuscle));
    const matchesLevel = selectedLevel === '' || exercise.level === selectedLevel;
    const matchesEquipment = selectedEquipment === '' || exercise.equipment === selectedEquipment;
    const matchesForce = selectedForce === '' || exercise.force === selectedForce;

    return matchesSearch && matchesMuscle && matchesLevel && matchesEquipment && matchesForce;
  });

  const toggleSelection = (id) => {
    const newSelectedIds = new Set(selectedIds);
    if (newSelectedIds.has(id)) {
      newSelectedIds.delete(id);
    } else {
      newSelectedIds.add(id);
    }
    setSelectedIds(newSelectedIds);
  };

  const handleSelectFiltered = () => {
    const newSelectedIds = new Set(selectedIds);
    filteredExercises.forEach((exercise) => {
      newSelectedIds.add(exercise.id);
    });
    setSelectedIds(newSelectedIds);
  };

  const handleClearAll = () => {
    setSelectedIds(new Set()); 
  };

  const handleExport = () => {
    const selectedExercises = exerciseData.filter((exercise) =>
      selectedIds.has(exercise.id)
    );

    const formattedExercises = selectedExercises.map(formatExerciseForExport);

    const blob = new Blob([JSON.stringify(formattedExercises, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = 'formatted_workout_plan.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  // Show a simple loading screen while the API fetches the data
  if (isLoading) {
    return <div style={{ maxWidth: '800px', margin: '0 auto', padding: '50px', textAlign: 'center' }}>Loading exercises...</div>;
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1>Fitness Exercise Builder</h1>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search exercises..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ flex: '1 1 200px', padding: '10px' }}
        />
        <select value={selectedMuscle} onChange={(e) => setSelectedMuscle(e.target.value)} style={{ padding: '10px', textTransform: 'capitalize' }}>
          <option value="">All Muscles</option>
          {filterOptions.muscles.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        
        <select value={selectedForce} onChange={(e) => setSelectedForce(e.target.value)} style={{ padding: '10px', textTransform: 'capitalize' }}>
          <option value="">All Forces</option>
          {filterOptions.forces.map(f => <option key={f} value={f}>{f}</option>)}
        </select>

        <select value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)} style={{ padding: '10px', textTransform: 'capitalize' }}>
          <option value="">All Levels</option>
          {filterOptions.levels.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={selectedEquipment} onChange={(e) => setSelectedEquipment(e.target.value)} style={{ padding: '10px', textTransform: 'capitalize' }}>
          <option value="">All Equipment</option>
          {filterOptions.equipments.map(eq => <option key={eq} value={eq}>{eq}</option>)}
        </select>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button 
          onClick={handleExport} 
          disabled={selectedIds.size === 0}
          style={{ padding: '10px', cursor: selectedIds.size === 0 ? 'not-allowed' : 'pointer', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          Export Selected ({selectedIds.size})
        </button>

        <button 
          onClick={handleSelectFiltered} 
          disabled={filteredExercises.length === 0}
          style={{ padding: '10px', cursor: filteredExercises.length === 0 ? 'not-allowed' : 'pointer' }}
        >
          Check Filtered
        </button>

        <button 
          onClick={handleClearAll} 
          disabled={selectedIds.size === 0}
          style={{ padding: '10px', cursor: selectedIds.size === 0 ? 'not-allowed' : 'pointer' }}
        >
          Clear All
        </button>
      </div>

      <div style={{ border: '1px solid #ccc', borderRadius: '5px', padding: '10px', maxHeight: '500px', overflowY: 'auto' }}>
        {filteredExercises.length > 0 ? (
          filteredExercises.map((exercise) => (
            <div key={exercise.id} style={{ display: 'flex', alignItems: 'flex-start', marginBottom: '15px', paddingBottom: '10px', borderBottom: '1px solid #eee' }}>
              <input
                type="checkbox"
                id={`exercise-${exercise.id}`}
                checked={selectedIds.has(exercise.id)}
                onChange={() => toggleSelection(exercise.id)}
                style={{ marginRight: '10px', marginTop: '5px' }}
              />
              <label htmlFor={`exercise-${exercise.id}`} style={{ cursor: 'pointer', display: 'block' }}>
                <div style={{ fontSize: '1.1em', fontWeight: 'bold' }}>{exercise.name}</div>
                <div style={{ fontSize: '0.85em', color: '#555', marginTop: '4px' }}>
                  <span style={{ marginRight: '10px' }}>💪 {exercise.primaryMuscles?.join(', ')}</span>
                  <span style={{ marginRight: '10px' }}>🏋️‍♂️ {exercise.equipment}</span>
                  {exercise.force && <span style={{ marginRight: '10px', textTransform: 'capitalize' }}>🔄 {exercise.force}</span>}
                  <span>⭐ {exercise.level}</span>
                </div>
              </label>
            </div>
          ))
        ) : (
          <p>No exercises match your filters.</p>
        )}
      </div>
    </div>
  );
}

export default Builder;