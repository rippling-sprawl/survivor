import type { ReactNode } from 'react';
import Link from 'next/link';
import type { EpisodePicks } from '@/lib/db';
import type { Episode } from '@/lib/types';
import { StatusBadge } from '@/components/ui';
import { EpisodePicksDialog } from '@/components/episode-picks-dialog';
import { formatAirDate } from '@/lib/format';

/** Every episode in a season with its status, and — once scored — a way to see who picked what. */
export function SeasonEpisodes({
  episodes,
  episodePicks,
}: {
  episodes: Episode[];
  episodePicks: EpisodePicks[];
}) {
  return (
    <section className="stack">
      <h2>Episodes</h2>
      <EpisodesTable episodes={episodes} episodePicks={episodePicks} />
    </section>
  );
}

/**
 * The episodes grid on its own, shared by the leaderboard and the admin forms screen. The Picks
 * column only appears when picks are passed; admin screens add a link per episode and an actions
 * column instead.
 */
export function EpisodesTable({
  episodes,
  episodePicks,
  href,
  actions,
}: {
  episodes: Episode[];
  episodePicks?: EpisodePicks[];
  href?: (episode: Episode) => string;
  actions?: (episode: Episode) => ReactNode;
}) {
  const picksByEpisode = new Map(episodePicks?.map((p) => [p.episode.id, p]));
  const hasTitles = episodes.some((episode) => episode.title);

  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th className="col-rank">Ep</th>
            {hasTitles && <th className="text">Title</th>}
            <th className="text">Aired</th>
            <th className="text">Status</th>
            {episodePicks && <th>Picks</th>}
            {actions && <th />}
          </tr>
        </thead>
        <tbody>
          {episodes.map((episode) => {
            const picks = picksByEpisode.get(episode.id);
            return (
              <tr key={episode.id}>
                <td className="col-rank">
                  {href ? (
                    <Link href={href(episode)}>{episode.episodeNumber}</Link>
                  ) : (
                    episode.episodeNumber
                  )}
                </td>
                {hasTitles && (
                  <td className="text">{episode.title ?? <span className="zero">—</span>}</td>
                )}
                <td className="text muted">{formatAirDate(episode.airDate) ?? '—'}</td>
                <td className="text">
                  <StatusBadge status={episode.status} />
                </td>
                {episodePicks && (
                  <td>
                    {picks && picks.users.length > 0 ? (
                      <EpisodePicksDialog picks={picks} />
                    ) : (
                      <span className="zero">—</span>
                    )}
                  </td>
                )}
                {actions && <td>{actions(episode)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
