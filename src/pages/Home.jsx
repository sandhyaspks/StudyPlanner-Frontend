import React from 'react';
import { Link } from 'react-router-dom';

const Home = () => {
  return (
    <div className="home-container">
      <nav className="navbar">
        <div className="logo">StudyPlanner AI</div>
        <div className="nav-links">
          <Link to="/login" className="btn-secondary">Login</Link>
          <Link to="/signup" className="btn-primary">Sign Up</Link>
        </div>
      </nav>

      <main className="hero-section">
        <h1>Master Your Study Schedule</h1>
        <p>A smart planner that breaks down assignments into actionable daily tasks, tracks your progress, and helps you achieve your academic goals.</p>
        <div className="hero-actions">
          <Link to="/signup" className="btn-primary-large">Get Started for Free</Link>
        </div>
      </main>

      <section className="features-preview">
        <div className="feature-card">
          <h2>Task Breakdown</h2>
          <p>Easily split large assignments into smaller, manageable tasks.</p>
        </div>
        <div className="feature-card">
          <h2>Kanban Board</h2>
          <p>Drag and drop tasks through stages: Todo, In Progress, and Done.</p>
        </div>
        <div className="feature-card">
          <h2>Study Velocity</h2>
          <p>Track the time you spend studying and measure your daily progress.</p>
        </div>
      </section>
    </div>
  );
};

export default Home;
