import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGame } from './context/GameContext';

// استيراد الصفحات
import Home from './pages/Home';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Lobby from './pages/Lobby';
import Game from './pages/Game';

function App() {
  const { user, loading } = useGame();
  const location = useLocation();

  // منع ظهور أي شيء لحد ما الـ Auth يحمل
  if (loading) {
    return (
      <div className="h-screen bg-void flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-gold border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-void text-white font-tajawal selection:bg-gold/30">
      {/* AnimatePresence عشان الانتقال بين الصفحات يكون ناعم */}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          
          {/* 1. الصفحة الرئيسية (القصة) */}
          <Route path="/" element={user ? <Navigate to="/dashboard" /> : <Home />} />

          {/* 2. صفحة الدخول (عربي فقط) */}
          <Route path="/auth" element={user ? <Navigate to="/dashboard" /> : <Auth />} />

          {/* 3. لوحة التحكم (Dashboard) */}
          <Route 
            path="/dashboard" 
            element={user ? <Dashboard /> : <Navigate to="/auth" />} 
          />

          {/* 4. لوبي الانتظار (Lobby) */}
          <Route 
            path="/lobby/:roomId" 
            element={user ? <Lobby /> : <Navigate to="/auth" />} 
          />

          {/* 5. صفحة اللعبة (Game) - دي اللي كانت ناقصة ومسببة الشاشة السوداء */}
          <Route 
            path="/game/:roomId" 
            element={user ? <Game /> : <Navigate to="/auth" />} 
          />

          {/* 6. في حال دخل مسار غلط، يرجعه للرئيسية */}
          <Route path="*" element={<Navigate to="/" />} />

        </Routes>
      </AnimatePresence>
    </div>
  );
}

export default App;