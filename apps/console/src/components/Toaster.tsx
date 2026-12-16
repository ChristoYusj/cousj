// Toaster (design 06 §8.2): our own toasts on @radix-ui/react-toast (sonner is banned: it injects a
// stylesheet at runtime, 06 §3.1). role="status", gone after 6 s; never for an error that needs action,
// which ErrorMessage shows in place.
import * as ToastPrimitive from '@radix-ui/react-toast';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export const TOAST_MS = 6_000;

type Toast = (message: string) => void;
const ToastContext = createContext<Toast | null>(null);

/** Shows a short status message; only inside the Toaster. */
export function useToast(): Toast {
  const toast = useContext(ToastContext);
  if (toast === null) throw new Error('useToast needs the Toaster around it');
  return toast;
}

interface Item {
  id: number;
  message: string;
}

let nextId = 0;

export function Toaster({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<Item[]>([]);
  const toast = useCallback<Toast>((message) => {
    nextId += 1;
    const id = nextId;
    setItems((current) => [...current, { id, message }]);
  }, []);
  return (
    <ToastContext.Provider value={toast}>
      <ToastPrimitive.Provider duration={TOAST_MS} label={t('console.toast.region')}>
        {children}
        {items.map((item) => (
          <ToastPrimitive.Root
            key={item.id}
            type="background"
            className="rounded-md border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg"
            onOpenChange={(open) => {
              if (!open) setItems((current) => current.filter((other) => other.id !== item.id));
            }}
          >
            <ToastPrimitive.Description>{item.message}</ToastPrimitive.Description>
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="fixed bottom-4 end-4 z-50 grid w-[min(24rem,calc(100vw-2rem))] gap-2" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}
