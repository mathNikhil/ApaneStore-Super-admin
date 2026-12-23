import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import API_BASE_URL from '../config/api';

// Platform-level performance: how tenants move through the store builder (and where they get stuck),
// plus visits and signup conversion on the two public marketing pages (home/login, about us).
const RANGES = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['90d', '90 days']];
const PAGE_LABEL = { home: 'Home / Login page', aboutus: 'About Us' };
const PAGE_URL = { home: 'https://aapnaestore.com/', aboutus: 'https://aapnaestore.com/profile/aboutus' };
const nf = new Intl.NumberFormat('en-IN');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const fmtSec = (s) => { s = Math.round(Number(s) || 0); if (s < 60) return `${s}s`; const m = Math.floor(s / 60); return `${m}m ${String(s % 60).padStart(2, '0')}s`; };

const styles = {
  sidebarWrap: { display: 'flex', minHeight: '100vh', background: '#f0f2f5' },
  main: { flex: 1, padding: '30px', marginLeft: 260 },
  card: { background: 'white', padding: '20px 24px', borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.06)', marginBottom: 24 },
  kpi: { flex: '1 1 150px', background: '#f7f9fb', borderRadius: 12, padding: '14px 16px' },
  btn: (on) => ({ padding: '7px 14px', borderRadius: 20, border: on ? '1px solid #25D366' : '1px solid #d9dde2', background: on ? '#25D366' : 'white', color: on ? 'white' : '#444', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginRight: 8 }),
  th: { textAlign: 'left', fontSize: 12, color: '#8e9eab', fontWeight: 600, padding: '8px 8px', borderBottom: '1px solid #eef0f3' },
  td: { fontSize: 14, color: '#333', padding: '10px 8px', borderBottom: '1px solid #f3f4f6' },
};

function Kpi({ label, value, hint }) {
  return (
    <div style={styles.kpi}>
      <div style={{ fontSize: 12, color: '#8e9eab' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: '#191c1e', marginTop: 4 }}>{value}</div>
      {hint && <div style={{ fontSize: 11, color: '#8e9eab', marginTop: 2 }}>{hint}</div>}
    </div>
  );
}

