import { useState } from 'react';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import type { AuthTab } from './types/auth';

function App() {
  const [currentPage, setCurrentPage] = useState<'home' | 'auth'>('home');
  const [authTab, setAuthTab] = useState<AuthTab>('login');

  const handleNavigateAuth = (tab: AuthTab) => {
    setAuthTab(tab);
    setCurrentPage('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateHome = () => {
    setCurrentPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (currentPage === 'auth') {
    return (
      <LoginPage
        initialTab={authTab}
        onNavigateHome={handleNavigateHome}
      />
    );
  }

  return (
    <HomePage
      onNavigateAuth={handleNavigateAuth}
    />
  );
}

export default App;
