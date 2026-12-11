'use client';

import { useRef } from 'react';
import type { EpisodePicks } from '@/lib/db';
import { PlayerName } from '@/components/ui';

/**
 * A button that opens one scored episode's picks in a modal: who picked what, with each pick
 * marked as paid out or not. The grid is as wide as the episode has questions, so it gets the
 * whole viewport rather than squeezing into a row of the episodes table.
 */
export function EpisodePicksDialog({ picks }: { picks: EpisodePicks }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { episode } = picks;

  return (
    <>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => dialog.current?.showModal()}
      >
        View
      </button>
      <dialog
        ref={dialog}
        className="picks-dialog"
        aria-labelledby={`picks-${episode.id}`}
        // A click that lands on the dialog itself, not its contents, is a click on the backdrop.
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
      >
        <div className="picks-dialog__head">
          <h3 id={`picks-${episode.id}`}>
            Episode {episode.episodeNumber}
            {episode.title ? ` — ${episode.title}` : ''}
          </h3>
          <form method="dialog">
            <button type="submit" className="btn btn--ghost btn--sm btn--icon" aria-label="Close">
              ✕
            </button>
          </form>
        </div>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th className="col-name">Name</th>
                <th className="col-total divider">Pts</th>
                {picks.questions.map((question, i) => (
                  <th key={question.id} className={i === 0 ? 'divider' : undefined}>
                    {question.heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {picks.users.map((user) => (
                <tr key={user.userId}>
                  <td className="col-name">
                    <PlayerName name={user.displayName} />
                  </td>
                  <td className={`col-total divider${user.total === 0 ? ' zero' : ''}`}>
                    {user.total}
                  </td>
                  {user.picks.map((pick, i) => (
                    <td
                      key={pick.questionId}
                      className={`pick${i === 0 ? ' divider' : ''}${
                        pick.isCorrect
                          ? ' pick--correct'
                          : pick.pending
                            ? ' pick--pending'
                            : ' zero'
                      }`}
                    >
                      {pick.label ?? '—'}
                      {pick.isCorrect && <span className="points"> +{pick.pointsAwarded}</span>}
                      {pick.pending && <span className="small"> (pending)</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </>
  );
}
