import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import api from '../services/api';
import { STORAGE_KEYS } from '../services/mockData';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (stored) {
      try {
        setUser(JSON.parse(stored));
      } catch {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      }
    }
    setLoading(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await api.get('/users/me');
      setUser(res.data);
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(res.data));
      return res.data;
    } catch {
      return null;
    }
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.user);
    localStorage.setItem(STORAGE_KEYS.TOKEN, res.data.token);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(res.data.user));
    return res.data;
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    setUser(res.data.user);
    localStorage.setItem(STORAGE_KEYS.TOKEN, res.data.token);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(res.data.user));
    return res.data;
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(updatedUser));
  };

  const toggleFavoriteSlot = async (slotId) => {
    const res = await api.post(`/users/me/favorites/${slotId}`);
    updateUserState(res.data);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        loading,
        refreshProfile,
        updateUserState,
        toggleFavoriteSlot,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
