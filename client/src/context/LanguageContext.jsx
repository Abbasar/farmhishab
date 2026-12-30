import React, { createContext, useContext, useState } from 'react';

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

const DICT = {
  en: {
    farmDashboard: 'Farm Dashboard',
    livestockRegistry: 'Livestock & Poultry',
    feedInventory: 'Feed & Inventory',
    rationFormulation: 'Ration Formulation',
    cashboxWallets: 'Cashbox & Wallets',
    expenseLedger: 'Expense & Ledger',
    farmsPackages: 'My Farms & Packages',
    settingsStaff: 'Settings & Staff',
    activeFarmPanel: 'Active Farm Panel',
    operations: 'Operations',
    feedNutrition: 'Feed & Nutrition',
    financePackages: 'Finance & Packages',
    accountTeam: 'Account & Team',
    logout: 'Logout',
    printPdf: 'Print / PDF',
  },
  bn: {
    farmDashboard: 'ফার্ম ড্যাশবোর্ড',
    livestockRegistry: 'পশু ও পোল্ট্রি তালিকা',
    feedInventory: 'ফিড ও ইনভেন্টরি',
    rationFormulation: 'রেশন ফর্মুলেশন',
    cashboxWallets: 'ক্যাশবক্স ও ওয়ালেট',
    expenseLedger: 'আয়-ব্যয় লেজার',
    farmsPackages: 'আমার খামার ও প্যাকেজ',
    settingsStaff: 'সেটিংস ও স্টাফ',
    activeFarmPanel: 'সক্রিয় খামার প্যানেল',
    operations: 'পরিচালনা',
    feedNutrition: 'খাবার ও পুষ্টি',
    financePackages: 'হিসাব ও প্যাকেজ',
    accountTeam: 'অ্যাকাউন্ট ও টিম',
    logout: 'লগআউট',
    printPdf: 'প্রিন্ট / PDF',
  },
};

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('farmhishab_lang') || 'en');

  const toggleLang = () => {
    const next = lang === 'en' ? 'bn' : 'en';
    setLang(next);
    localStorage.setItem('farmhishab_lang', next);
  };

  const t = (key, fallback) => DICT[lang]?.[key] || fallback || key;

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
