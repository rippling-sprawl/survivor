import type { Leaderboard } from '@/lib/db';
import { PlayerName } from '@/components/ui';

/**
 * The standings grid: a total and a column per scored episode. How each episode's points were
 * earned lives in that episode's picks, under Episodes.
 *
 * It is wide by nature. Rather than hiding columns on small screens, the two identity columns are
 * pinned and the rest scrolls sideways, so a phone can still reach every number.
 */
export function LeaderboardTable({ leaderboard }: { leaderboard: Leaderboard }) {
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

  return (
    <div className="table-scroll">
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
    </div>
  );
}
