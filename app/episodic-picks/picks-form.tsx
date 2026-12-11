'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { Episode, Question, QuestionOption } from '@/lib/types';
import type { CastawayStatus } from '@/lib/fandom';
import { formatDeadline } from '@/lib/format';
import { TribeBadge, type TribeBadgeTribes } from '@/components/tribe-badge';
import { toast } from '@/components/toast';

type FormQuestion = Question & { options: QuestionOption[] };
type CastTribe = { key: string; label: string | null; color: string | null; badge: TribeBadgeTribes };

/** Options grouped by tribe, tribes in the order they first appear, like the home page's cast. */
function groupByTribe(options: QuestionOption[], castTribes: Record<string, CastTribe>) {
  const groups = new Map<string, { label: string | null; color: string | null; options: QuestionOption[] }>();
  for (const option of options) {
    const tribe = castTribes[option.value];
    const key = tribe?.key ?? '';
    let group = groups.get(key);
    if (!group) {
      groups.set(key, (group = { label: tribe?.label ?? null, color: tribe?.color ?? null, options: [] }));
    }
    group.options.push(option);
  }
  return [...groups.entries()].map(([key, group]) => ({ key, ...group }));
}

/**
 * The participant flow, in two steps: say who you are, then pick. No password by design — this is
 * a pool between people who know each other, and a login screen is the thing most likely to stop
 * someone bothering.
 *
 * Names are remembered locally so nobody retypes theirs every week, and an existing submission is
 * loaded back in so reopening the form shows what you already chose rather than a blank slate.
 */
