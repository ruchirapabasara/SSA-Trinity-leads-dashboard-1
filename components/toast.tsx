"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface Toast {
  id: number;
  title: string;
  body?: string;
}

interface ToastContextValue {
  show: (title: string, body?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) return { show: () => {} };
  return ctx;
}

let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((title: string, body?: string) => {
    const id = ++counter;
    setToasts((t) => [...t, { id, title, body }]);
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 6000);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto animate-[slidein_0.2s_ease-out] rounded-xl border border-gray-200 bg-white p-3 shadow-lg"
          >
            <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <span className="text-brand">🔔</span>
              {t.title}
            </p>
            {t.body && <p className="mt-0.5 text-sm text-gray-600">{t.body}</p>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
