import { useState, useEffect, ChangeEvent, FormEvent } from 'react';

// 1. Updated interface to include instructions
interface Exercise {
  id: string;
  name: string;
  category: string;
  equipment: string;
  level: string;
  force?: string;
  primaryMuscles?: string[];
  images?: string[];
  instructions?: string[];
}

function ManageSource() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  
  // 2. Added instructions to the formData state
  const [formData, setFormData] = useState({
    id: '', 
    name: '', 
    category: '', 
    equipment: '', 
    level: '', 
    force: '', 
    primaryMuscles: '', 
    instructions: '', // Holds the text block for the textarea
    images: [] as string[] 
  });

  const [newImageFiles, setNewImageFiles] = useState<string[]>([]);

  useEffect(() => {
    fetchExercises();
  }, []);

  const fetchExercises = async () => {
    try {
      const response = await fetch('/api/exercises');
      const data = await response.json();
      setExercises(data);
    } catch (error) {
      console.error("Could not load exercises", error);
    }
  };

  // 3. Updated type to allow both inputs and textareas
  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    const base64Files = await Promise.all(files.map(toBase64));
    setNewImageFiles(prev => [...prev, ...base64Files]);
  };

  const removeExistingImage = (indexToRemove: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, index) => index !== indexToRemove)
    }));
  };

  const removeNewImage = (indexToRemove: number) => {
    setNewImageFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const exerciseToSave = {
      ...formData,
      // Split muscles by comma
      primaryMuscles: formData.primaryMuscles.split(',').map(item => item.trim()).filter(Boolean),
      // 4. Split instructions by line breaks and remove any empty lines
      instructions: formData.instructions.split('\n').map(item => item.trim()).filter(Boolean),
      newImages: newImageFiles, 
    };

    try {
      if (isEditing) {
        await fetch(`/api/exercises/${formData.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(exerciseToSave),
        });
      } else {
        exerciseToSave.id = formData.name.toLowerCase().replace(/ /g, '_');
        await fetch('/api/exercises', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(exerciseToSave),
        });
      }
      
      resetForm();
      fetchExercises();
    } catch (error) {
      console.error("Could not save exercise", error);
    }
  };

  const handleEdit = (exercise: Exercise) => {
    setFormData({
      id: exercise.id,
      name: exercise.name,
      category: exercise.category,
      equipment: exercise.equipment,
      level: exercise.level,
      force: exercise.force || '',
      primaryMuscles: exercise.primaryMuscles ? exercise.primaryMuscles.join(', ') : '',
      // 5. Join the instruction array back into a text block using line breaks
      instructions: exercise.instructions ? exercise.instructions.join('\n') : '',
      images: exercise.images || [] 
    });
    setNewImageFiles([]); 
    setIsEditing(true);
  };

  const handleDelete = async (id: string) => {
    const confirmDelete = window.confirm("Are you sure you want to delete this exercise?");
    if (!confirmDelete) return;

    try {
      await fetch(`/api/exercises/${id}`, { method: 'DELETE' });
      fetchExercises(); 
    } catch (error) {
      console.error("Could not delete exercise", error);
    }
  };

  const resetForm = () => {
    setFormData({ id: '', name: '', category: '', equipment: '', level: '', force: '', primaryMuscles: '', instructions: '', images: [] });
    setNewImageFiles([]);
    setIsEditing(false);
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1>Manage Source Library</h1>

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

        {/* --- NEW: Instructions Textarea --- */}
        <div style={{ marginBottom: '15px' }}>
          <textarea 
            name="instructions" 
            value={formData.instructions} 
            onChange={handleChange} 
            placeholder="Instructions (Enter each step on a new line)" 
            style={{ width: '100%', padding: '8px', minHeight: '100px', fontFamily: 'inherit', borderRadius: '4px', border: '1px solid #ccc' }} 
          />
        </div>

        {/* Images Section */}
        <div style={{ marginBottom: '20px', padding: '10px', backgroundColor: '#f9f9f9', borderRadius: '4px' }}>
          <h4>Images</h4>
          <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', marginBottom: '10px' }}>
            
            {formData.images.map((imgPath, idx) => (
              <div key={`existing-${idx}`} style={{ position: 'relative' }}>
                <img src={`/exercises/${imgPath}`} alt="exercise" style={{ width: '100px', height: '100px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #ccc' }} />
                <button type="button" onClick={() => removeExistingImage(idx)} style={{ position: 'absolute', top: -5, right: -5, background: 'red', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer' }}>✕</button>
              </div>
            ))}

            {newImageFiles.map((base64, idx) => (
              <div key={`new-${idx}`} style={{ position: 'relative' }}>
                <img src={base64} alt="new upload" style={{ width: '100px', height: '100px', objectFit: 'cover', borderRadius: '4px', border: '2px solid #4CAF50' }} />
                <button type="button" onClick={() => removeNewImage(idx)} style={{ position: 'absolute', top: -5, right: -5, background: 'red', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer' }}>✕</button>
              </div>
            ))}
          </div>
          
          <input type="file" accept="image/*" multiple onChange={handleFileChange} />
        </div>

        <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#007BFF', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          {isEditing ? 'Update Exercise' : 'Save New Exercise'}
        </button>
        
        {isEditing && (
          <button type="button" onClick={resetForm} style={{ padding: '10px 20px', marginLeft: '10px', cursor: 'pointer', backgroundColor: '#ccc', border: 'none', borderRadius: '4px' }}>
            Cancel
          </button>
        )}
      </form>

      {/* The List of Exercises */}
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