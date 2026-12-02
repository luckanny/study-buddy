import { Routes, Route } from 'react-router-dom';
import { useState } from 'react';
import { db } from './data/db';
import { PinGate } from './parent/PinGate';
import { ParentHome } from './parent/ParentHome';

export const ROUTES = {
  kid: '/kid',
  parent: '/parent',
} as const;

function KidHome() {
  return <div>开始</div>;
}

function ParentRoute() {
  const [authenticated, setAuthenticated] = useState(false);

  if (!authenticated) {
    return <PinGate db={db} onAuth={() => setAuthenticated(true)} />;
  }

  return <ParentHome db={db} />;
}

export default function App() {
  return (
    <Routes>
      <Route path={ROUTES.kid} element={<KidHome />} />
      <Route path={ROUTES.parent} element={<ParentRoute />} />
    </Routes>
  );
}
