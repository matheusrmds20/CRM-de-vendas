import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export const AppLayout: React.FC = () => (
  <div className="flex h-screen w-screen overflow-hidden bg-page">
    <Sidebar />
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <Header />
      <main className="scroll-thin flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  </div>
);

