import React, { useState } from 'react';

// Shared "delete" dialog for tenants and stores. A reason is mandatory.
// Nothing is erased: the item goes to the Deleted page (Trash).
const CLEANUP_REASONS = [
    { value: 'inactive_cleanup', label: 'Inactive cleanup (no activity)' },
    { value: 'no_store_created', label: 'Never created a store' },
    { value: 'requested_by_owner', label: 'Owner asked us to remove it' },
    { value: 'duplicate_account', label: 'Duplicate account' },
    { value: 'other', label: 'Other' },
];
const LEGAL_REASONS = [
    { value: 'illegal_activity', label: 'Illegal activity' },
    { value: 'fraud_abuse', label: 'Fraud / abuse' },
    { value: 'legal_request', label: 'Legal / police / court request' },
    { value: 'policy_violation', label: 'Serious policy violation' },
    { value: 'other', label: 'Other (explain in the note)' },
];

const DeleteModal = ({ kind, name, onCancel, onConfirm }) => {
    const [type, setType] = useState('cleanup');
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const reasons = type === 'legal' ? LEGAL_REASONS : CLEANUP_REASONS;
    const noteOk = type !== 'legal' || note.trim().length >= 5;
    const canSubmit = !!reason && noteOk && !busy;
    const what = kind === 'store' ? 'store' : 'tenant (and all their stores)';

    const submit = async () => {
        setBusy(true); setError('');
        try {
            await onConfirm({ type, reason, note: note.trim() });
        } catch (e) {
            setError(e.message || 'Could not delete');
            setBusy(false);
        }
    };

    return (
        <div style={S.overlay} role="dialog" aria-modal="true">
            <div style={S.box}>
                <h3 style={{ margin: '0 0 4px' }}>Delete {kind === 'store' ? 'store' : 'tenant'}</h3>
                <div style={{ color: '#667085', marginBottom: 14, fontSize: 14 }}>"{name}"</div>

                <label style={S.radio(type === 'cleanup')}>
                    <input type="radio" name="dtype" checked={type === 'cleanup'} onChange={() => { setType('cleanup'); setReason(''); }} />
                    <span>
                        <b>Cleanup</b>
                        <small style={S.small}>
                            Goes offline now. Phone, email, Google login{kind === 'store' ? ' and store address' : ' and store addresses'} are freed
                            so they can sign up again. You can restore it for 7 days, then the data is purged.
                        </small>
                    </span>
                </label>
                <label style={S.radio(type === 'legal')}>
                    <input type="radio" name="dtype" checked={type === 'legal'} onChange={() => { setType('legal'); setReason(''); }} />
                    <span>
                        <b>Block (illegal activity, fraud, abuse)</b>
                        <small style={S.small}>
                            Goes offline now and cannot log in (they are told to write to hello@aapnaestore.com).
                            Everything is kept (data, customers, images). Phone and email stay blocked.
                            Only you can restore it, from the Recycle Bin.
                        </small>
                    </span>
                </label>

                <div style={S.field}>
                    <div style={S.lbl}>Reason (required)</div>
                    <select value={reason} onChange={(e) => setReason(e.target.value)} style={S.input}>
                        <option value="">Choose a reason…</option>
                        {reasons.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                </div>
                <div style={S.field}>
                    <div style={S.lbl}>Note {type === 'legal' ? '(required: who asked, reference number, what happened)' : '(optional)'}</div>
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} style={{ ...S.input, resize: 'vertical' }} />
                </div>

                <div style={{ fontSize: 13, color: '#b42318', background: '#fef3f2', padding: '8px 10px', borderRadius: 8, margin: '10px 0' }}>
                    This takes the {what} offline immediately and logs them out.
                </div>
                {error && <div style={{ color: '#b42318', fontSize: 13, marginBottom: 8 }}>{error}</div>}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button style={S.cancel} onClick={onCancel} disabled={busy}>Cancel</button>
                    <button style={{ ...S.danger, opacity: canSubmit ? 1 : 0.5, cursor: canSubmit ? 'pointer' : 'not-allowed' }}
                        onClick={submit} disabled={!canSubmit}>
                        {busy ? 'Deleting…' : 'Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
};

const S = {
    overlay: { position: 'fixed', inset: 0, background: 'rgba(16,24,40,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 },
    box: { background: '#fff', borderRadius: 14, padding: 22, width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,0.25)' },
    radio: (on) => ({ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', border: `1.5px solid ${on ? '#667eea' : '#e4e7ec'}`, borderRadius: 10, marginBottom: 8, cursor: 'pointer', background: on ? '#f5f6ff' : '#fff' }),
    small: { display: 'block', color: '#667085', fontSize: 12.5, marginTop: 2, lineHeight: 1.4 },
    field: { marginTop: 10 },
    lbl: { fontSize: 13, fontWeight: 600, marginBottom: 4, color: '#344054' },
    input: { width: '100%', padding: '9px 10px', border: '1px solid #d0d5dd', borderRadius: 8, fontSize: 14, boxSizing: 'border-box' },
    cancel: { padding: '9px 16px', border: '1px solid #d0d5dd', background: '#fff', borderRadius: 8, cursor: 'pointer', fontWeight: 600 },
    danger: { padding: '9px 18px', border: 'none', background: '#e74c3c', color: '#fff', borderRadius: 8, fontWeight: 700 },
};

export default DeleteModal;
