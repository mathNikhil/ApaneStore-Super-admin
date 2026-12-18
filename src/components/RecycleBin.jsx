import React, { useState } from 'react';
import { adminTenantAPI, adminStoreAPI } from '../services/adminApi';

const REASON_LABELS = {
    inactive_cleanup: 'Inactive cleanup', no_store_created: 'Never created a store', requested_by_owner: 'Owner asked',
    duplicate_account: 'Duplicate account', illegal_activity: 'Illegal activity', legal_request: 'Legal / police / court request',
    policy_violation: 'Policy violation', draft_expired: 'Draft expired automatically', deleted_by_owner: 'Deleted by its owner', other: 'Other',
};
const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const RecycleBin = ({ data, loading, reload }) => {
    const [msg, setMsg] = useState(null); // { ok: bool, text }
    const [busyKey, setBusyKey] = useState('');

    const restore = async (kind, row) => {
        const name = kind === 'tenant' ? row.company_name : row.store_name;
        const extra = kind === 'tenant' && row.store_count ? ` and their ${row.store_count} store(s)` : '';
        if (!window.confirm(`Restore "${name}"${extra}?`)) return;
        const key = `${kind}-${row.id}`;
        setBusyKey(key); setMsg(null);
        try {
            const r = kind === 'tenant' ? await adminTenantAPI.restore(row.id) : await adminStoreAPI.restore(row.id);
            if (r.success) setMsg({ ok: true, text: `"${name}" restored.` });
            await reload();
        } catch (e) {
            setMsg({ ok: false, text: e.message });
        } finally { setBusyKey(''); }
    };

    const keepCell = (row) => {
        if (row.purged_at) return <span style={S.badgeGrey}>Purged</span>;
        if (row.legal_hold) return <span style={S.badgeRed}>Legal hold: kept</span>;
        if (row.days_left == null) return <span style={S.badgeGrey}>Deleted before the Recycle Bin existed</span>;
        return <span style={row.days_left <= 2 ? S.badgeAmber : S.badgeGreen}>{row.days_left} day{row.days_left === 1 ? '' : 's'} left</span>;
    };

    return (
        <div>
            <p style={{ color: '#667085', marginTop: 0 }}>
                Deleted tenants and stores can be restored for {data.trash_days} days. Legal-hold items are kept until you remove them.
            </p>

            {msg && <div style={{ ...S.msg, background: msg.ok ? '#ecfdf3' : '#fef3f2', color: msg.ok ? '#067647' : '#b42318' }}>{msg.text}</div>}

            {loading ? <div style={{ padding: 30 }}>Loading…</div> : (<>
                <h3>Tenants ({data.tenants.length})</h3>
                <div style={S.card}>
                    <table style={S.table}>
                        <thead><tr>
                            {['Company', 'Phone / Email', 'Type', 'Reason', 'Deleted on', 'Stores', 'Time left', ''].map(h => <th key={h} style={S.th}>{h}</th>)}
                        </tr></thead>
                        <tbody>
                            {data.tenants.length === 0 && <tr><td colSpan={8} style={S.empty}>No deleted tenants.</td></tr>}
                            {data.tenants.map(t => (
                                <tr key={t.id}>
                                    <td style={S.td}><b>{t.company_name}</b></td>
                                    <td style={S.td}>{t.phone || '—'}<br /><span style={{ color: '#667085', fontSize: 12 }}>{t.email || ''}</span></td>
                                    <td style={S.td}>{t.delete_type === 'legal' ? <span style={S.badgeRed}>Legal</span> : t.delete_type === 'cleanup' ? <span style={S.badgeGrey}>Cleanup</span> : <span style={S.badgeGrey}>Older delete</span>}</td>
                                    <td style={S.td} title={t.delete_note || ''}>{REASON_LABELS[t.delete_reason] || t.delete_reason || '—'}{t.delete_note ? <div style={{ color: '#667085', fontSize: 12, maxWidth: 220 }}>{t.delete_note}</div> : null}</td>
                                    <td style={S.td}>{fmt(t.deleted_at)}</td>
                                    <td style={S.td}>{t.store_count}</td>
                                    <td style={S.td}>{keepCell(t)}</td>
                                    <td style={S.td}>
                                        <button style={S.restore} disabled={!!t.purged_at || busyKey === `tenant-${t.id}`} onClick={() => restore('tenant', t)}>
                                            {busyKey === `tenant-${t.id}` ? 'Restoring…' : 'Restore'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <h3 style={{ marginTop: 28 }}>Stores deleted on their own ({data.stores.length})</h3>
                <div style={S.card}>
                    <table style={S.table}>
                        <thead><tr>
                            {['Store', 'Owner', 'Was', 'Reason', 'Deleted on', 'Time left', ''].map(h => <th key={h} style={S.th}>{h}</th>)}
                        </tr></thead>
                        <tbody>
                            {data.stores.length === 0 && <tr><td colSpan={7} style={S.empty}>No deleted stores.</td></tr>}
                            {data.stores.map(s => (
                                <tr key={s.id}>
                                    <td style={S.td}><b>{s.store_name}</b><div style={{ color: '#667085', fontSize: 12 }}>{s.subdomain}</div></td>
                                    <td style={S.td}>{s.tenant_name || '—'}{s.tenant_deleted ? <div style={{ color: '#b42318', fontSize: 12 }}>owner is deleted</div> : null}</td>
                                    <td style={S.td}>{s.pre_delete_status || '—'}</td>
                                    <td style={S.td}>{REASON_LABELS[s.delete_reason] || s.delete_reason || '—'}</td>
                                    <td style={S.td}>{fmt(s.deleted_at)}</td>
                                    <td style={S.td}>{keepCell({ ...s, legal_hold: false })}</td>
                                    <td style={S.td}>
                                        <button style={S.restore} disabled={!!s.purged_at || busyKey === `store-${s.id}`} onClick={() => restore('store', s)}>
                                            {busyKey === `store-${s.id}` ? 'Restoring…' : 'Restore'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </>)}
        </div>
    );
};

const S = {
    card: { background: '#fff', borderRadius: 16, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' },
    table: { width: '100%', borderCollapse: 'collapse' },
    th: { padding: '12px 16px', textAlign: 'left', fontSize: 13, fontWeight: 600, color: '#8e9eab', borderBottom: '2px solid #e8ecf0' },
    td: { padding: '12px 16px', fontSize: 14, color: '#1a2332', borderBottom: '1px solid #f0f4f8', verticalAlign: 'top' },
    empty: { padding: 24, textAlign: 'center', color: '#98a2b3' },
    msg: { padding: '10px 14px', borderRadius: 10, margin: '12px 0', fontSize: 14 },
    restore: { padding: '6px 14px', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 700, background: '#2ecc71', color: '#fff', cursor: 'pointer' },
    badgeGreen: { padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: '#ecfdf3', color: '#067647' },
    badgeAmber: { padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: '#fffaeb', color: '#b54708' },
    badgeRed: { padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: '#fef3f2', color: '#b42318' },
    badgeGrey: { padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: '#f2f4f7', color: '#475467' },
};

export default RecycleBin;
