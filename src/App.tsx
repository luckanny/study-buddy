import { Routes, Route } from 'react-router-dom';

export const ROUTES = {
  kid: '/kid',
  parent: '/parent',
} as const;

function KidHome() {
  return <div>开始</div>;
}

function ParentLogin() {
  return (
    <div>
      <input type="password" placeholder="PIN" />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path={ROUTES.kid} element={<KidHome />} />
      <Route path={ROUTES.parent} element={<ParentLogin />} />
    </Routes>
  );
}
