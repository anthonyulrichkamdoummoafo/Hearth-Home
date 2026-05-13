import React, { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import PropertyView from './components/PropertyView';
import TenantView from './components/TenantView';
import PaymentView from './components/PaymentView';
import CalendarView from './components/CalendarView';

type View = 'dashboard' | 'properties' | 'tenants' | 'payments' | 'calendar';

export default function App() {
  const [currentView, setCurrentView] = useState<View>('dashboard');

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard />;
      case 'calendar':
        return <CalendarView />;
      case 'properties':
        return <PropertyView />;
      case 'tenants':
        return <TenantView />;
      case 'payments':
        return <PaymentView />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Layout currentView={currentView} setView={setCurrentView}>
      {renderView()}
    </Layout>
  );
}

