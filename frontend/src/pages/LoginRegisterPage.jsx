import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginRegisterPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: 'tech@indusxr.io',
    password: 'Tech@123',
    badgeId: 'TECH-205',
    role: 'TECHNICIAN'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        await register(form);
      } else {
        await login(form.email, form.password);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-container" style={{ maxWidth: '460px', marginTop: '2.5rem' }}>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
          <Cpu size={24} color="#38bdf8" />
          <h1 style={{ fontSize: '1.25rem' }}>
            {isRegister ? 'Register Technician / Admin' : 'IndusXR Operator Sign In'}
          </h1>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {isRegister && (
            <>
              <div>
                <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Full Name</label>
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Employee Badge ID</label>
                  <input
                    className="input"
                    required
                    value={form.badgeId}
                    onChange={(e) => setForm({ ...form, badgeId: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Role</label>
                  <select
                    className="select"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                  >
                    <option value="TECHNICIAN">TECHNICIAN</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Work Email</label>
            <input
              type="email"
              className="input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Password</label>
            <input
              type="password"
              className="input"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '1rem', fontSize: '0.82rem', color: '#94a3b8' }}>
          <button
            type="button"
            onClick={() => setIsRegister(!isRegister)}
            style={{ background: 'none', border: 'none', color: '#38bdf8', cursor: 'pointer' }}
          >
            {isRegister ? 'Already have an account? Sign In' : 'Need an operator badge? Register'}
          </button>
          <p style={{ marginTop: '0.6rem', fontSize: '0.76rem' }}>
            Seeded Accounts: <code>tech@indusxr.io / Tech@123</code> | <code>admin@indusxr.io / Admin@123</code>
          </p>
        </div>
      </div>
    </main>
  );
}
