import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Builder from './Builder';      
import ManageSource from './ManageSource'; 
import ManageTarget from './ManageTarget'; // <-- Add the new import

function App() {
  return (
    <Router>
      <div>
        <nav style={{ backgroundColor: '#333', padding: '15px', marginBottom: '20px' }}>
          <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', gap: '20px' }}>
            <Link to="/" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
              🏋️ Builder
            </Link>
            <Link to="/source" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
              ⚙️ Manage Source
            </Link>
            <Link to="/target" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
              🎯 Target Library
            </Link>
          </div>
        </nav>

        <Routes>
          <Route path="/" element={<Builder />} />
          <Route path="/source" element={<ManageSource />} />
          <Route path="/target" element={<ManageTarget />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;