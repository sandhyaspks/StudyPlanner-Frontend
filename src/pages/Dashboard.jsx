import React, { useEffect, useState } from 'react';
import KanbanBoard from '../components/KanbanBoard';
import { useNavigate } from 'react-router-dom';
import { LogOut, LayoutDashboard, Settings } from 'lucide-react';
import api from '../services/api';

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [velocityData, setVelocityData] = useState({});

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    
    // Ensure auth token is set in axio instances in case of hard refresh
    const token = localStorage.getItem('token');
    if(token) {
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }

    fetchVelocity();
  }, []);

  const fetchVelocity = async () => {
      try {
          const res = await api.get('/sessions/velocity');
          setVelocityData(res.data);
      } catch(err) {
          console.error('Failed to fetch velocity', err);
      }
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete api.defaults.headers.common['Authorization'];
    navigate('/login');
  };

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">StudyPlanner AI</div>
        
        <nav className="sidebar-menu">
          <button className="menu-item active">
            <LayoutDashboard size={20} />
            Kanban Board
          </button>
          
          <div style={{marginTop: 'auto'}}>
            <button className="menu-item" style={{color: 'var(--text-secondary)'}}>
              <Settings size={20} />
              Settings
            </button>
            <button className="menu-item" onClick={handleLogout} style={{color: 'var(--danger)'}}>
              <LogOut size={20} />
              Logout
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <header className="dashboard-header">
          <div>
            <h1 style={{fontSize: '1.5rem', marginBottom: '0.25rem'}}>Welcome back, {user?.name || 'Student'}! 👋</h1>
            <p style={{color: 'var(--text-secondary)', fontSize: '0.9rem'}}>Track your tasks and keep up with your study velocity.</p>
          </div>
          
             <div style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
             <div style={{background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', padding: '0.5rem 1rem', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                 <span style={{color: 'var(--accent-secondary)'}}>⚡ Velocity (7d):</span> 
                 <span style={{fontWeight: 'bold'}}>{velocityData && typeof velocityData === 'object' ? Object.values(velocityData).reduce((a,b)=>a+(Number(b)||0), 0) : 0} mins</span>
             </div>
             <div style={{width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-primary)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 'bold'}}>
               {user?.name?.charAt(0).toUpperCase() || 'S'}
             </div>
          </div>
        </header>

        <section className="dashboard-body">
          <KanbanBoard />
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
