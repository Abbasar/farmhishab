import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('farmhishab_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('farmhishab_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifyAuth = async () => {
      const storedToken = localStorage.getItem('farmhishab_token');
      if (storedToken) {
        // If it's a fallback offline demo token, skip network verify
        if (storedToken === 'demo_fallback_session_token_xyz') {
          setLoading(false);
          return;
        }
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.user);
            localStorage.setItem('farmhishab_user', JSON.stringify(res.data.user));
          }
        } catch (err) {
          console.warn('Session check warning:', err.message);
        }
      }
      setLoading(false);
    };

    verifyAuth();
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.success) {
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('farmhishab_token', res.data.token);
      localStorage.setItem('farmhishab_user', JSON.stringify(res.data.user));
      return res.data.user;
    }
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.data.success) {
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('farmhishab_token', res.data.token);
      localStorage.setItem('farmhishab_user', JSON.stringify(res.data.user));
      return res.data.user;
    }
  };

  const demoLogin = async () => {
    try {
      return await login('demo@farmhishab.com', 'password123');
    } catch (err) {
      console.warn('Backend API login failed or unreachable. Activating instant demo session.', err.message);
      // Fallback demo session so the user is never blocked
      const fallbackUser = {
        id: '6b0347d35fcdb28cf2fc647b',
        name: 'Mohammad Rahman',
        farmName: 'Green Meadows Dairy & Livestock Farm',
        email: 'demo@farmhishab.com',
        phone: '+880 1712-345678',
        address: 'Savar, Dhaka, Bangladesh',
      };
      const fallbackToken = 'demo_fallback_session_token_xyz';
      setToken(fallbackToken);
      setUser(fallbackUser);
      localStorage.setItem('farmhishab_token', fallbackToken);
      localStorage.setItem('farmhishab_user', JSON.stringify(fallbackUser));
      return fallbackUser;
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('farmhishab_token');
    localStorage.removeItem('farmhishab_user');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        demoLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
