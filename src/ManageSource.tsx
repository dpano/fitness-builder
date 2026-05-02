import React, { useState, useEffect, ChangeEvent, FormEvent } from 'react';

interface Exercise {
  id: string;
  name: string;
  category: string;
  equipment: string;
  level: string;
  force: string;
  primaryMuscles: string[];
}

interface ExerciseFormData {
  id: string;
  name: string;
  category: string;
  equipment: string;
  level: string;
  force: string;
  primaryMuscles: string;
}

function ManageSource() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  
  // This holds the data for the form
  const [formData, setFormData] = useState<ExerciseFormData>({
    id: '',
    name: '',
    category: '',
    equipment: '',
    level: '',
    force: '',
    primaryMuscles: '', // We will use a comma-separated list for simplicity in the form
  });

  // 1. Load the exercises when the page opens
  useEffect(() => {
    fetchExercises();
  }, []);

  const fetchExercises = async () => {
    try {
      // This will call the backend API we talked about earlier
      const response = await fetch('/api/exercises');
      if (!response.ok) throw new Error('Failed to fetch exercises');
      const data: Exercise[] = await response.json();
      setExercises(data);
    } catch (error) {
      console.error("Could not load exercises", error);
    }
  };

  // 2. Handle typing in the form boxes
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  // 3. Save a new or updated exercise
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault(); // Stop the page from reloading

    // Convert the comma-separated muscles back into a list
    const exerciseToSave: Exercise = {
      ...formData,
      primaryMuscles: formData.primaryMuscles.split(',').map(item => item.trim()).filter(Boolean),
      id: isEditing ? formData.id : formData.name.toLowerCase().replace(/ /g, '_')
    };

    try {
      if (isEditing) {
        // Update existing
        await fetch(`/api/exercises/${formData.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(exerciseToSave),
        });
      } else {
        // Create new
        await fetch('/api/exercises', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(exerciseToSave),
        });
      }
      
      // Clear the form and reload the list
      resetForm();
      fetchExercises();
    } catch (error) {
      console.error("Could not save exercise", error);
    }
  };

  // 4. Fill the form when you click "Edit"
  const handleEdit = (exercise: Exercise) => {
    setFormData({
      ...exercise,
      primaryMuscles: exercise.primaryMuscles ? exercise.primaryMuscles.join(', ') : '',
    });
    setIsEditing(true);
  };

  // 5. Delete an exercise
  const handleDelete = async (id: string) => {
    const confirmDelete = window.confirm("Are you sure you want to delete this exercise?");
    if (!confirmDelete) return;

    try {
      await fetch(`/api/exercises/${id}`, { method: 'DELETE' });
      fetchExercises(); // Reload the list after deleting
    } catch (error) {
      console.error("Could not delete exercise", error);
    }
  };

  // 6. Clear the form
  const resetForm = () => {
    setFormData({ id: '', name: '', category: '', equipment: '', level: '', force: '', primaryMuscles: '' });
    setIsEditing(false);
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1>Manage Source Library</h1>

      {/* --- The Form --- */}
      <form onSubmit={handleSubmit} style={{ border: '1px solid #ccc', padding: '20px', marginBottom: '20px', borderRadius: '5px' }}>
        <h3>{isEditing ? 'Edit Exercise' : 'Add New Exercise'}</h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '15px' }}>
          <input required name="name" value={formData.name} onChange={handleChange} placeholder="Exercise Name" style={{ padding: '8px' }} />
          <input required name="category" value={formData.category} onChange={handleChange} placeholder="Category (e.g. strength)" style={{ padding: '8px' }} />
          <input name="equipment" value={formData.equipment} onChange={handleChange} placeholder="Equipment" style={{ padding: '8px' }} />
          <input name="level" value={formData.level} onChange={handleChange} placeholder="Level (beginner, etc.)" style={{ padding: '8px' }} />
          <input name="force" value={formData.force} onChange={handleChange} placeholder="Force (push, pull)" style={{ padding: '8px' }} />
          <input name="primaryMuscles" value={formData.primaryMuscles} onChange={handleChange} placeholder="Primary Muscles (comma separated)" style={{ padding: '8px' }} />
        </div>

        <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#007BFF', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          {isEditing ? 'Update Exercise' : 'Save New Exercise'}
        </button>
        
        {isEditing && (
          <button type="button" onClick={resetForm} style={{ padding: '10px 20px', marginLeft: '10px', cursor: 'pointer' }}>
            Cancel
          </button>
        )}
      </form>

      {/* --- The List of Exercises --- */}
      <div style={{ border: '1px solid #eee', padding: '10px', borderRadius: '5px' }}>
        <h3>Current Exercises ({exercises.length})</h3>
        {exercises.map((exercise) => (
          <div key={exercise.id} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ddd', padding: '10px 0' }}>
            <div>
              <strong>{exercise.name}</strong> - {exercise.category}
            </div>
            <div>
              <button onClick={() => handleEdit(exercise)} style={{ marginRight: '10px', cursor: 'pointer' }}>Edit</button>
              <button onClick={() => handleDelete(exercise.id)} style={{ color: 'red', cursor: 'pointer' }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ManageSource;