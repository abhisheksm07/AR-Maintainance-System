import React, { createContext, useContext, useState } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);
const SKIP_AUTH = import.meta.env?.VITE_SKIP_AUTH === 'true';
const DEV_USER = {
  id: 'dev-admin',
  name: 'Plant Administrator (Dev)',
  email: 'admin@indusxr.io',
  role: 'ADMIN',
  badgeId: 'ADM-001'
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (SKIP_AUTH) return DEV_USER;
    try {
      const saved = localStorage.getItem('indusxr_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('indusxr_token', data.token);
    localStorage.setItem('indusxr_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { role: _ignoredRole, ...registrationPayload } = payload || {};
    const { data } = await api.post('/auth/register', registrationPayload);
    localStorage.setItem('indusxr_token', data.token);
    localStorage.setItem('indusxr_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('indusxr_token');
    localStorage.removeItem('indusxr_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
