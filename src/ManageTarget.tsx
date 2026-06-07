import { useState, useEffect, useMemo, ChangeEvent, FormEvent } from 'react';

interface TargetExercise {
  id: string;
  name: string;
  type: string;
  muscleGroup: string;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  equipment: string;
  difficulty: string;
  imageUrl: string[];
  executionType: string;
  instructions: string[];
  coachNote?: string;
}

const MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Full Body"];
const EQUIPMENT = ["Dumbbell", "Barbell", "Kettlebell", "Machine", "Bodyweight", "Resistance Band", "Pull-up Bar"];
const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];
const TYPES = ["Strength", "Cardio", "Warmup", "Cooldown"];
const EXECUTION_TYPES = ["Reps", "Time"];

function ManageTarget() {
  const [exercises, setExercises] = useState<TargetExercise[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState('');
  const [selectedType, setSelectedType] = useState('');
  
  // --- NEW: Dropdown State ---
  const [coachNoteFilter, setCoachNoteFilter] = useState('');

  const [formData, setFormData] = useState({
    id: '', name: '', type: 'Strength', muscleGroup: 'Full Body', 
    primaryMuscles: '', secondaryMuscles: '', 
    equipment: 'Bodyweight', difficulty: 'Beginner', executionType: 'Reps', 
    instructions: '', coachNote: '', imageUrl: [] as string[]
  });

  const [newImages, setNewImages] = useState<{ file: File; preview: string }[]>([]);

  useEffect(() => {
    fetchTargetExercises();
  }, []);

  const fetchTargetExercises = async () => {
    try {
      const response = await fetch('/api/target');
      const data = await response.json();
      if (data && Array.isArray(data.exercises)) setExercises(data.exercises);
      else if (Array.isArray(data)) setExercises(data);
      else setExercises([]); 
    } catch (error) {
      console.error("Could not load target exercises", error);
      setExercises([]); 
    } finally {
      setIsLoading(false);
    }
  };

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const matchesSearch = ex.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesMuscle = selectedMuscle === '' || ex.muscleGroup === selectedMuscle;
      const matchesEquipment = selectedEquipment === '' || ex.equipment === selectedEquipment;
      const matchesDifficulty = selectedDifficulty === '' || ex.difficulty === selectedDifficulty;
      const matchesType = selectedType === '' || ex.type === selectedType;
      
      // --- NEW: Dropdown Filter Logic ---
      const hasNote = ex.coachNote && ex.coachNote.trim().length > 0;
      const matchesCoachNote = coachNoteFilter === '' || 
                               (coachNoteFilter === 'with_note' && hasNote) || 
                               (coachNoteFilter === 'without_note' && !hasNote);

      return matchesSearch && matchesMuscle && matchesEquipment && matchesDifficulty && matchesType && matchesCoachNote;
    });
  }, [exercises, searchTerm, selectedMuscle, selectedEquipment, selectedDifficulty, selectedType, coachNoteFilter]);

  const toggleSelection = (id: string) => {
    const newSelectedIds = new Set(selectedIds);
    if (newSelectedIds.has(id)) newSelectedIds.delete(id);
    else newSelectedIds.add(id);
    setSelectedIds(newSelectedIds);
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredExercises.map(ex => ex.id);
    const areAllSelected = filteredIds.every(id => selectedIds.has(id));

    const newSelectedIds = new Set(selectedIds);
    
    if (areAllSelected) {
      filteredIds.forEach(id => newSelectedIds.delete(id));
    } else {
      filteredIds.forEach(id => newSelectedIds.add(id));
    }
    
    setSelectedIds(newSelectedIds);
  };

  const handleGenerateAINotes = async () => {
    const selectedExercises = exercises.filter(ex => selectedIds.has(ex.id));
    if (selectedExercises.length === 0) return;

    setIsGeneratingAI(true);
    try {
      const response = await fetch('/api/generate-notes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exercises: selectedExercises }),
      });

      const data = await response.json();
      if (response.ok && data.decoratedExercises) {
        for (const updatedEx of data.decoratedExercises) {
          await fetch(`/api/target?id=${updatedEx.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedEx),
          });
        }
        alert(`Successfully generated notes for ${selectedExercises.length} exercises!`);
        setSelectedIds(new Set()); 
        fetchTargetExercises(); 
      } else {
        alert("Failed to generate notes: " + (data.error || "Unknown error"));
      }
    } catch (error) {
      console.error(error); alert("Network error connecting to AI.");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    const newImageObjects = files.map(file => ({ file, preview: URL.createObjectURL(file) }));
    setNewImages(prev => [...prev, ...newImageObjects]);
  };

  const removeExistingImage = (indexToRemove: number) => {
    setFormData(prev => ({ ...prev, imageUrl: prev.imageUrl.filter((_, index) => index !== indexToRemove) }));
  };

  const removeNewImage = (indexToRemove: number) => {
    setNewImages(prev => {
      URL.revokeObjectURL(prev[indexToRemove].preview);
      return prev.filter((_, index) => index !== indexToRemove);
    });
  };

  const handleEdit = (exercise: TargetExercise) => {
    setFormData({
      id: exercise.id, name: exercise.name, type: exercise.type || 'Strength',
      muscleGroup: exercise.muscleGroup || 'Full Body', 
      primaryMuscles: exercise.primaryMuscles ? exercise.primaryMuscles.join(', ') : '',
      secondaryMuscles: exercise.secondaryMuscles ? exercise.secondaryMuscles.join(', ') : '',
      equipment: exercise.equipment || 'Bodyweight', difficulty: exercise.difficulty || 'Beginner', 
      executionType: exercise.executionType || 'Reps',
      instructions: exercise.instructions ? exercise.instructions.join('\n') : '',
      coachNote: exercise.coachNote || '', imageUrl: exercise.imageUrl || []
    });
    newImages.forEach(img => URL.revokeObjectURL(img.preview));
    setNewImages([]); 
    setIsEditing(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const base64Files = await Promise.all(newImages.map(img => toBase64(img.file)));

    const exerciseToSave = {
      ...formData,
      primaryMuscles: formData.primaryMuscles.split(',').map(item => item.trim()).filter(Boolean),
      secondaryMuscles: formData.secondaryMuscles.split(',').map(item => item.trim()).filter(Boolean),
      instructions: formData.instructions.split('\n').map(item => item.trim()).filter(Boolean),
      newImages: base64Files,
    };

    try {
      if (isEditing) {
        await fetch(`/api/target?id=${formData.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(exerciseToSave) });
      }
      resetForm();
      fetchTargetExercises();
    } catch (error) { console.error("Could not save target exercise", error); }
  };

  const resetForm = () => {
    setFormData({ id: '', name: '', type: 'Strength', muscleGroup: 'Full Body', primaryMuscles: '', secondaryMuscles: '', equipment: 'Bodyweight', difficulty: 'Beginner', executionType: 'Reps', instructions: '', coachNote: '', imageUrl: [] });
    newImages.forEach(img => URL.revokeObjectURL(img.preview));
    setNewImages([]); setIsEditing(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Remove this exercise from your final target library?")) return;
    try {
      await fetch(`/api/target?id=${id}`, { method: 'DELETE' });
      fetchTargetExercises();
    } catch (error) { console.error("Could not delete exercise", error); }
  };

  const stats = useMemo(() => {
    const counts = { muscleGroup: {} as Record<string, number>, equipment: {} as Record<string, number>, difficulty: {} as Record<string, number>, type: {} as Record<string, number> };
    exercises.forEach(ex => {
      counts.muscleGroup[ex.muscleGroup || 'Unknown'] = (counts.muscleGroup[ex.muscleGroup || 'Unknown'] || 0) + 1;
      counts.equipment[ex.equipment || 'Unknown'] = (counts.equipment[ex.equipment || 'Unknown'] || 0) + 1;
      counts.difficulty[ex.difficulty || 'Unknown'] = (counts.difficulty[ex.difficulty || 'Unknown'] || 0) + 1;
      counts.type[ex.type || 'Unknown'] = (counts.type[ex.type || 'Unknown'] || 0) + 1;
    });
    return counts;
  }, [exercises]);

  const renderStatBlock = (title: string, data: Record<string, number>) => {
    const sortedEntries = Object.entries(data).sort((a, b) => b[1] - a[1]);
    return (
      <div style={{ flex: '1 1 180px', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '8px', border: '1px solid #ddd' }}>
        <h4 style={{ marginTop: 0, marginBottom: '10px', color: '#333' }}>{title}</h4>
        {sortedEntries.length === 0 ? <div style={{ fontSize: '0.9em', color: '#888' }}>No data</div> : (
          <ul style={{ listStyleType: 'none', padding: 0, margin: 0 }}>
            {sortedEntries.map(([name, count]) => (
              <li key={name} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.9em' }}>
                <span style={{ textTransform: 'capitalize' }}>{name}</span>
                <span style={{ fontWeight: 'bold', backgroundColor: '#e0e0e0', padding: '2px 8px', borderRadius: '12px', fontSize: '0.85em' }}>{count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const areAllFilteredSelected = filteredExercises.length > 0 && filteredExercises.every(ex => selectedIds.has(ex.id));

  if (isLoading) return <div style={{ padding: '20px', textAlign: 'center' }}>Loading target library...</div>;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px' }}>
      <h1>🎯 Manage Target Library</h1>
      
      {exercises.length > 0 && (
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ borderBottom: '2px solid #eee', paddingBottom: '10px' }}>Library Statistics ({exercises.length} Total)</h3>
          <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
            {renderStatBlock("💪 Muscle Groups", stats.muscleGroup)}
            {renderStatBlock("🏋️‍♂️ Equipment", stats.equipment)}
            {renderStatBlock("⭐ Difficulty", stats.difficulty)}
            {renderStatBlock("🔄 Type", stats.type)}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '5px', border: '1px solid #ddd' }}>
        <input type="text" placeholder="Search by name..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ flex: '1 1 150px', padding: '8px' }} />
        <select value={selectedMuscle} onChange={(e) => setSelectedMuscle(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Muscles</option>
          {MUSCLE_GROUPS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Types</option>
          {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={selectedDifficulty} onChange={(e) => setSelectedDifficulty(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Difficulties</option>
          {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={selectedEquipment} onChange={(e) => setSelectedEquipment(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Equipment</option>
          {EQUIPMENT.map(e => <option key={e} value={e}>{e}</option>)}
        </select>
        
        {/* --- NEW: Coach Note Dropdown --- */}
        <select value={coachNoteFilter} onChange={(e) => setCoachNoteFilter(e.target.value)} style={{ padding: '8px' }}>
          <option value="">All Coach Notes</option>
          <option value="with_note">With Coach Note 📝</option>
          <option value="without_note">Without Coach Note</option>
        </select>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <h3 style={{ margin: 0 }}>Exercise List ({filteredExercises.length} matches)</h3>
          
          {filteredExercises.length > 0 && (
            <button 
              onClick={handleSelectAllFiltered}
              style={{ padding: '4px 8px', fontSize: '0.85em', backgroundColor: areAllFilteredSelected ? '#e0e0e0' : '#4CAF50', color: areAllFilteredSelected ? '#333' : 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              {areAllFilteredSelected ? 'Deselect All' : 'Select All Filtered'}
            </button>
          )}
        </div>

        <button 
          onClick={handleGenerateAINotes} disabled={selectedIds.size === 0 || isGeneratingAI}
          style={{ padding: '8px 15px', backgroundColor: selectedIds.size > 0 ? '#673ab7' : '#ccc', color: 'white', border: 'none', borderRadius: '4px', cursor: selectedIds.size > 0 ? 'pointer' : 'not-allowed' }}
        >
          {isGeneratingAI ? '🤖 Generating...' : `🤖 Generate Coach Notes (${selectedIds.size})`}
        </button>
      </div>

      <div style={{ border: '1px solid #eee', padding: '10px', borderRadius: '5px' }}>
        {filteredExercises.length === 0 ? <p>No exercises match your filters.</p> : (
          filteredExercises.map((exercise) => (
            <div key={exercise.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #ddd', padding: '15px 0' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '15px' }}>
                <input type="checkbox" checked={selectedIds.has(exercise.id)} onChange={() => toggleSelection(exercise.id)} style={{ cursor: 'pointer', transform: 'scale(1.2)', marginTop: '5px' }} />
                <div>
                  <div style={{ fontSize: '1.1em', fontWeight: 'bold' }}>{exercise.name}</div>
                  <div style={{ fontSize: '0.85em', color: '#666', marginTop: '4px' }}>
                    <span style={{ marginRight: '10px', fontWeight: 'bold', color: '#2E7D32' }}>{exercise.muscleGroup}</span>
                    <span style={{ marginRight: '10px' }}>🏋️‍♂️ {exercise.equipment}</span>
                    <span style={{ marginRight: '10px' }}>⭐ {exercise.difficulty}</span>
                    <span>🔄 {exercise.type}</span>
                  </div>
                  <div style={{ fontSize: '0.85em', color: '#555', marginTop: '4px' }}>
                     Primary: {exercise.primaryMuscles?.join(', ') || 'N/A'} 
                     {exercise.secondaryMuscles && exercise.secondaryMuscles.length > 0 && ` | Secondary: ${exercise.secondaryMuscles.join(', ')}`}
                  </div>
                  {exercise.coachNote && (
                    <div style={{ marginTop: '8px', fontSize: '0.9em', color: '#4a148c', backgroundColor: '#f3e5f5', padding: '6px 10px', borderRadius: '4px', fontStyle: 'italic' }}>
                      💡 {exercise.coachNote}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <button onClick={() => handleEdit(exercise)} style={{ marginRight: '10px', backgroundColor: '#007BFF', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}>Edit</button>
                <button onClick={() => handleDelete(exercise.id)} style={{ backgroundColor: '#ff4d4d', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}>Remove</button>
              </div>
            </div>
          ))
        )}
      </div>

      {isEditing && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: '#fff', padding: '30px', borderRadius: '8px', width: '100%', maxWidth: '750px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
            <h2 style={{ marginTop: 0, color: '#4CAF50', borderBottom: '2px solid #eee', paddingBottom: '10px', marginBottom: '20px' }}>
              Edit Target Exercise
            </h2>

            <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f9f9f9', borderRadius: '4px', border: '1px solid #ddd' }}>
              <h4 style={{ marginTop: 0, marginBottom: '10px' }}>Images</h4>
              <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
                {formData.imageUrl.map((path, idx) => (
                  <div key={`existing-${idx}`} style={{ position: 'relative' }}>
                    <img src={path} alt="exercise" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #ccc' }} onError={(e: any) => e.target.src = 'https://via.placeholder.com/80?text=Error'} />
                    <button type="button" onClick={() => removeExistingImage(idx)} style={{ position: 'absolute', top: -5, right: -5, background: 'red', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer' }}>✕</button>
                  </div>
                ))}
                {newImages.map((imgObj, idx) => (
                  <div key={`new-${idx}`} style={{ position: 'relative' }}>
                    <img src={imgObj.preview} alt="new upload" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', border: '2px solid #4CAF50' }} />
                    <button type="button" onClick={() => removeNewImage(idx)} style={{ position: 'absolute', top: -5, right: -5, background: 'red', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer' }}>✕</button>
                  </div>
                ))}
              </div>
              <input type="file" accept="image/*" multiple onChange={handleFileChange} style={{ marginTop: '10px' }} />
            </div>

            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div><label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Name</label><input required name="name" value={formData.name} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Broad Muscle Group</label>
                  <select name="muscleGroup" value={formData.muscleGroup} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
                    {MUSCLE_GROUPS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div><label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Equipment</label>
                  <select name="equipment" value={formData.equipment} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
                    {EQUIPMENT.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
                <div><label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Difficulty</label>
                  <select name="difficulty" value={formData.difficulty} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
                    {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div><label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Type</label>
                  <select name="type" value={formData.type} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
                    {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div><label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Execution Type</label>
                  <select name="executionType" value={formData.executionType} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
                    {EXECUTION_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                 <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Primary Muscles (comma separated)</label><input name="primaryMuscles" value={formData.primaryMuscles} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                 <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Secondary Muscles (comma separated)</label><input name="secondaryMuscles" value={formData.secondaryMuscles} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '0.9em', marginBottom: '4px', fontWeight: 'bold' }}>Instructions (One step per line)</label>
                <textarea name="instructions" value={formData.instructions} onChange={handleChange} style={{ width: '100%', padding: '8px', minHeight: '100px', fontFamily: 'inherit', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold', color: '#673ab7' }}>Coach Note (AI or Manual)</label>
                <textarea name="coachNote" value={formData.coachNote} onChange={handleChange} placeholder="Keep your core tight!" style={{ width: '100%', padding: '8px', minHeight: '60px', fontFamily: 'inherit', borderRadius: '4px', border: '1px solid #673ab7', backgroundColor: '#f3e5f5', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" onClick={resetForm} style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#e0e0e0', border: 'none', borderRadius: '4px', fontWeight: 'bold' }}>Cancel</button>
                <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageTarget;