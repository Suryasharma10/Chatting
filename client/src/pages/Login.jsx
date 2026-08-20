import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../services/api';
import socket from '../socket/socket';

function Login({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.email || !formData.password) {
      toast.error('Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);
      const response = await api.post('/auth/login', {
        email: formData.email.trim(),
        password: formData.password,
      });

      const user = response.data.user;
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(user));

      if (onAuthSuccess) {
        onAuthSuccess(user);
      }

      socket.connect();
      socket.emit('registerUser', user._id);
      toast.success('Welcome back!');
      navigate('/chat');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(167,139,250,0.25),transparent_35%),linear-gradient(135deg,#020617_0%,#111827_40%,#18181b_100%)] px-4 py-8 text-slate-100">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-violet-500/20 bg-slate-900/80 shadow-2xl shadow-violet-500/10 backdrop-blur-xl">
        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-8 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.28em] text-violet-100/80">Welcome back</p>
          <h1 className="text-3xl font-bold">Login</h1>
        </div>

        <form className="space-y-5 px-6 py-7" onSubmit={handleSubmit}>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">Email address</label>
            <input
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              type="email"
              name="email"
              placeholder="name@example.com"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">Password</label>
            <input
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              type="password"
              name="password"
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-3 font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>

          <p className="text-center text-sm text-slate-400">
            Don’t have an account?{' '}
            <Link to="/signup" className="font-medium text-violet-300 hover:text-violet-200">
              Create one
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default Login;