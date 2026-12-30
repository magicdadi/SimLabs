import {useState} from 'react';
import {number} from './Results';

type Match = {row: any; changes: number; dps: number; lossDps: number; lossPct: number};

export default function ReportSidegrades({job, invoke, onInspect}: any) {
  const [tolerance, setTolerance] = useState(0.5);
  const [match, setMatch] = useState<Match | null>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function findSetup() {
    setPending(true);
    setError('');
    setMatch(undefined);
    try {
      setMatch(await invoke('sidegrade', {id: job.id, tolerance}));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  return <details className="panel report-sidegrade">
    <summary>Find a setup with fewer gear changes</summary>
    <p className="small muted">Compare {job.screening ? 'the equipped setup and final measured setups' : 'all measured setups'}, counting gem and enchant changes in their equipment slots. The limit is measured from the highest average DPS.</p>
    <div className="button-group">
      <label>Maximum DPS loss <select value={tolerance} disabled={pending} onChange={event => {
        setTolerance(Number(event.target.value));
        setMatch(undefined);
        setError('');
      }}>
        {[0, 0.1, 0.25, 0.5, 1, 2, 5].map(value => <option key={value} value={value}>{value}%</option>)}
      </select></label>
      <button className="button secondary" disabled={pending} onClick={findSetup}>Find setup</button>
    </div>
    <div role="status">
      {pending && <p>Checking measured setups…</p>}
      {match === null && <p>No setup with recorded gear changes is available within this limit.</p>}
      {match && <p><strong>{match.changes} gear {match.changes === 1 ? 'slot' : 'slots'} changed</strong> · {number(match.dps, 2)} DPS · {number(match.lossDps, 2)} DPS ({number(match.lossPct, 3)}%) below the highest measured average</p>}
    </div>
    {error && <p role="alert" className="notice error">{error}</p>}
    {match && <button className="button secondary" onClick={() => onInspect(match.row)}>{match.row ? 'View this setup' : 'View equipped setup'}</button>}
  </details>;
}
