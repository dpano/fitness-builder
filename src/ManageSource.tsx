import { useState, useEffect, ChangeEvent, FormEvent, useMemo } from 'react';

interface Exercise {
  id: string;
  name: string;
  category: string;
  equipment: string;
  level: string;
  force?: string;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  executionType?: string;
  images?: string[];
  instructions?: string[];
  coachNote?: string;
}

const mapEquipmentToTarget = (sourceEquipment?: string): string => {
  if (!sourceEquipment) return "Bodyweight";
  const mapper: Record<string, string> = {
    "dumbbell": "Dumbbell", "dumbbells": "Dumbbell", 
    "bodyweight": "Bodyweight", "body only": "Bodyweight", 
    "bands": "Resistance Band", "band": "Resistance Band", "resistance band": "Resistance Band",
    "barbell": "Barbell", "kettlebell": "Kettlebell", "kettlebells": "Kettlebell",
    "machine": "Machine", "cable": "Machine", "pull up bar": "Pull Up Bar"
  };
  return mapper[sourceEquipment.toLowerCase().trim()] || "Bodyweight"; 
};

const mapMuscleToGroup = (sourceMuscle?: string): string => {
  if (!sourceMuscle) return "Full Body";
  const mapper: Record<string, string> = {
    "abdominals": "Core", "abductors": "Legs", "adductors": "Legs", "biceps": "Arms",
    "calves": "Legs", "chest": "Chest", "forearms": "Arms", "glutes": "Legs",
    "hamstrings": "Legs", "lats": "Back", "lower back": "Back", "middle back": "Back",
    "neck": "Shoulders", "quadriceps": "Legs", "shoulders": "Shoulders", "traps": "Back", "triceps": "Arms"
  };
  return mapper[sourceMuscle.toLowerCase()] || "Full Body";
};

