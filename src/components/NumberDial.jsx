import React from 'react';

const PLACE_LABELS = ['Th', 'H', 'T', 'O'];
const PLACE_COLORS = ['#ba68c8', '#64b5f6', '#81c784', '#ffb74d'];

export default function NumberDial({ value, onChange, label, sublabel, accentColor = 'var(--gold)' }) {
  const digits = String(Math.max(0, Math.min(9999, Math.round(value)))).padStart(4, '0').split('').map(Number);

  const updateDigit = (index, delta) => {
    const newDigits = [...digits];
    newDigits[index] = (newDigits[index] + delta + 10) % 10;
    onChange(parseInt(newDigits.join(''), 10));
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      background: 'rgba(255,255,255,0.06)', padding: '16px 18px',
      borderRadius: '16px', border: '1px solid rgba(255,255,255,0.14)'
    }}>
      <div style={{ color: accentColor, marginBottom: sublabel ? '2px' : '10px', fontWeight: 700, fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
        {label}
      </div>
      {sublabel && (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginBottom: '10px' }}>{sublabel}</div>
      )}
      <div style={{ display: 'flex', gap: '8px' }}>
        {digits.map((digit, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: PLACE_COLORS[i], letterSpacing: '0.5px' }}>
              {PLACE_LABELS[i]}
            </span>
            <button
              type="button"
              aria-label={`Increase ${PLACE_LABELS[i]} digit`}
              onClick={() => updateDigit(i, 1)}
              style={{
                background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.15)',
                color: 'white', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer',
                fontSize: '0.85rem', transition: 'background 0.15s'
              }}
            >
              ▲
            </button>
            <div style={{
              fontSize: '2rem', fontFamily: 'var(--font-display)', fontWeight: 'bold',
              width: '42px', height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(0,0,0,0.25)', borderRadius: '8px', border: `1px solid ${PLACE_COLORS[i]}44`
            }}>
              {digit}
            </div>
            <button
              type="button"
              aria-label={`Decrease ${PLACE_LABELS[i]} digit`}
              onClick={() => updateDigit(i, -1)}
              style={{
                background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.15)',
                color: 'white', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer',
                fontSize: '0.85rem', transition: 'background 0.15s'
              }}
            >
              ▼
            </button>
          </div>
        ))}
      </div>
      <div style={{ marginTop: '10px', fontFamily: 'var(--font-display)', fontSize: '1.15rem', color: 'var(--gold)', fontWeight: 700 }}>
        {value.toLocaleString()} L
      </div>
    </div>
  );
}
