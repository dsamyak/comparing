import { motion } from 'framer-motion';

const PLACE_COLS = [
  { short: 'Th', full: 'Thousands' },
  { short: 'H', full: 'Hundreds' },
  { short: 'T', full: 'Tens' },
  { short: 'O', full: 'Ones' },
];

function extractDigits(num) {
  const str = String(Math.max(0, Math.min(9999, Math.round(num)))).padStart(4, '0');
  return str.split('').map(Number);
}

function findFirstDiffColumn(digitsArrays) {
  if (digitsArrays.length < 2) return -1;
  const [a, b] = digitsArrays;
  for (let i = 0; i < 4; i++) {
    if (a[i] !== b[i]) return i;
  }
  return -1;
}

export default function PlaceValueLadder({ numbers, labels = [], highlightDiff = false }) {
  const digits = numbers.map(n => extractDigits(n));
  const diffCol = highlightDiff ? findFirstDiffColumn(digits) : -1;
  const hasLabels = labels && labels.length === numbers.length;

  return (
    <div style={{
      display: 'inline-flex', flexDirection: 'column', gap: '8px',
      background: 'rgba(30, 30, 80, 0.7)', padding: '20px 24px', borderRadius: '16px',
      border: '1px solid rgba(255,255,255,0.12)', maxWidth: '100%'
    }}>
      <header style={{
        display: 'grid',
        gridTemplateColumns: hasLabels ? '90px repeat(4, 1fr)' : 'repeat(4, 1fr)',
        gap: '10px',
        alignItems: 'end'
      }}>
        {hasLabels && <div />}
        {PLACE_COLS.map((col, i) => (
          <div key={i} style={{
            textAlign: 'center', fontWeight: 'bold',
            color: i === diffCol ? 'var(--gold)' : 'var(--text-secondary)'
          }}>
            <div style={{ fontSize: '1.3rem', fontFamily: 'var(--font-display)' }}>{col.short}</div>
            <div style={{ fontSize: '0.65rem', opacity: 0.75 }}>{col.full}</div>
          </div>
        ))}
      </header>
      {digits.map((row, ri) => (
        <div key={ri} style={{
          display: 'grid',
          gridTemplateColumns: hasLabels ? '90px repeat(4, 1fr)' : 'repeat(4, 1fr)',
          gap: '10px', marginTop: '6px', alignItems: 'center'
        }}>
          {hasLabels && (
            <div style={{
              textAlign: 'right', paddingRight: '6px', fontSize: '0.85rem',
              fontWeight: 700, color: ri === 0 ? '#64b5f6' : '#ffb74d',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
            }}>
              {labels[ri]}
            </div>
          )}
          {row.map((digit, ci) => (
            <motion.div
              key={`${ri}-${ci}`}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: ci * 0.08, type: 'spring', stiffness: 300 }}
              style={{
                width: '48px', height: '48px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: ci === diffCol ? 'rgba(255,193,7,0.22)' : 'rgba(255,255,255,0.08)',
                border: ci === diffCol ? '2px solid var(--gold)' : '2px solid rgba(255,255,255,0.08)',
                borderRadius: '10px',
                fontSize: '1.7rem', fontWeight: 'bold', fontFamily: 'var(--font-display)',
                boxShadow: ci === diffCol ? '0 0 15px rgba(255,193,7,0.35)' : 'none',
                color: ci === diffCol ? 'var(--gold-light)' : 'white'
              }}
            >
              {digit}
            </motion.div>
          ))}
        </div>
      ))}
    </div>
  );
}
