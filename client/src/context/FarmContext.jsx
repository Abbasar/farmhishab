import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const FarmContext = createContext();

export const useFarm = () => useContext(FarmContext);

export function FarmProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [farms, setFarms] = useState([]);
  const [activeFarmId, setActiveFarmId] = useState(
    () => localStorage.getItem('farmhishab_active_farm_id') || ''
  );
  const [loadingFarms, setLoadingFarms] = useState(false);

  const refreshFarms = useCallback(async () => {
    if (!isAuthenticated || user?.role === 'admin') {
      setFarms([]);
      return;
    }
    try {
      setLoadingFarms(true);
      const res = await api.get('/farms');
      if (res.data.success) {
        const list = res.data.data || [];
        setFarms(list);
        const savedId = localStorage.getItem('farmhishab_active_farm_id');
        const exists = list.some((f) => f._id === savedId);
        if (!exists && list.length > 0) {
          setActiveFarmId(list[0]._id);
          localStorage.setItem('farmhishab_active_farm_id', list[0]._id);
        }
      }
    } catch (err) {
      console.error('Error fetching farms:', err);
    } finally {
      setLoadingFarms(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshFarms();
  }, [refreshFarms]);

  const selectFarm = (farmId) => {
    setActiveFarmId(farmId);
    localStorage.setItem('farmhishab_active_farm_id', farmId);
  };

  const activeFarm = farms.find((f) => f._id === activeFarmId) || farms[0] || null;

  return (
    <FarmContext.Provider
      value={{
        farms,
        activeFarm,
        activeFarmId: activeFarm?._id || '',
        selectFarm,
        refreshFarms,
        loadingFarms,
      }}
    >
      {children}
    </FarmContext.Provider>
  );
}
