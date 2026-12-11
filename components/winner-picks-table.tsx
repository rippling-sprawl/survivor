'use client';

import { useId, useState, type CSSProperties } from 'react';
import type { WinnerPickGrid, WinnerPickRow } from '@/lib/winner-picks';
import { PlayerName } from '@/components/ui';
import { Dropdown } from '@/components/dropdown';

type SortKey = { column: string | null; descending: boolean };

/** Where each participant stands now, before any season-winner points land. */
export interface Standing {
  userId: string;
  displayName: string;
  total: number;
}

// A sort key no castaway can be named.
const PROJECTED = '\u0000projected';

/**
 * Season-winner picks as a grid: one row per participant, one column per castaway they've backed,
 * each cell the points those picks would pay if that castaway wins. Any header sorts the rows by it —
 * names start A→Z, castaways start with the biggest backers on top. The Total row stays put.
 *
 * Given the current standings, it can also play out the finale: pick a castaway still in the game
 * and every row is ranked by its current total plus what that castaway's picks would pay, with
 * that castaway's column pulled up beside the projection.
 */
export function WinnerPicksTable({
  grid,
  standings,
}: {
  grid: WinnerPickGrid;
  /** Omitted once the winner is known, since the totals already include the payout. */
  standings?: Standing[];
}) {
  // `column: null` is the name column.
  const [sort, setSort] = useState<SortKey>({
    column: null,
    descending: false,
  });
  const [winner, setWinner] = useState<string | null>(null);
  const labelId = useId();

  if (grid.rows.length === 0) {
    return (
      <p className="muted" style={{ margin: 0 }}>
        No season-winner picks have been scored yet.
      </p>
    );
  }

  function sortBy(column: string | null) {
    setSort((current) =>
      current.column === column
        ? { column, descending: !current.descending }
        : { column, descending: column !== null },
    );
  }

  function simulate(castaway: string | null) {
    setWinner(castaway);
    setSort(
      castaway
        ? { column: PROJECTED, descending: true }
        : (current) =>
            current.column === PROJECTED ? { column: null, descending: false } : current,
    );
  }

  const simulating = winner !== null && standings !== undefined;
  const totalById = new Map(standings?.map((s) => [s.userId, s.total]));
  const projected = (row: WinnerPickRow) =>
    (totalById.get(row.userId) ?? 0) + (winner ? (row.points[winner] ?? 0) : 0);

  // A simulation ranks the whole pool, including anyone who never made a season-winner pick.
  const pickRows = new Map(grid.rows.map((row) => [row.userId, row]));
  const source: WinnerPickRow[] = simulating
    ? standings.map((s) => pickRows.get(s.userId) ?? { ...s, points: {} })
    : grid.rows;

  const valueOf = (row: WinnerPickRow, column: string) =>
    column === PROJECTED ? projected(row) : (row.points[column] ?? 0);
  const rows = [...source].sort((a, b) => {
    const byName = a.displayName.localeCompare(b.displayName);
    if (sort.column === null) return sort.descending ? -byName : byName;
    const diff = valueOf(a, sort.column) - valueOf(b, sort.column);
    return (sort.descending ? -diff : diff) || byName;
  });

  // Competition ranking on the projected total: ties share a place and the next one skips ahead.
  const projectedTotals = source.map(projected).sort((a, b) => b - a);
  const rankOf = (row: WinnerPickRow) => projectedTotals.indexOf(projected(row)) + 1;

  // One scale for the whole grid, so a dark cell means the same thing in every column.
  const max = Math.max(...grid.rows.flatMap((row) => Object.values(row.points)));

  // The simulated winner's column leads, right after the projection it feeds.
  const columns = simulating
    ? [...grid.columns].sort(
        (a, b) => Number(b.shortName === winner) - Number(a.shortName === winner),
      )
    : grid.columns;

  // The first eliminated column carries the thick border that splits the board from the dead picks.
  const firstEliminated = columns.findIndex((c) => c.eliminated);
  const edgeClass = (i: number) =>
    i === firstEliminated && i > 0 ? 'eliminated-divider ' : i === 0 ? 'divider ' : '';
  const simulatedClass = (shortName: string) => (shortName === winner ? 'simulated ' : '');
  const contenders = grid.columns.filter((c) => !c.eliminated);

  const ariaSort = (column: string | null) =>
    sort.column === column ? (sort.descending ? 'descending' : 'ascending') : 'none';
  const arrow = (column: string | null) =>
    sort.column === column ? (sort.descending ? ' ▼' : ' ▲') : '';

  return (
    <div className="stack" style={{ gap: '0.75rem' }}>
      {standings && contenders.length > 0 && (
        <div className="simulate">
          <span id={labelId} className="simulate__label">
            Select a winner to simulate the leaderboard:
          </span>
          <Dropdown
            value={winner ?? ''}
            placeholder="Choose a castaway"
            labelledBy={labelId}
            onChange={(value) => simulate(value || null)}
            options={[
              ...(winner ? [{ value: '', label: 'None' }] : []),
              ...contenders.map((c) => ({ value: c.shortName, label: c.shortName })),
            ]}
          />
        </div>
      )}
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              {simulating && <th className="col-rank">#</th>}
              <th className="col-name" aria-sort={ariaSort(null)}>
                <button type="button" className="sort-button" onClick={() => sortBy(null)}>
                  Name{arrow(null)}
                </button>
              </th>
              {simulating && (
                <th className="divider" aria-sort={ariaSort(PROJECTED)} title="Projected total">
                  <button type="button" className="sort-button" onClick={() => sortBy(PROJECTED)}>
                    Proj.{arrow(PROJECTED)}
                  </button>
                </th>
              )}
              {columns.map((column, i) => (
                <th
                  key={column.shortName}
                  className={`${edgeClass(i)}${simulatedClass(column.shortName)}${column.eliminated ? 'eliminated' : ''}`}
                  aria-sort={ariaSort(column.shortName)}
                  title={column.eliminated ? `${column.shortName} is out of the game` : undefined}
                >
                  <button
                    type="button"
                    className="sort-button"
                    onClick={() => sortBy(column.shortName)}
                  >
                    {column.shortName}
                    {arrow(column.shortName)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.userId}
                className={simulating && rankOf(row) === 1 ? 'rank-1' : undefined}
              >
                {simulating && <td className="col-rank">{rankOf(row)}</td>}
                <td className="col-name">
                  <PlayerName name={row.displayName} />
                </td>
                {simulating && <td className="col-total divider">{projected(row)}</td>}
                {columns.map((column, i) => {
                  const points = row.points[column.shortName] ?? 0;
                  const heat = max > 0 ? points / max : 0;
                  return (
                    <td
                      key={column.shortName}
                      className={`heat ${edgeClass(i)}${simulatedClass(column.shortName)}${points === 0 ? 'zero' : ''}${heat > 0.5 ? 'heat--dark' : ''}`}
                      style={{ '--heat': heat } as CSSProperties}
                    >
                      {points}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              {simulating && <td className="col-rank" />}
              <td className="col-name">Total</td>
              {simulating && <td className="divider" />}
              {columns.map((column, i) => (
                <td
                  key={column.shortName}
                  className={`${edgeClass(i)}${simulatedClass(column.shortName)}`}
                >
                  {column.total}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
