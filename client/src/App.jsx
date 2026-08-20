import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import api from './services/api';
import socket from './socket/socket';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Chat from './pages/chat';

const ProtectedRoute = () => {
  const token = localStorage.getItem('token');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

const App = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSession = async () => {
      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('token');

      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me');
        const currentUser = response.data.user;
        localStorage.setItem('user', JSON.stringify(currentUser));
        setUser(currentUser);
        socket.connect();
        socket.emit('registerUser', currentUser._id);
      } catch (error) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    loadSession();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex items-center gap-3 rounded-full border border-violet-500/30 bg-slate-900/80 px-5 py-3 shadow-lg shadow-violet-500/10">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-300 border-t-transparent" />
          <span className="text-sm font-medium">Loading your session...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login onAuthSuccess={setUser} />} />
          <Route path="/signup" element={<Signup />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/chat" element={<Chat currentUser={user} setCurrentUser={setUser} />} />
          </Route>

          <Route path="*" element={<Navigate to={user ? '/chat' : '/login'} replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#18181b',
            color: '#f4f4f5',
            border: '1px solid rgba(168, 85, 247, 0.35)',
          },
        }}
      />
    </>
  );
};

export default App