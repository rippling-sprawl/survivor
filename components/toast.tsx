'use client';

import { useSyncExternalStore } from 'react';

/**
 * Status messages from button clicks. A module-level store rather than a context so any client
 * component can call `toast()` without threading a provider hook through it; the one <Toaster />
 * in the root layout renders them pinned to the top of the viewport, over whatever is behind.
 */

export type ToastTone = 'info' | 'error' | 'ok';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: React.ReactNode;
}

const DURATION_MS = { info: 4000, ok: 4000, error: 7000 } satisfies Record<ToastTone, number>;
const EMPTY: ToastItem[] = [];

let toasts: ToastItem[] = EMPTY;
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: ToastItem[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function dismissToast(id: number) {
  emit(toasts.filter((t) => t.id !== id));
}

export function toast(message: React.ReactNode, tone: ToastTone = 'info') {
  const id = nextId++;
  // Keep the stack short: a burst of clicks should not bury the page.
  emit([...toasts.slice(-2), { id, tone, message }]);
  window.setTimeout(() => dismissToast(id), DURATION_MS[tone]);
  return id;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => EMPTY,
  );

  return (
    <div className="toaster" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className={`toast notice${item.tone === 'error' ? ' notice--error' : item.tone === 'ok' ? ' notice--ok' : ''}`}
          role={item.tone === 'error' ? 'alert' : 'status'}
        >
          <span className="toast__message">{item.message}</span>
          <button
            type="button"
            className="toast__close"
            aria-label="Dismiss"
            onClick={() => dismissToast(item.id)}
          >
            &times;
          </button>
        </div>
      ))}
    </div>
  );
}
