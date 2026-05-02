import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Builder from './Builder.jsx';      
import ManageSource from './ManageSource.jsx'; 

function App() {
  return (
    <Router>
      <div>
        {/* Simple Navigation Bar */}
        <nav style={{ backgroundColor: '#333', padding: '15px', marginBottom: '20px' }}>
          <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', gap: '20px' }}>
            <Link to="/" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
              🏋️ Workout Builder
            </Link>
            <Link to="/manage" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
              ⚙️ Manage Library
            </Link>
          </div>
        </nav>

        {/* The Router swapping between your pages */}
        <Routes>
          <Route path="/" element={<Builder />} />
          <Route path="/manage" element={<ManageSource />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;