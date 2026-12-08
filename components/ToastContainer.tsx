'use client';

import { useEffect, useState, useCallback } from 'react';

export type ToastType = 'success' | 'error' | 'info';

interface ToastMessage {
  id: number;
  msg: string;
  type: ToastType;
}

type Listener = (toast: Omit<ToastMessage, 'id'>) => void;
const listeners: Listener[] = [];
let nextId = 0;

export function toast(msg: string, type: ToastType = 'success') {
  listeners.forEach((fn) => fn({ msg, type }));
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const add = useCallback((t: Omit<ToastMessage, 'id'>) => {
    const id = ++nextId;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 3500);
  }, []);

  useEffect(() => {
    listeners.push(add);
    return () => {
      const idx = listeners.indexOf(add);
      if (idx > -1) listeners.splice(idx, 1);
    };
  }, [add]);

  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}
