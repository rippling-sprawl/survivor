'use client';

import { useId, useState } from 'react';
import type { Leaderboard } from '@/lib/db';
import type { WinnerPickGrid } from '@/lib/winner-picks';
import { PlayerName } from '@/components/ui';
import { Dropdown } from '@/components/dropdown';

/**
 * The standings grid: a total and a column per scored episode. How each episode's points were
 * earned lives in that episode's picks, under Episodes.
 *
 * It is wide by nature. Rather than hiding columns on small screens, the two identity columns are
 * pinned and the rest scrolls sideways, so a phone can still reach every number.
 *
 * Given the season-winner picks, it can also play out the finale: pick a castaway still in the
 * game and the grid narrows to each participant's current total plus what that castaway's picks
 * would pay, re-ranked.
 */
export function LeaderboardTable({
  leaderboard,
  winnerPicks,
}: {
  leaderboard: Leaderboard;
  /** Omitted once the winner is known, since the totals already include the payout. */
  winnerPicks?: WinnerPickGrid;
}) {
  const [winner, setWinner] = useState<string | null>(null);
  const labelId = useId();
  const { entries } = leaderboard;
  // Newest episode first, right after the total, so the latest week's swing is easy to spot.
  const episodes = [...leaderboard.episodes].sort((a, b) => b.episodeNumber - a.episodeNumber);

  if (entries.length === 0) {
    return (
      <p className="muted" style={{ margin: 0 }}>
        No picks have been submitted yet.
      </p>
    );
  }

  const contenders = winnerPicks?.columns.filter((c) => !c.eliminated) ?? [];
  const simulating = winner !== null && winnerPicks !== undefined;

  const payoutById = new Map(
    winnerPicks?.rows.map((row) => [row.userId, winner ? (row.points[winner] ?? 0) : 0]),
  );
  const projected = (userId: string, total: number) => total + (payoutById.get(userId) ?? 0);

  // The simulation re-ranks everyone on the projected total; ties share a place, as the real
  // standings do, and fall back to name order.
  const simulated = entries
    .map((entry) => ({ ...entry, total: projected(entry.userId, entry.total) }))
    .sort((a, b) => b.total - a.total || a.displayName.localeCompare(b.displayName));
  const simulatedRows = simulated.map((entry) => ({
    ...entry,
    rank: simulated.findIndex((e) => e.total === entry.total) + 1,
  }));

  return (
    <div className="stack" style={{ gap: '0.75rem' }}>
      {contenders.length > 0 && (
        <div className="simulate">
          <span id={labelId} className="simulate__label">
            Select a winner to simulate the leaderboard:
          </span>
          <Dropdown
            value={winner ?? ''}
            placeholder="Choose a castaway"
            labelledBy={labelId}
            onChange={(value) => setWinner(value || null)}
            options={[
              ...(winner ? [{ value: '', label: 'None' }] : []),
              ...contenders.map((c) => ({ value: c.shortName, label: c.shortName })),
            ]}
          />
        </div>
      )}
      <div className="table-scroll">
        {simulating ? (
          <table className="table">
            <thead>
              <tr>
                <th className="col-rank">#</th>
                <th className="col-name">Name</th>
                <th className="col-total divider">Total (w/ {winner})</th>
              </tr>
            </thead>
            <tbody>
              {simulatedRows.map((entry) => (
                <tr key={entry.userId} className={entry.rank === 1 ? 'rank-1' : undefined}>
                  <td className="col-rank">{entry.rank}</td>
                  <td className="col-name">
                    <PlayerName name={entry.displayName} />
                  </td>
                  <td className="col-total divider">{entry.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th className="col-rank">#</th>
                <th className="col-name">Name</th>
                <th className="col-total divider">Total</th>
                {episodes.map((episode, i) => (
                  <th key={episode.id} className={i === 0 ? 'divider' : undefined}>
                    Ep {episode.episodeNumber}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.userId} className={entry.rank === 1 ? 'rank-1' : undefined}>
                  <td className="col-rank">{entry.rank}</td>
                  <td className="col-name">
                    <PlayerName name={entry.displayName} />
                  </td>
                  <td className="col-total divider">{entry.total}</td>
                  {episodes.map((episode, i) => {
                    const points = entry.byEpisode[episode.episodeNumber] ?? 0;
                    return (
                      <td
                        key={episode.id}
                        className={`${i === 0 ? 'divider ' : ''}${points === 0 ? 'zero' : ''}`}
                      >
                        {points}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