function Bars({ rows, total, empty }) {
  if (!rows || !rows.length) return <p style={{ color: '#8e9eab', fontSize: 13, margin: '8px 0 0' }}>{empty || 'No data yet'}</p>;
  return (
    <div style={{ marginTop: 8 }}>
      {rows.map((r) => (
        <div key={r.name} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#333' }}>
            <span style={{ textTransform: 'capitalize' }}>{r.name || 'Other'}</span>
            <span style={{ color: '#667' }}>{nf.format(r.visits)} · {pct(r.visits, total)}%</span>
          </div>
          <div style={{ height: 6, background: '#eef0f3', borderRadius: 4, marginTop: 4 }}>
            <div style={{ width: `${Math.max(2, pct(r.visits, total))}%`, height: 6, background: '#25D366', borderRadius: 4 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function BuilderFunnel({ range }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true); setErr('');
    const token = localStorage.getItem('adminToken');
    fetch(`${API_BASE_URL}/api/admin/analytics/builder-funnel?range=${range}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(res => { if (res.success) setData(res.data); else { setData(null); setErr(res.error || 'Could not load.'); } })
      .catch(() => { setData(null); setErr('Could not load the store builder report.'); })
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <div style={styles.card}>Loading…</div>;
  if (err) return <div style={{ ...styles.card, color: '#c62828' }}>{err}</div>;
  if (!data) return null;

  const timeByStep = {};
  (data.timePerStep || []).forEach(t => { timeByStep[t.step] = t; });

  return (
    <div style={styles.card} data-testid="builder-funnel-card">
      <h3 style={{ margin: 0, fontSize: 16 }}>Store builder — where tenants get stuck</h3>
      <p style={{ color: '#8e9eab', fontSize: 13, margin: '4px 0 16px' }}>
        {nf.format(data.totalStarted)} tenants have started building a store. Each bar below is the % who ever reached that step.
      </p>
      {!data.totalStarted && <p style={{ color: '#8e9eab', fontSize: 13 }}>No one has opened the store builder yet.</p>}
      {!!data.totalStarted && data.funnel.map((f) => {
        const t = timeByStep[f.step];
        return (
          <div key={f.step} style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#333' }}>
              <span>Step {f.step}</span>
              <span style={{ color: '#667' }}>
                {nf.format(f.reached)} tenants · {f.pct}%
                {t && t.samples ? ` · avg ${fmtSec(t.avg_seconds)} on this step (${t.samples} visits in this range)` : ''}
              </span>
            </div>
            <div style={{ height: 10, background: '#eef0f3', borderRadius: 5, marginTop: 4 }}>
              <div style={{ width: `${Math.max(2, f.pct)}%`, height: 10, background: f.pct < 40 ? '#e85d5d' : '#25D366', borderRadius: 5 }} />
            </div>
            {f.droppedHere > 0 && (
              <div style={{ fontSize: 11, color: '#c62828', marginTop: 2 }}>
                {nf.format(f.droppedHere)} tenant{f.droppedHere === 1 ? '' : 's'} never went past this step
              </div>
            )}
            {f.finishedHere > 0 && (
              <div style={{ fontSize: 11, color: '#1b7a3d', marginTop: 2 }}>
                {nf.format(f.finishedHere)} tenant{f.finishedHere === 1 ? '' : 's'} reached the final step
              </div>
            )}
          </div>
        );
      })}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 16 }}>
        <div style={{ flex: '1 1 220px' }}>
          <h4 style={{ fontSize: 13, color: '#667', margin: '0 0 4px' }}>Device</h4>
          <Bars rows={data.devices} total={data.devices.reduce((a, r) => a + r.visits, 0)} />
        </div>
        <div style={{ flex: '1 1 220px' }}>
          <h4 style={{ fontSize: 13, color: '#667', margin: '0 0 4px' }}>Browser</h4>
          <Bars rows={data.browsers} total={data.browsers.reduce((a, r) => a + r.visits, 0)} />
        </div>
      </div>
    </div>
  );
}

function MarketingPages({ range }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true); setErr('');
    const token = localStorage.getItem('adminToken');
    fetch(`${API_BASE_URL}/api/admin/analytics/marketing?range=${range}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(res => { if (res.success) setData(res.data); else { setData(null); setErr(res.error || 'Could not load.'); } })
      .catch(() => { setData(null); setErr('Could not load the marketing report.'); })
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <div style={styles.card}>Loading…</div>;
  if (err) return <div style={{ ...styles.card, color: '#c62828' }}>{err}</div>;
  if (!data) return null;

  return (
    <>
      {Object.entries(data.pages).map(([key, p]) => (
        <div key={key} style={styles.card} data-testid={`marketing-card-${key}`}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{PAGE_LABEL[key] || key}</h3>
          <p style={{ color: '#8e9eab', fontSize: 12, margin: '2px 0 16px' }}>{PAGE_URL[key]}</p>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
            <Kpi label="Visits" value={nf.format(p.visits)} />
            <Kpi label="Unique visitors" value={nf.format(p.visitors)} />
            <Kpi label="Signed up" value={nf.format(p.signups)} hint={`${pct(p.signups, p.visitors)}% of unique visitors`} />
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 200px' }}>
              <h4 style={{ fontSize: 13, color: '#667', margin: '0 0 4px' }}>Device</h4>
              <Bars rows={p.devices} total={p.visits} />
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <h4 style={{ fontSize: 13, color: '#667', margin: '0 0 4px' }}>Browser</h4>
              <Bars rows={p.browsers} total={p.visits} />
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <h4 style={{ fontSize: 13, color: '#667', margin: '0 0 4px' }}>Where they came from</h4>
              <Bars rows={p.sources} total={p.visits} />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

function ButtonTracking({ range }) {
  const [catalog, setCatalog] = useState([]);
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(null);
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    setLoading(true); setErr('');
    const token = localStorage.getItem('adminToken');
    Promise.all([
      fetch(`${API_BASE_URL}/api/admin/analytics/button-catalog`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch(`${API_BASE_URL}/api/admin/analytics/button-report?range=${range}`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
    ])
      .then(([cat, rep]) => {
        if (cat.success) setCatalog(cat.data); else setErr(cat.error || 'Could not load the button list.');
        if (rep.success) setReport(rep.data.buttons);
      })
      .catch(() => setErr('Could not load button tracking.'))
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(() => { load(); }, [load]);

  const toggle = (key, enabled) => {
    setSaving(key);
    const token = localStorage.getItem('adminToken');
    fetch(`${API_BASE_URL}/api/admin/analytics/button-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ key, enabled }),
    })
      .then(r => r.json())
      .then(res => { if (res.success) load(); })
      .finally(() => setSaving(null));
  };

  const reportByKey = {};
  report.forEach(r => { reportByKey[r.button_key] = r; });
  const filtered = catalog.filter(b => !q || (b.label || '').toLowerCase().includes(q.toLowerCase()) || (b.button_key || '').includes(q.toLowerCase()));

  if (loading) return <div style={styles.card}>Loading…</div>;
  if (err) return <div style={{ ...styles.card, color: '#c62828' }}>{err}</div>;

  return (
    <div style={styles.card} data-testid="button-tracking-card">
      <h3 style={{ margin: 0, fontSize: 16 }}>Button tracking</h3>
      <p style={{ color: '#8e9eab', fontSize: 13, margin: '4px 0 16px' }}>
        Every button in the store builder shows up here automatically, just by being clicked once — nothing is tracked until you switch it on below.
        Once on: click count, click rate (% of tenants on that step who clicked it), rage clicks (3+ rapid clicks — usually frustration), and dead clicks (clicked, nothing visibly happened).
      </p>
      <input
        placeholder="Search button name…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ width: '100%', maxWidth: 320, padding: '8px 12px', borderRadius: 8, border: '1px solid #d9dde2', fontSize: 13, marginBottom: 12 }}
      />
      {!catalog.length && <p style={{ color: '#8e9eab', fontSize: 13 }}>No buttons discovered yet — this fills in as tenants use the store builder.</p>}
      {!!catalog.length && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={styles.th}>Track</th>
                <th style={styles.th}>Button</th>
                <th style={styles.th}>Step</th>
                <th style={styles.th}>Clicks</th>
                <th style={styles.th}>Click rate</th>
                <th style={styles.th}>Rage clicks</th>
                <th style={styles.th}>Dead clicks</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => {
                const r = reportByKey[b.button_key];
                return (
                  <tr key={b.button_key}>
                    <td style={styles.td}>
                      <input
                        type="checkbox"
                        checked={!!b.enabled}
                        disabled={saving === b.button_key}
                        onChange={(e) => toggle(b.button_key, e.target.checked)}
                      />
                    </td>
                    <td style={styles.td}>{b.label || b.button_key}</td>
                    <td style={styles.td}>{b.step ?? '—'}</td>
                    <td style={styles.td}>{b.enabled ? nf.format(r?.clicks || 0) : '—'}</td>
                    <td style={styles.td}>{b.enabled && r?.clickRatePct != null ? `${r.clickRatePct}%` : '—'}</td>
                    <td style={{ ...styles.td, color: (r?.rage_clicks || 0) > 0 ? '#c62828' : undefined }}>{b.enabled ? nf.format(r?.rage_clicks || 0) : '—'}</td>
                    <td style={{ ...styles.td, color: (r?.dead_clicks || 0) > 0 ? '#c62828' : undefined }}>{b.enabled ? nf.format(r?.dead_clicks || 0) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const PLATFORM_OPTIONS = ['Instagram', 'Facebook', 'WhatsApp', 'Other'];
const ROLE_OPTIONS = [['influencer', 'Influencer'], ['ad', 'Ad'], ['post', 'Post']];
const DEST_OPTIONS = [['home', 'Home page'], ['aboutus', 'About Us page']];

function TaggedLinks({ range }) {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState('');
  const [form, setForm] = useState({ platform: 'Instagram', role: 'influencer', name: '', destination: 'home' });

  const load = useCallback(() => {
    setLoading(true); setErr('');
    const token = localStorage.getItem('adminToken');
    fetch(`${API_BASE_URL}/api/admin/analytics/tagged-links?range=${range}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(res => { if (res.success) setLinks(res.data.links); else setErr(res.error || 'Could not load.'); })
      .catch(() => setErr('Could not load tagged links.'))
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(() => { load(); }, [load]);

  const create = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreating(true);
    const token = localStorage.getItem('adminToken');
    fetch(`${API_BASE_URL}/api/admin/analytics/tagged-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(form),
    })
      .then(r => r.json())
      .then(res => {
        if (res.success) { setForm((f) => ({ ...f, name: '' })); load(); }
        else setErr(res.error || 'Could not create that link.');
      })
      .catch(() => setErr('Could not create that link.'))
      .finally(() => setCreating(false));
  };

  const copy = (slug, link) => {
    navigator.clipboard?.writeText(link).then(() => {
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(''), 1500);
    }).catch(() => {});
  };

  return (
    <div style={styles.card} data-testid="tagged-links-card">
      <h3 style={{ margin: 0, fontSize: 16 }}>Influencers, ads and posts</h3>
      <p style={{ color: '#8e9eab', fontSize: 13, margin: '4px 0 16px' }}>
        Instagram and Facebook often hide where a visit came from. To count them for sure, give each influencer or ad its own link.
      </p>

      <form onSubmit={create} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <select value={form.platform} onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #d9dde2', fontSize: 13 }}>
          {PLATFORM_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #d9dde2', fontSize: 13 }}>
          {ROLE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input
          placeholder="Name, e.g. riya or diwali-sale"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          style={{ flex: '1 1 220px', padding: '8px 12px', borderRadius: 8, border: '1px solid #d9dde2', fontSize: 13 }}
        />
        <select value={form.destination} onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))}
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #d9dde2', fontSize: 13 }}>
          {DEST_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button type="submit" disabled={creating || !form.name.trim()} style={styles.btn(true)}>
          {creating ? 'Creating…' : '+ Create link'}
        </button>
      </form>

      {err && <p style={{ color: '#c62828', fontSize: 13 }}>{err}</p>}
      {loading ? <p style={{ color: '#8e9eab', fontSize: 13 }}>Loading…</p> : (
        !links.length ? <p style={{ color: '#8e9eab', fontSize: 13 }}>No tagged link has been created yet.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={styles.th}>Link name</th>
                  <th style={styles.th}>Link</th>
                  <th style={styles.th}>Where</th>
                  <th style={styles.th}>Type</th>
                  <th style={styles.th}>Visits</th>
                  <th style={styles.th}>Signups</th>
                </tr>
              </thead>
              <tbody>
                {links.map((l) => (
                  <tr key={l.slug}>
                    <td style={styles.td}>{l.name}</td>
                    <td style={styles.td}>
                      <button onClick={() => copy(l.slug, l.link)} style={{ border: 'none', background: 'none', color: '#1565c0', cursor: 'pointer', fontSize: 13, padding: 0 }}>
                        {copiedSlug === l.slug ? 'Copied!' : l.link.replace('https://', '')}
                      </button>
                    </td>
                    <td style={styles.td}>{DEST_OPTIONS.find(([v]) => v === l.destination)?.[1] || l.destination}</td>
                    <td style={styles.td}>{l.platform} · {ROLE_OPTIONS.find(([v]) => v === l.role)?.[1] || l.role}</td>
                    <td style={styles.td}>{nf.format(l.visits)}</td>
                    <td style={styles.td}>{nf.format(l.signups)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

const Performance = () => {
  const navigate = useNavigate();
  const [range, setRange] = useState('30d');

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) navigate('/login');
  }, [navigate]);

  return (
    <div style={styles.sidebarWrap}>
      <Sidebar />
      <div className="main-content" style={styles.main}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ margin: 0 }}>📊 Performance</h1>
          <p style={{ color: '#8e9eab', marginTop: 4 }}>Store builder drop-off, and traffic + signups on your marketing pages</p>
        </div>

        <div style={{ marginBottom: 16 }}>
          {RANGES.map(([k, label]) => (
            <button key={k} style={styles.btn(range === k)} onClick={() => setRange(k)}>{label}</button>
          ))}
        </div>

        <BuilderFunnel range={range} />
        <ButtonTracking range={range} />
        <TaggedLinks range={range} />
        <MarketingPages range={range} />
      </div>
    </div>
  );
};

export default Performance;
