import { Routes, Route } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { db } from './data/db';
import { PinGate } from './parent/PinGate';
import { ParentHome } from './parent/ParentHome';
import PlanPage from './kid/PlanPage';
import RecitePage from './kid/RecitePage';
import DictationPage from './kid/DictationPage';
import { listTasksByDate, listPieces, listWordLists } from './data/repos';
import type { Task, Piece, WordList } from './data/types';

export const ROUTES = {
  kid: '/kid',
  kidRecite: '/kid/recite/:taskId',
  kidDictate: '/kid/dictate/:taskId',
  parent: '/parent',
} as const;

function KidHome() {
  const today = new Date().toLocaleDateString('sv');
  return <PlanPage db={db} today={today} />;
}

function RecitePageWrapper() {
  const taskId = window.location.pathname.split('/').pop() || '';
  const [task, setTask] = useState<Task | null>(null);
  const [piece, setPiece] = useState<Piece | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const today = new Date().toLocaleDateString('sv');
      const tasks = await listTasksByDate(db, today);
      const foundTask = tasks.find(t => t.id === taskId);
      if (foundTask && foundTask.refId) {
        setTask(foundTask);
        const pieces = await listPieces(db);
        const foundPiece = pieces.find(p => p.id === foundTask.refId);
        if (foundPiece) {
          setPiece(foundPiece);
        }
      }
      setLoading(false);
    })();
  }, [taskId]);

  if (loading) {
    return <div>加载中...</div>;
  }

  if (!task || !piece) {
    return <div>未找到任务</div>;
  }

  return <RecitePage db={db} task={task} piece={piece} onComplete={() => window.history.back()} />;
}

function DictationPageWrapper() {
  const taskId = window.location.pathname.split('/').pop() || '';
  const [task, setTask] = useState<Task | null>(null);
  const [wordList, setWordList] = useState<WordList | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const today = new Date().toLocaleDateString('sv');
      const tasks = await listTasksByDate(db, today);
      const foundTask = tasks.find(t => t.id === taskId);
      if (foundTask && foundTask.refId) {
        setTask(foundTask);
        const wordLists = await listWordLists(db);
        const foundList = wordLists.find(w => w.id === foundTask.refId);
        if (foundList) {
          setWordList(foundList);
        }
      }
      setLoading(false);
    })();
  }, [taskId]);

  if (loading) {
    return <div>加载中...</div>;
  }

  if (!task || !wordList) {
    return <div>未找到任务</div>;
  }

  return <DictationPage db={db} task={task} wordList={wordList} onComplete={() => window.history.back()} />;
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
      <Route path={ROUTES.kidRecite} element={<RecitePageWrapper />} />
      <Route path={ROUTES.kidDictate} element={<DictationPageWrapper />} />
      <Route path={ROUTES.parent} element={<ParentRoute />} />
    </Routes>
  );
}
