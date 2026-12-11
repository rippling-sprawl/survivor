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
  const picksByEpisode = new Map(episodePicks.map((p) => [p.episode.id, p]));
  const hasTitles = episodes.some((episode) => episode.title);

  return (
    <section className="stack">
      <h2>Episodes</h2>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th className="col-rank">Ep</th>
              {hasTitles && <th className="text">Title</th>}
              <th className="text">Aired</th>
              <th className="text">Status</th>
              <th>Picks</th>
            </tr>
          </thead>
          <tbody>
            {episodes.map((episode) => {
              const picks = picksByEpisode.get(episode.id);
              return (
                <tr key={episode.id}>
                  <td className="col-rank">{episode.episodeNumber}</td>
                  {hasTitles && (
                    <td className="text">{episode.title ?? <span className="zero">—</span>}</td>
                  )}
                  <td className="text muted">{formatAirDate(episode.airDate) ?? '—'}</td>
                  <td className="text">
                    <StatusBadge status={episode.status} />
                  </td>
                  <td>
                    {picks && picks.users.length > 0 ? (
                      <EpisodePicksDialog picks={picks} />
                    ) : (
                      <span className="zero">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