export function PicksForm({
  episode,
  questions,
  acceptingPicks,
  lateEntryAllowed,
  castImages,
  castTribes,
  castawayStatus,
}: {
  episode: Episode;
  questions: FormQuestion[];
  acceptingPicks: boolean;
  /** Past the deadline but not yet scored, so a late-entry code from the admin still works. */
  lateEntryAllowed: boolean;
  /** Castaway short name → photo path. Questions whose options are castaways render as photo tiles. */
  castImages: Record<string, string>;
  /** Castaway short name → tribe, so photo questions group their options the way the home page does. */
  castTribes: Record<string, CastTribe>;
  /** Who is holding an idol or advantage, and who has played their Shot in the Dark, from Fandom. Null when it could not be read. */
  castawayStatus: CastawayStatus | null;
}) {
  const [name, setName] = useState('');
  const [identified, setIdentified] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'loading' | 'saving'>('idle');
  // Set by a submit with gaps, so the unanswered questions stay outlined until they are filled in.
  const [showMissing, setShowMissing] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [lateCode, setLateCode] = useState('');
  const [lateUnlocked, setLateUnlocked] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  const open = acceptingPicks || lateUnlocked;
  // Short name → what they hold, so each castaway option can show it under their name.
  const heldBy = new Map(castawayStatus?.advantages.map((h) => [h.name, h.advantages.join(', ')]) ?? []);

  useEffect(() => {
    const remembered = window.localStorage.getItem('survivor.name');
    if (remembered) setName(remembered);
  }, []);

  async function identify(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast('Enter your name to continue.', 'error');
      document.getElementById('name')?.focus();
      return;
    }

    setStatus('loading');
    try {
      const response = await fetch(
        `/api/submissions?episodeId=${encodeURIComponent(episode.id)}&name=${encodeURIComponent(trimmed)}`,
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not look you up.');

      if (data.submission?.answers) {
        setAnswers(data.submission.answers);
        setSavedAt(data.submission.submittedAt ?? null);
      }
      window.localStorage.setItem('survivor.name', trimmed);
      setIdentified(true);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'Could not look you up.', 'error');
    } finally {
      setStatus('idle');
    }
  }

  async function unlockLate() {
    if (!lateCode.trim()) return;
    setCheckingCode(true);
    try {
      const response = await fetch('/api/late-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ episodeId: episode.id, name: name.trim(), code: lateCode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not check that code.');
      setLateUnlocked(true);
      toast('Late entry unlocked. Make your picks below.', 'ok');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'Could not check that code.', 'error');
    } finally {
      setCheckingCode(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    const missing = questions.filter((q) => !answers[q.id]);
    if (missing.length > 0) {
      setShowMissing(true);
      toast(
        missing.length === 1
          ? 'Answer every question before submitting — one is still blank.'
          : `Answer every question before submitting — ${missing.length} are still blank.`,
        'error',
      );
      const first = document.getElementById(`question-${missing[0].id}`);
      first?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      first?.querySelector<HTMLElement>('input, select')?.focus({ preventScroll: true });
      return;
    }

    setStatus('saving');
    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          episodeId: episode.id,
          name: name.trim(),
          answers,
          lateCode: lateUnlocked ? lateCode : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not save your picks.');

      setSavedAt(data.submission?.submittedAt ?? new Date().toISOString());
      setShowMissing(false);
      toast(
        lateUnlocked
          ? 'Late picks saved.'
          : `Picks locked in. You can change them until ${deadline ?? 'the episode airs'}.`,
        'ok',
      );
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'Could not save your picks.', 'error');
    } finally {
      setStatus('idle');
    }
  }

  const deadline = formatDeadline(episode.locksAt);

  if (!identified) {
    return (
      <form className="card card--raised stack" onSubmit={identify}>
        <h2>Who&rsquo;s playing?</h2>
        <p className="muted small" style={{ margin: 0 }}>
          Just your name — no password. Use the same one each week so your points add up.
        </p>
        <div className="field">
          <label className="field__label" htmlFor="name">
            Your name
          </label>
          <input
            id="name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Shannon"
            autoComplete="name"
            maxLength={60}
          />
        </div>
        <button className="btn btn--primary" type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Checking…' : 'Continue'}
        </button>
      </form>
    );
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="card card--raised row" style={{ justifyContent: 'space-between' }}>
        <span>
          Playing as <strong>{name.trim()}</strong>
          {savedAt && <span className="muted small"> &middot; picks saved</span>}
        </span>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setIdentified(false);
            setAnswers({});
            setSavedAt(null);
            setShowMissing(false);
            setLateCode('');
            setLateUnlocked(false);
          }}
        >
          Not you?
        </button>
      </div>

      {acceptingPicks && castawayStatus && (
        <section className="card stack" style={{ gap: '0.75rem' }} aria-labelledby="advantages-held">
          <h2 id="advantages-held">Advantages held</h2>
          {castawayStatus.advantages.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              Nobody is known to be holding one.
            </p>
          ) : (
            <ul className="list">
              {castawayStatus.advantages.map((holder) => (
                <li key={holder.name} className="list__item">
                  <strong>{holder.name}</strong>
                  <span className="muted">{holder.advantages.join(', ')}</span>
                </li>
              ))}
            </ul>
          )}
          <h3 id="shot-in-the-dark-used">Shot in the Dark used</h3>
          {castawayStatus.shotInTheDarkUsed.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              Everyone still in the game has theirs.
            </p>
          ) : (
            <ul className="list" aria-labelledby="shot-in-the-dark-used">
              {castawayStatus.shotInTheDarkUsed.map((name) => (
                <li key={name} className="list__item">
                  <strong>{name}</strong>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small" style={{ margin: 0 }}>
            As of the last episode, per the Survivor Wiki.
          </p>
        </section>
      )}

      {!acceptingPicks && !lateUnlocked && (
        <div className="notice stack" style={{ gap: '0.75rem' }}>
          <span>Picks are closed for this episode. Below is what you submitted.</span>
          {lateEntryAllowed && (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <span className="small">
                Missed the cutoff but haven&rsquo;t watched yet? Enter the late-entry code you were
                given.
              </span>
              <div className="row">
                <input
                  className="input"
                  style={{ flex: '0 1 10rem', textTransform: 'uppercase', letterSpacing: '0.15em' }}
                  value={lateCode}
                  onChange={(e) => setLateCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void unlockLate();
                    }
                  }}
                  placeholder="CODE"
                  aria-label="Late-entry code"
                  autoComplete="off"
                  maxLength={12}
                />
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={unlockLate}
                  disabled={checkingCode || !lateCode.trim()}
                >
                  {checkingCode ? 'Checking…' : 'Unlock'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {questions.map((question) => (
        <fieldset
          key={question.id}
          id={`question-${question.id}`}
          className={`card stack${showMissing && !answers[question.id] ? ' question--missing' : ''}`}
          style={{ border: '1px solid var(--hairline-soft)', margin: 0, gap: '0.75rem' }}
          disabled={!open}
        >
          <legend style={{ padding: '0 0.4rem' }}>
            <span className="points">{question.points} pts</span>
          </legend>
          <div className="field">
            <span className="field__label">{question.prompt}</span>
            {question.helpText && <span className="field__help">{question.helpText}</span>}
          </div>

          {question.options.some((option) => castImages[option.value]) ? (
            <div className="stack" role="radiogroup" aria-label={question.prompt}>
              {groupByTribe(question.options, castTribes).map((tribe) => (
                <div key={tribe.key} className="stack" style={{ gap: '0.75rem' }}>
                  {tribe.label && (
                    <h3 className="tribe-name" style={{ borderColor: tribe.color ?? undefined }}>
                      {tribe.label}
                    </h3>
                  )}
                  <div className="cast-grid cast-grid--pick">
                    {tribe.options.map((option) => {
                      const image = castImages[option.value];
                      const selected = answers[question.id] === option.value;
                      return (
                        <label
                          key={option.id}
                          className={selected ? 'cast-grid__pick--selected' : undefined}
                        >
                          <input
                            type="radio"
                            name={question.id}
                            value={option.value}
                            checked={selected}
                            onChange={() =>
                              setAnswers((prev) => ({ ...prev, [question.id]: option.value }))
                            }
                          />
                          <span className="cast-grid__photo">
                            {image ? (
                              <Image src={image} alt="" width={768} height={512} sizes="160px" />
                            ) : (
                              <span className="cast-grid__placeholder" aria-hidden="true" />
                            )}
                            {castTribes[option.value] && (
                              <TribeBadge tribes={castTribes[option.value].badge} />
                            )}
                          </span>
                          <span className="cast-grid__name">{option.label}</span>
                          {heldBy.has(option.value) && (
                            <span className="advantages-note">{heldBy.get(option.value)}</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : question.inputType === 'radio' ? (
            <div className="choices">
              {question.options.map((option) => (
                <label
                  key={option.id}
                  className={`choice ${answers[question.id] === option.value ? 'choice--selected' : ''}`}
                >
                  <input
                    type="radio"
                    name={question.id}
                    value={option.value}
                    checked={answers[question.id] === option.value}
                    onChange={() =>
                      setAnswers((prev) => ({ ...prev, [question.id]: option.value }))
                    }
                  />
                  {heldBy.has(option.value) ? (
                    <span className="choice__text">
                      {option.label}
                      <span className="advantages-note">{heldBy.get(option.value)}</span>
                    </span>
                  ) : (
                    option.label
                  )}
                </label>
              ))}
            </div>
          ) : (
            <select
              className="select"
              value={answers[question.id] ?? ''}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))}
            >
              <option value="">Choose…</option>
              {question.options.map((option) => (
                <option key={option.id} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </fieldset>
      ))}

      {open && (
        <button className="btn btn--primary" type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving…' : savedAt ? 'Update my picks' : 'Submit my picks'}
        </button>
      )}
    </form>
  );
}