const formatExerciseForExport = (source: Exercise) => {
  const capitalize = (text?: string) => {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  return {
    id: source.id.toLowerCase().replace(/_/g, '-'), 
    name: source.name,
    type: capitalize(source.category),
    muscleGroup: source.primaryMuscles && source.primaryMuscles.length > 0 
      ? mapMuscleToGroup(source.primaryMuscles[0]) : "Full Body",
    primaryMuscles: source.primaryMuscles || [],
    secondaryMuscles: source.secondaryMuscles || [],
    equipment: mapEquipmentToTarget(source.equipment),
    difficulty: capitalize(source.level),
    imageUrl: source.images ? source.images.map((imgPath) => `/exercises/${imgPath}`) : [],
    executionType: source.executionType || "Reps", 
    instructions: source.instructions || [],
    coachNote: source.coachNote || ""
  };
};

function ManageSource() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [targetIds, setTargetIds] = useState<Set<string>>(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState('');
  const [selectedForce, setSelectedForce] = useState('');
  const [targetFilter, setTargetFilter] = useState(''); 
  
  // --- NEW: Dropdown State ---
  const [coachNoteFilter, setCoachNoteFilter] = useState('');
  
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [formData, setFormData] = useState({
    id: '', name: '', category: '', equipment: '', level: '', force: '', 
    primaryMuscles: '', secondaryMuscles: '', 
    executionType: 'Reps', instructions: '', coachNote: '', images: [] as string[] 
  });
  const [newImages, setNewImages] = useState<{ file: File; preview: string }[]>([]);

  useEffect(() => {
    fetchExercises();
    fetchTargetLibrary();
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

  const fetchTargetLibrary = async () => {
    try {
      const response = await fetch('/api/target');
      const data = await response.json();
      const targetList = data.exercises || (Array.isArray(data) ? data : []);
      setTargetIds(new Set(targetList.map((ex: any) => ex.id)));
    } catch (error) {
      console.error("Could not load target exercises", error);
    }
  };

  const filterOptions = useMemo(() => {
    const muscles = new Set<string>();
    const levels = new Set<string>();
    const equipments = new Set<string>();
    const forces = new Set<string>();

    exercises.forEach((ex) => {
      if (ex.level) levels.add(ex.level);
      if (ex.equipment) equipments.add(ex.equipment);
      if (ex.force) forces.add(ex.force);
      if (ex.primaryMuscles) ex.primaryMuscles.forEach(m => muscles.add(m));
    });

    return {
      muscles: Array.from(muscles).sort(), levels: Array.from(levels).sort(),
      equipments: Array.from(equipments).sort(), forces: Array.from(forces).sort(), 
    };
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((exercise) => {
      const matchesSearch = exercise.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesMuscle = selectedMuscle === '' || (exercise.primaryMuscles && exercise.primaryMuscles.includes(selectedMuscle));
      const matchesLevel = selectedLevel === '' || exercise.level === selectedLevel;
      const matchesEquipment = selectedEquipment === '' || exercise.equipment === selectedEquipment;
      const matchesForce = selectedForce === '' || exercise.force === selectedForce;
      
      const targetFormatId = exercise.id.toLowerCase().replace(/_/g, '-');
      const isInTarget = targetIds.has(targetFormatId);
      const matchesTargetStatus = targetFilter === '' || 
                                  (targetFilter === 'in_target' && isInTarget) || 
                                  (targetFilter === 'not_in_target' && !isInTarget);

      // --- NEW: Dropdown Filter Logic ---
      const hasNote = exercise.coachNote && exercise.coachNote.trim().length > 0;
      const matchesCoachNote = coachNoteFilter === '' || 
                               (coachNoteFilter === 'with_note' && hasNote) || 
                               (coachNoteFilter === 'without_note' && !hasNote);

      return matchesSearch && matchesMuscle && matchesLevel && matchesEquipment && matchesForce && matchesTargetStatus && matchesCoachNote;
    });
  }, [exercises, searchTerm, selectedMuscle, selectedLevel, selectedEquipment, selectedForce, targetFilter, targetIds, coachNoteFilter]);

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
          await fetch(`/api/exercises?id=${updatedEx.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedEx),
          });
        }
        alert(`Successfully generated notes for ${selectedExercises.length} exercises!`);
        setSelectedIds(new Set()); 
        fetchExercises(); 
      } else {
        alert("Failed to generate notes: " + (data.error || "Unknown error"));
      }
    } catch (error) {
      console.error(error); alert("Network error connecting to AI.");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleAddToTarget = async () => {
    const selectedExercises = exercises.filter((ex) => selectedIds.has(ex.id));
    const formattedExercises = selectedExercises.map(formatExerciseForExport);

    try {
      const response = await fetch('/api/target', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formattedExercises),
      });

      if (response.ok) {
        alert(`Successfully pushed ${formattedExercises.length} exercises to Target. Existing entries were updated!`);
        setSelectedIds(new Set()); 
        fetchTargetLibrary(); 
      } else {
        const err = await response.json();
        alert(`Error: ${err.error || 'Failed to save'}`);
      }
    } catch (error) {
      console.error("Failed to save to target:", error);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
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
    setFormData(prev => ({ ...prev, images: prev.images.filter((_, index) => index !== indexToRemove) }));
  };

  const removeNewImage = (indexToRemove: number) => {
    setNewImages(prev => {
      URL.revokeObjectURL(prev[indexToRemove].preview);
      return prev.filter((_, index) => index !== indexToRemove);
    });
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
        await fetch(`/api/exercises?id=${formData.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(exerciseToSave) });
      } else {
        exerciseToSave.id = formData.name.toLowerCase().replace(/ /g, '_');
        await fetch('/api/exercises', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(exerciseToSave) });
      }
      resetForm();
      fetchExercises();
    } catch (error) { console.error("Could not save exercise", error); }
  };

  const handleAddNew = () => {
    setFormData({ id: '', name: '', category: '', equipment: '', level: '', force: '', primaryMuscles: '', secondaryMuscles: '', executionType: 'Reps', instructions: '', coachNote: '', images: [] });
    newImages.forEach(img => URL.revokeObjectURL(img.preview));
    setNewImages([]);
    setIsEditing(false); setIsModalOpen(true);
  };

  const handleEdit = (exercise: Exercise) => {
    setFormData({
      id: exercise.id, name: exercise.name, category: exercise.category, equipment: exercise.equipment,
      level: exercise.level, force: exercise.force || '',
      primaryMuscles: exercise.primaryMuscles ? exercise.primaryMuscles.join(', ') : '',
      secondaryMuscles: exercise.secondaryMuscles ? exercise.secondaryMuscles.join(', ') : '', 
      executionType: exercise.executionType || 'Reps', 
      instructions: exercise.instructions ? exercise.instructions.join('\n') : '',
      coachNote: exercise.coachNote || '', images: exercise.images || [] 
    });
    newImages.forEach(img => URL.revokeObjectURL(img.preview));
    setNewImages([]); 
    setIsEditing(true); setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this exercise?")) return;
    try {
      await fetch(`/api/exercises?id=${id}`, { method: 'DELETE' });
      fetchExercises(); 
    } catch (error) { console.error("Could not delete exercise", error); }
  };

  const resetForm = () => {
    setFormData({ id: '', name: '', category: '', equipment: '', level: '', force: '', primaryMuscles: '', secondaryMuscles: '', executionType: 'Reps', instructions: '', coachNote: '', images: [] });
    newImages.forEach(img => URL.revokeObjectURL(img.preview));
    setNewImages([]);
    setIsEditing(false); setIsModalOpen(false);
  };

  const renderedExerciseList = useMemo(() => {
    if (filteredExercises.length === 0) return <p>No exercises match your filters.</p>;
    return filteredExercises.map((exercise) => {
      const targetFormatId = exercise.id.toLowerCase().replace(/_/g, '-');
      const isInTarget = targetIds.has(targetFormatId);

      return (
        <div key={exercise.id} style={{ 
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #ddd', padding: '15px 10px',
          backgroundColor: isInTarget ? '#e8f5e9' : 'transparent', borderRadius: '4px', marginBottom: '5px'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '15px' }}>
            <input type="checkbox" checked={selectedIds.has(exercise.id)} onChange={() => toggleSelection(exercise.id)} style={{ cursor: 'pointer', transform: 'scale(1.2)', marginTop: '5px' }} />
            <div>
              <strong>{exercise.name}</strong> - {exercise.category}
              {isInTarget && <span style={{ marginLeft: '10px', fontSize: '0.8em', backgroundColor: '#4CAF50', color: 'white', padding: '2px 6px', borderRadius: '10px' }}>In Target 🎯</span>}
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
            <button onClick={() => handleEdit(exercise)} style={{ marginRight: '10px', cursor: 'pointer', padding: '6px 12px' }}>Edit</button>
            <button onClick={() => handleDelete(exercise.id)} style={{ color: 'white', backgroundColor: '#ff4d4d', border: 'none', borderRadius: '4px', cursor: 'pointer', padding: '6px 12px' }}>Delete</button>
          </div>
        </div>
      );
    });
  }, [filteredExercises, targetIds, selectedIds]);

  const areAllFilteredSelected = filteredExercises.length > 0 && filteredExercises.every(ex => selectedIds.has(ex.id));

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ margin: 0 }}>⚙️ Manage Source Library</h1>
        <button onClick={handleAddNew} style={{ padding: '10px 20px', backgroundColor: '#007BFF', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          ➕ Add New Exercise
        </button>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '5px', border: '1px solid #ddd' }}>
        <input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ flex: '1 1 150px', padding: '8px' }} />
        <select value={selectedMuscle} onChange={(e) => setSelectedMuscle(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Muscles</option>
          {filterOptions.muscles.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={selectedForce} onChange={(e) => setSelectedForce(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Forces</option>
          {filterOptions.forces.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Levels</option>
          {filterOptions.levels.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={selectedEquipment} onChange={(e) => setSelectedEquipment(e.target.value)} style={{ padding: '8px', textTransform: 'capitalize' }}>
          <option value="">All Equipment</option>
          {filterOptions.equipments.map(eq => <option key={eq} value={eq}>{eq}</option>)}
        </select>
        <select value={targetFilter} onChange={(e) => setTargetFilter(e.target.value)} style={{ padding: '8px' }}>
          <option value="">All Sync Statuses</option>
          <option value="in_target">In Target 🎯</option>
          <option value="not_in_target">Not In Target</option>
        </select>
        
        {/* --- NEW: Dropdown for Coach Notes --- */}
        <select value={coachNoteFilter} onChange={(e) => setCoachNoteFilter(e.target.value)} style={{ padding: '8px' }}>
          <option value="">All Coach Notes</option>
          <option value="with_note">With Coach Note 📝</option>
          <option value="without_note">Without Coach Note</option>
        </select>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <h3 style={{ margin: 0 }}>Current Exercises ({filteredExercises.length})</h3>
          
          {filteredExercises.length > 0 && (
            <button 
              onClick={handleSelectAllFiltered}
              style={{ padding: '4px 8px', fontSize: '0.85em', backgroundColor: areAllFilteredSelected ? '#e0e0e0' : '#4CAF50', color: areAllFilteredSelected ? '#333' : 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              {areAllFilteredSelected ? 'Deselect All' : 'Select All Filtered'}
            </button>
          )}
        </div>
        
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            onClick={handleGenerateAINotes} disabled={selectedIds.size === 0 || isGeneratingAI}
            style={{ padding: '10px 15px', backgroundColor: selectedIds.size > 0 ? '#673ab7' : '#ccc', color: 'white', border: 'none', borderRadius: '4px', cursor: selectedIds.size > 0 ? 'pointer' : 'not-allowed' }}
          >
            {isGeneratingAI ? '🤖 Generating...' : `🤖 Generate Coach Notes (${selectedIds.size})`}
          </button>
          <button 
            onClick={handleAddToTarget} disabled={selectedIds.size === 0}
            style={{ padding: '10px 15px', backgroundColor: selectedIds.size > 0 ? '#4CAF50' : '#ccc', color: 'white', border: 'none', borderRadius: '4px', cursor: selectedIds.size > 0 ? 'pointer' : 'not-allowed' }}
          >
            Add Selected to Target ({selectedIds.size})
          </button>
        </div>
      </div>

      <div style={{ border: '1px solid #eee', padding: '10px', borderRadius: '5px', maxHeight: '600px', overflowY: 'auto' }}>
        {renderedExerciseList}
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px', boxSizing: 'border-box' }}>
          <div style={{ backgroundColor: '#fff', padding: '30px', borderRadius: '8px', width: '100%', maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
            
            <h2 style={{ marginTop: 0, borderBottom: '2px solid #eee', paddingBottom: '10px' }}>
              {isEditing ? 'Edit Source Exercise' : 'Add New Source Exercise'}
            </h2>
            
            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Name</label><input required name="name" value={formData.name} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Category</label><input required name="category" value={formData.category} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Equipment</label><input name="equipment" value={formData.equipment} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Level</label><input name="level" value={formData.level} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Force</label><input name="force" value={formData.force} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                
                <div>
                  <label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Execution Type</label>
                  <select name="executionType" value={formData.executionType} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
                    <option value="Reps">Reps</option>
                    <option value="Time">Time</option>
                  </select>
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                 <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Primary Muscles (comma separated)</label><input name="primaryMuscles" value={formData.primaryMuscles} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
                 <div><label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Secondary Muscles (comma separated)</label><input name="secondaryMuscles" value={formData.secondaryMuscles} onChange={handleChange} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} /></div>
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold' }}>Instructions (One per line)</label>
                <textarea name="instructions" value={formData.instructions} onChange={handleChange} style={{ width: '100%', padding: '8px', minHeight: '80px', fontFamily: 'inherit', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }} />
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '0.9em', fontWeight: 'bold', color: '#673ab7' }}>Coach Note (AI or Manual)</label>
                <textarea name="coachNote" value={formData.coachNote} onChange={handleChange} placeholder="Keep your core tight!" style={{ width: '100%', padding: '8px', minHeight: '60px', fontFamily: 'inherit', borderRadius: '4px', border: '1px solid #673ab7', backgroundColor: '#f3e5f5', boxSizing: 'border-box' }} />
              </div>

              <div style={{ marginBottom: '20px', padding: '10px', backgroundColor: '#f9f9f9', borderRadius: '4px' }}>
                <h4 style={{ marginTop: 0 }}>Images</h4>
                <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  {formData.images.map((imgPath, idx) => (
                    <div key={`existing-${idx}`} style={{ position: 'relative' }}>
                      <img src={`/exercises/${imgPath}`} alt="exercise" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #ccc' }} />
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
                <input type="file" accept="image/*" multiple onChange={handleFileChange} />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" onClick={resetForm} style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#e0e0e0', border: 'none', borderRadius: '4px', fontWeight: 'bold' }}>Cancel</button>
                <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#007BFF', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>{isEditing ? 'Save Changes' : 'Create Exercise'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageSource;