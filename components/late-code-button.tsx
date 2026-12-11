'use client';

import { useState } from 'react';
import { toast } from '@/components/toast';

/**
 * Mints a late-entry code for one player who missed the deadline and shows it in a modal, ready
 * to read out or text to them. See lib/late-codes.ts for what the code does.
 */
export function LateCodeButton({ episodeId, name }: { episodeId: string; name: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function makeCode() {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/episodes/${episodeId}/late-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not make a code.');
      setCode(body.code);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'Could not make a code.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn--ghost btn--sm" onClick={makeCode} disabled={busy}>
        {busy ? 'Making…' : 'Late code'}
      </button>
      {code && (
        <div className="modal" role="presentation" onClick={() => setCode(null)}>
          <div
            className="modal__panel card card--raised stack"
            role="dialog"
            aria-modal="true"
            aria-labelledby="late-code-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="late-code-title">Late code for {name}</h2>
            <p style={{ margin: 0, fontSize: '2rem', fontWeight: 700, letterSpacing: '0.2em' }}>
              {code}
            </p>
            <p className="muted small" style={{ margin: 0 }}>
              Only works for {name} on this episode, until it&rsquo;s scored. They enter it on the
              closed picks form.
            </p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setCode(null)} autoFocus>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
