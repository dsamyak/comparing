import React, { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { sounds, narrate, stopNarration, instruct } from '../utils/audio';

const STEP_NARRATIONS = [
  "Welcome to the Sky Train Mystery! Tap the coach with the bigger number.",
  "Drag the scanner left to right to spot the first different digit!",
  "Drag or tap a symbol into the signal gate!",
  "Arrange all 5 coaches in order and launch the Sky Train!",
  "Build the greatest and smallest numbers from the digit cards!",
];

const STEPS = [
  { id: 0, label: 'Predict', icon: '🔮' },
  { id: 1, label: 'Discover', icon: '🔍' },
  { id: 2, label: 'Compare', icon: '🚦' },
  { id: 3, label: 'Order', icon: '🚂' },
  { id: 4, label: 'Challenge', icon: '🃏' },
];

const PLACE_NAMES = ['Thousands', 'Hundreds', 'Tens', 'Ones'];
const PLACE_SHORT = ['Th', 'H', 'T', 'O'];
const PLACE_COLORS = ['#ba68c8', '#64b5f6', '#81c784', '#ffb74d'];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getDigits(num) {
  return String(Math.max(0, Math.min(9999, num))).padStart(4, '0').split('').map(Number);
}

function findFirstDiff(a, b) {
  const dA = getDigits(a);
  const dB = getDigits(b);
  for (let i = 0; i < 4; i++) {
    if (dA[i] !== dB[i]) return i;
  }
  return -1;
}

function generatePredictPair(isReplay) {
  if (!isReplay) {
    return [4089, 4809];
  }
  const th = randInt(2, 8);
  const bigD = randInt(4, 9);
  const smallD = randInt(1, bigD - 1);
  const ones = randInt(1, 9);
  const n1 = th * 1000 + smallD * 100 + bigD * 10 + ones;
  const n2 = th * 1000 + bigD * 100 + smallD * 10 + ones;
  return Math.random() > 0.5 ? [n1, n2] : [n2, n1];
}

function generateComparePairs() {
  const pairs = [];
  // Pair 1: tricky tens or hundreds difference
  const th1 = randInt(3, 8);
  const h1 = randInt(1, 8);
  const t1 = randInt(2, 7);
  const o1 = randInt(1, 8);
  const a1 = th1 * 1000 + h1 * 100 + t1 * 10 + o1;
  const b1 = th1 * 1000 + h1 * 100 + (t1 - 2) * 10 + (o1 + 1);
  pairs.push(Math.random() > 0.5 ? [a1, b1] : [b1, a1]);

  // Pair 2: equal or thousands difference
  if (Math.random() > 0.4) {
    const eq = randInt(2100, 8900);
    pairs.push([eq, eq]);
  } else {
    const th2 = randInt(2, 7);
    const rest = randInt(100, 899);
    const a2 = th2 * 1000 + rest;
    const b2 = (th2 + 1) * 1000 + Math.max(100, rest - 150);
    pairs.push(Math.random() > 0.5 ? [a2, b2] : [b2, a2]);
  }
  return pairs;
}

function generateOrderSet(count = 5) {
  const baseTh = randInt(2, 6);
  const nums = new Set();
  // Ensure at least two share the same thousands digit for meaningful comparison
  while (nums.size < count) {
    const th = nums.size < 2 ? baseTh : randInt(1, 9);
    const rest = randInt(10, 998);
    nums.add(th * 1000 + rest);
  }
  return Array.from(nums).map((val, idx) => ({
    id: `coach-${idx}-${val}`,
    value: val,
    color: ['#64b5f6', '#ffb74d', '#81c784', '#ba68c8', '#4dd0e1'][idx % 5],
  }));
}

function generateDigitCards() {
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = [0, pool[0], pool[1], pool[2]];
  // Shuffle so 0 isn't always first
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked.map((d, idx) => ({ id: `card-${idx}-${d}`, digit: d }));
}

// Reusable Train Coach Visual
function TrainCoach({ number, label, color = '#64b5f6', glowing = false, dimmed = false, onClick, badge }) {
  return (
    <motion.div
      whileHover={onClick ? { scale: 1.04, y: -3 } : undefined}
      whileTap={onClick ? { scale: 0.97 } : undefined}
      onClick={onClick}
      style={{
        position: 'relative',
        background: `linear-gradient(145deg, rgba(26,26,94,0.95), ${color}28)`,
        border: `2.5px solid ${glowing ? 'var(--gold)' : color}`,
        borderRadius: '18px 18px 10px 10px',
        padding: '14px 20px 12px',
        minWidth: '145px',
        cursor: onClick ? 'pointer' : 'default',
        opacity: dimmed ? 0.5 : 1,
        boxShadow: glowing ? '0 0 24px rgba(255,193,7,0.45)' : '0 6px 16px rgba(0,0,0,0.35)',
        transition: 'box-shadow 0.25s, border-color 0.25s, opacity 0.25s',
        userSelect: 'none',
      }}
    >
      {/* Coach roof & windows */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          {label}
        </span>
        {badge && <span style={{ fontSize: '1rem' }}>{badge}</span>}
      </div>
      <div style={{
        background: 'rgba(0,0,0,0.35)',
        borderRadius: '10px',
        padding: '8px 12px',
        fontFamily: 'var(--font-display)',
        fontSize: '1.9rem',
        fontWeight: 700,
        color: glowing ? 'var(--gold)' : '#ffffff',
        letterSpacing: '1px',
      }}>
        {number.toLocaleString()}
      </div>
      {/* Wheels */}
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 14px', marginTop: '8px' }}>
        <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#37474f', border: '3px solid #90a4ae' }} />
        <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#37474f', border: '3px solid #90a4ae' }} />
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════
// STAGE 1: PREDICT
// ═══════════════════════════════════════════════════
function PredictStage({ pair, onEarnStar, onNext, playSound }) {
  const [picked, setPicked] = useState(null);
  const [a, b] = pair;
  const biggerIdx = a > b ? 0 : 1;

  const handlePick = (idx) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === biggerIdx) {
      playSound('correct');
      onEarnStar(0);
    } else {
      playSound('wrong');
    }
  };

  const diffCol = findFirstDiff(a, b);

  return (
    <div style={{ textAlign: 'center' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', color: 'var(--gold)', fontSize: '1.3rem', marginBottom: '6px' }}>
        🔮 Step 1: Predict the Bigger Coach!
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '20px' }}>
        The storm mixed up two Sky Train coaches. Tap the one with the <strong>bigger</strong> number!
      </p>

      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', flexWrap: 'wrap', margin: '12px 0 20px' }}>
        <TrainCoach
          number={a}
          label="Coach A"
          color="#64b5f6"
          glowing={picked === 0}
          dimmed={picked !== null && picked !== 0}
          badge={picked !== null && biggerIdx === 0 ? '👑' : null}
          onClick={() => handlePick(0)}
        />
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', color: 'var(--text-muted)' }}>VS</div>
        <TrainCoach
          number={b}
          label="Coach B"
          color="#ffb74d"
          glowing={picked === 1}
          dimmed={picked !== null && picked !== 1}
          badge={picked !== null && biggerIdx === 1 ? '👑' : null}
          onClick={() => handlePick(1)}
        />
      </div>

      <AnimatePresence>
        {picked !== null && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              padding: '12px 16px',
              borderRadius: '12px',
              background: picked === biggerIdx ? 'rgba(76,175,80,0.2)' : 'rgba(255,152,0,0.18)',
              border: `1px solid ${picked === biggerIdx ? 'var(--green)' : 'var(--gold)'}`,
              color: picked === biggerIdx ? 'var(--green-light)' : 'var(--gold-light)',
              fontWeight: 700,
              fontSize: '0.95rem',
              marginBottom: '16px',
            }}
          >
            {picked === biggerIdx
              ? `✨ Nice prediction! ${Math.max(a, b).toLocaleString()} is bigger! Let's scan both to see why.`
              : `💡 Good guess! Check the ${PLACE_NAMES[diffCol]} place — let's scan both coaches to discover why!`}
          </motion.div>
        )}
      </AnimatePresence>

      {picked !== null && (
        <button className="btn btn-primary" onClick={onNext}>
          🔍 Scan Coaches →
        </button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════
// STAGE 2: DISCOVER (Place Value Scanner)
// ═══════════════════════════════════════════════════
function DiscoverStage({ pair, onEarnStar, onNext, playSound }) {
  const [a, b] = pair;
  const dA = getDigits(a);
  const dB = getDigits(b);
  const diffCol = findFirstDiff(a, b);
  const [scanCol, setScanCol] = useState(-1); // -1 = not started, 0..3 = Th..O
  const [discovered, setDiscovered] = useState(false);

  const handleScanChange = (col) => {
    setScanCol(col);
    if (col >= diffCol && diffCol !== -1 && !discovered) {
      setDiscovered(true);
      playSound('correct');
      onEarnStar(1);
    } else if (col >= 0) {
      playSound('click');
    }
  };

  return (
    <div style={{ textAlign: 'center' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', color: 'var(--gold)', fontSize: '1.3rem', marginBottom: '6px' }}>
        🔍 Step 2: Magic Place Value Scanner
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '14px' }}>
        Drag the scanner left to right (or tap <strong>Th → H → T → O</strong>) to stack blocks and spot the difference!
      </p>

      {/* Scanner Controls */}
      <div style={{
        background: 'rgba(255,255,255,0.05)', borderRadius: '14px', padding: '12px 16px',
        marginBottom: '16px', border: '1px solid rgba(255,255,255,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          {PLACE_SHORT.map((lbl, idx) => (
            <button
              key={lbl}
              type="button"
              onClick={() => handleScanChange(idx)}
              style={{
                flex: 1,
                padding: '6px 4px',
                borderRadius: '8px',
                border: `2px solid ${scanCol === idx ? 'var(--gold)' : idx <= scanCol ? PLACE_COLORS[idx] : 'rgba(255,255,255,0.15)'}`,
                background: scanCol === idx ? 'rgba(255,193,7,0.22)' : idx <= scanCol ? `${PLACE_COLORS[idx]}22` : 'transparent',
                color: 'white',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
        <input
          type="range"
          min="-1"
          max="3"
          step="1"
          value={scanCol}
          onChange={(e) => handleScanChange(parseInt(e.target.value, 10))}
          aria-label="Drag scanner across place values"
          style={{ width: '100%', accentColor: '#ffc107', cursor: 'pointer' }}
        />
      </div>

      {/* Place Value Stack Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '85px repeat(4, 1fr)',
        gap: '8px',
        alignItems: 'center',
        background: 'rgba(10,10,46,0.55)',
        padding: '14px',
        borderRadius: '16px',
        border: '1px solid rgba(255,255,255,0.12)',
        marginBottom: '16px',
      }}>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>COACH</div>
        {PLACE_SHORT.map((lbl, idx) => {
          const isDiffGlow = discovered && idx === diffCol;
          return (
            <div key={lbl} style={{
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem',
              color: isDiffGlow ? 'var(--gold)' : idx <= scanCol ? PLACE_COLORS[idx] : 'var(--text-muted)',
            }}>
              {lbl}
            </div>
          );
        })}

        {[
          { name: 'Coach A', digits: dA, color: '#64b5f6' },
          { name: 'Coach B', digits: dB, color: '#ffb74d' },
        ].map((row, rIdx) => (
          <React.Fragment key={rIdx}>
            <div style={{ textAlign: 'left', fontWeight: 700, fontSize: '0.85rem', color: row.color }}>
              {row.name}
            </div>
            {row.digits.map((digit, cIdx) => {
              const scanned = cIdx <= scanCol;
              const isDiffGlow = discovered && cIdx === diffCol;
              return (
                <motion.div
                  key={cIdx}
                  animate={{
                    scale: isDiffGlow ? [1, 1.07, 1] : 1,
                    boxShadow: isDiffGlow ? '0 0 18px rgba(255,193,7,0.6)' : 'none',
                  }}
                  transition={{ duration: 0.45 }}
                  style={{
                    background: isDiffGlow
                      ? 'rgba(255,193,7,0.25)'
                      : scanned
                      ? 'rgba(255,255,255,0.1)'
                      : 'rgba(255,255,255,0.03)',
                    border: `2px solid ${isDiffGlow ? 'var(--gold)' : scanned ? PLACE_COLORS[cIdx] + '88' : 'rgba(255,255,255,0.08)'}`,
                    borderRadius: '10px',
                    padding: '6px 4px',
                    minHeight: '64px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 700 }}>
                    {digit}
                  </span>
                  {/* Stacked place-value blocks when scanned */}
                  {scanned && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px', justifyContent: 'center', maxWidth: '46px' }}>
                      {digit === 0 ? (
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>0</span>
                      ) : (
                        Array.from({ length: digit }).map((_, bIdx) => (
                          <motion.span
                            key={bIdx}
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: bIdx * 0.03 }}
                            style={{
                              width: cIdx === 0 ? '9px' : cIdx === 1 ? '8px' : cIdx === 2 ? '4px' : '5px',
                              height: cIdx === 0 ? '9px' : cIdx === 1 ? '8px' : cIdx === 2 ? '10px' : '5px',
                              borderRadius: cIdx === 3 ? '50%' : '2px',
                              background: PLACE_COLORS[cIdx],
                              display: 'inline-block',
                            }}
                          />
                        ))
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      {discovered ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{
            padding: '12px 16px', borderRadius: '12px',
            background: 'rgba(76,175,80,0.2)', border: '1px solid var(--green)',
            color: 'var(--green-light)', fontWeight: 700, marginBottom: '16px',
          }}
        >
          ⚡ Found it in <strong>{PLACE_NAMES[diffCol]}</strong>!{' '}
          {diffCol > 0 ? `${PLACE_NAMES.slice(0, diffCol).join(' & ')} matched, then ` : ''}
          {Math.max(dA[diffCol], dB[diffCol])} &gt; {Math.min(dA[diffCol], dB[diffCol])}, so{' '}
          <strong>{Math.max(a, b).toLocaleString()}</strong> is bigger!
        </motion.div>
      ) : (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '16px' }}>
          {scanCol < 0 ? 'Slide the scanner right to inspect Thousands first!' : `${PLACE_NAMES[scanCol]} are equal (${dA[scanCol]} = ${dB[scanCol]}) — keep scanning right!`}
        </div>
      )}

      {discovered && (
        <button className="btn btn-primary" onClick={onNext}>
          🚦 Open Signal Gate →
        </button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════
// STAGE 3: COMPARE (Drag > < = to Signal Gate)
// ═══════════════════════════════════════════════════
function DraggableSymbol({ symbol, disabled, onTap }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `sym-${symbol}`,
    data: { symbol },
    disabled,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    width: '62px',
    height: '62px',
    borderRadius: '14px',
    background: isDragging ? 'var(--gold)' : 'rgba(255,255,255,0.12)',
    color: isDragging ? '#1a1a2e' : 'white',
    border: '2px solid rgba(255,193,7,0.5)',
    fontFamily: 'var(--font-display)',
    fontSize: '2rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'default' : 'grab',
    touchAction: 'none',
    userSelect: 'none',
    zIndex: isDragging ? 50 : 1,
  };

  return (
    <button
      ref={setNodeRef}
      type="button"
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => !disabled && onTap(symbol)}
    >
      {symbol}
    </button>
  );
}

function GateDropZone({ placedSymbol, gateOpen, highlightError }) {
  const { isOver, setNodeRef } = useDroppable({ id: 'signal-gate-slot' });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
      {/* Signal Light */}
      <div style={{
        display: 'flex', gap: '6px', padding: '5px 10px', borderRadius: '999px',
        background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.15)'
      }}>
        <div style={{
          width: '12px', height: '12px', borderRadius: '50%',
          background: gateOpen ? '#2e7d32' : '#ef5350',
          boxShadow: !gateOpen ? '0 0 10px #ef5350' : 'none',
        }} />
        <div style={{
          width: '12px', height: '12px', borderRadius: '50%',
          background: gateOpen ? '#69f0ae' : '#37474f',
          boxShadow: gateOpen ? '0 0 12px #69f0ae' : 'none',
        }} />
      </div>

      {/* Gate Arm */}
      <motion.div
        animate={{ rotate: gateOpen ? -55 : 0 }}
        transition={{ type: 'spring', stiffness: 200 }}
        style={{
          width: '74px', height: '8px', borderRadius: '4px',
          background: 'repeating-linear-gradient(45deg, #ffc107, #ffc107 8px, #1a1a2e 8px, #1a1a2e 16px)',
          transformOrigin: 'left center',
        }}
      />

      {/* Drop Slot */}
      <div
        ref={setNodeRef}
        style={{
          width: '72px',
          height: '72px',
          borderRadius: '16px',
          border: `3px dashed ${isOver ? 'var(--gold)' : gateOpen ? 'var(--green)' : highlightError ? 'var(--red)' : 'rgba(255,193,7,0.55)'}`,
          background: isOver ? 'rgba(255,193,7,0.2)' : gateOpen ? 'rgba(76,175,80,0.2)' : 'rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-display)',
          fontSize: '2.2rem',
          fontWeight: 700,
          color: gateOpen ? 'var(--green-light)' : 'var(--gold)',
        }}
      >
        {placedSymbol || '?'}
      </div>
    </div>
  );
}

function CompareStage({ pairs, onEarnStar, onNext, playSound }) {
  const [round, setRound] = useState(0);
  const [placed, setPlaced] = useState(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [hint, setHint] = useState(null);

  const [a, b] = pairs[round];
  const correctSym = a > b ? '>' : a < b ? '<' : '=';
  const diffCol = findFirstDiff(a, b);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 100, tolerance: 5 } })
  );

  const evaluateSymbol = (sym) => {
    if (gateOpen) return;
    setPlaced(sym);
    if (sym === correctSym) {
      setGateOpen(true);
      setHint(null);
      playSound('correct');
      if (round === pairs.length - 1) {
        onEarnStar(2);
      }
    } else {
      playSound('wrong');
      if (diffCol === -1) {
        setHint(`Every digit in ${a.toLocaleString()} and ${b.toLocaleString()} is identical! Which symbol means equal?`);
      } else {
        setHint(`Check the ${PLACE_NAMES[diffCol]} place: ${getDigits(a)[diffCol]} vs ${getDigits(b)[diffCol]}. Remember: the open mouth faces the BIGGER number!`);
      }
    }
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && over.id === 'signal-gate-slot') {
      evaluateSymbol(active.data.current.symbol);
    }
  };

  const handleNextRound = () => {
    if (round < pairs.length - 1) {
      setRound(r => r + 1);
      setPlaced(null);
      setGateOpen(false);
      setHint(null);
    } else {
      onNext();
    }
  };

  return (
    <div style={{ textAlign: 'center' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', color: 'var(--gold)', fontSize: '1.3rem', marginBottom: '6px' }}>
        🚦 Step 3: Open the Signal Gate ({round + 1}/{pairs.length})
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '18px' }}>
        Drag (or tap) <strong>&gt;</strong>, <strong>&lt;</strong>, or <strong>=</strong> into the gate to let the coaches pass!
      </p>

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '20px' }}>
          <TrainCoach number={a} label="Coach A" color="#64b5f6" glowing={gateOpen} />
          <GateDropZone placedSymbol={placed} gateOpen={gateOpen} highlightError={!!hint} />
          <TrainCoach number={b} label="Coach B" color="#ffb74d" glowing={gateOpen} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', marginBottom: '16px' }}>
          {['>', '<', '='].map((sym) => (
            <DraggableSymbol key={sym} symbol={sym} disabled={gateOpen} onTap={evaluateSymbol} />
          ))}
        </div>
      </DndContext>

      {hint && (
        <motion.div
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          style={{
            padding: '10px 14px', borderRadius: '12px',
            background: 'rgba(255,152,0,0.18)', border: '1px solid var(--gold)',
            color: 'var(--gold-light)', fontWeight: 700, fontSize: '0.9rem', marginBottom: '14px'
          }}
        >
          💡 {hint}
        </motion.div>
      )}

      {gateOpen && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div style={{ color: 'var(--green-light)', fontWeight: 700, marginBottom: '12px' }}>
            🟢 Signal Gate Open! {a.toLocaleString()} {correctSym} {b.toLocaleString()}
          </div>
          <button className="btn btn-primary" onClick={handleNextRound}>
            {round < pairs.length - 1 ? 'Next Gate →' : '🚂 Order the Coaches →'}
          </button>
        </motion.div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════
// STAGE 4: ORDER (5 Coaches Ascending then Descending)
// ═══════════════════════════════════════════════════
function SortableCoach({ coach, index, total, onMove, disabled, highlightBad }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: coach.id,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    padding: '10px 14px',
    margin: '6px 0',
    borderRadius: '14px',
    background: isDragging ? 'rgba(63,81,181,0.95)' : 'rgba(26,26,94,0.9)',
    border: `2px solid ${highlightBad ? 'var(--red)' : isDragging ? 'var(--gold)' : coach.color + '88'}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    touchAction: 'none',
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div {...attributes} {...listeners} style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, cursor: disabled ? 'default' : 'grab' }}>
        <span style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>☰</span>
        <span style={{ fontSize: '1.3rem' }}>🚃</span>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 700, color: 'white' }}>
          {coach.value.toLocaleString()}
        </span>
      </div>
      {!disabled && (
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            aria-label="Move up"
            disabled={index === 0}
            onClick={() => onMove(index, -1)}
            style={{
              background: 'rgba(255,255,255,0.12)', border: 'none', color: 'white',
              borderRadius: '6px', padding: '4px 9px', cursor: index === 0 ? 'default' : 'pointer',
              opacity: index === 0 ? 0.25 : 1, fontSize: '0.8rem'
            }}
          >▲</button>
          <button
            type="button"
            aria-label="Move down"
            disabled={index === total - 1}
            onClick={() => onMove(index, 1)}
            style={{
              background: 'rgba(255,255,255,0.12)', border: 'none', color: 'white',
              borderRadius: '6px', padding: '4px 9px', cursor: index === total - 1 ? 'default' : 'pointer',
              opacity: index === total - 1 ? 0.25 : 1, fontSize: '0.8rem'
            }}
          >▼</button>
        </div>
      )}
    </div>
  );
}

function OrderStage({ sets, onEarnStar, onNext, playSound }) {
  const [round, setRound] = useState(0); // 0 = ascending, 1 = descending
  const mode = round === 0 ? 'ascending' : 'descending';
  const [coaches, setCoaches] = useState(sets[0]);
  const [launched, setLaunched] = useState(false);
  const [badIndices, setBadIndices] = useState([]);
  const [hint, setHint] = useState(null);

  useEffect(() => {
    setCoaches(sets[round]);
    setLaunched(false);
    setBadIndices([]);
    setHint(null);
  }, [round, sets]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 100, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setCoaches((prev) => {
        const oldIdx = prev.findIndex(c => c.id === active.id);
        const newIdx = prev.findIndex(c => c.id === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
      setBadIndices([]);
      setHint(null);
    }
  };

  const handleMove = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= coaches.length) return;
    setCoaches(prev => arrayMove(prev, idx, target));
    setBadIndices([]);
    setHint(null);
  };

  const checkLaunch = () => {
    const isAsc = mode === 'ascending';
    for (let i = 0; i < coaches.length - 1; i++) {
      const a = coaches[i].value;
      const b = coaches[i + 1].value;
      if (isAsc ? a > b : a < b) {
        const diffCol = findFirstDiff(a, b);
        setBadIndices([i, i + 1]);
        setHint(`Check ${a.toLocaleString()} and ${b.toLocaleString()} — compare the ${PLACE_NAMES[diffCol]} place! (${isAsc ? 'Smaller' : 'Larger'} goes first.)`);
        playSound('wrong');
        return;
      }
    }
    setLaunched(true);
    setBadIndices([]);
    setHint(null);
    playSound('correct');
    if (round === 1) {
      onEarnStar(3);
    }
  };

  return (
    <div style={{ textAlign: 'center' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', color: 'var(--gold)', fontSize: '1.3rem', marginBottom: '6px' }}>
        🚂 Step 4: Launch the Sky Train ({round + 1}/2)
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '12px' }}>
        Arrange all 5 coaches from{' '}
        <strong style={{ color: 'var(--gold)' }}>
          {mode === 'ascending' ? 'Least (Top) → Greatest (Bottom)' : 'Greatest (Top) → Least (Bottom)'}
        </strong>!
      </p>

      {/* Train Track Animation when launched */}
      {launched && (
        <div style={{ overflow: 'hidden', width: '100%', marginBottom: '10px' }}>
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: '-100%' }}
            transition={{ duration: 2.6, ease: 'easeInOut' }}
            style={{ fontSize: '2.2rem', whiteSpace: 'nowrap' }}
          >
            ✨ 🚂🚃🚃🚃🚃🚃💨
          </motion.div>
        </div>
      )}

      <div style={{ maxWidth: '340px', margin: '0 auto 14px' }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={coaches.map(c => c.id)} strategy={verticalListSortingStrategy}>
            {coaches.map((c, idx) => (
              <SortableCoach
                key={c.id}
                coach={c}
                index={idx}
                total={coaches.length}
                onMove={handleMove}
                disabled={launched}
                highlightBad={badIndices.includes(idx)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      {hint && (
        <div style={{
          padding: '10px 14px', borderRadius: '12px',
          background: 'rgba(255,152,0,0.18)', border: '1px solid var(--gold)',
          color: 'var(--gold-light)', fontWeight: 700, fontSize: '0.88rem', marginBottom: '12px'
        }}>
          💡 {hint}
        </div>
      )}

      {!launched ? (
        <button className="btn btn-secondary" onClick={checkLaunch}>
          🚂 Launch Train!
        </button>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <div style={{ color: 'var(--green-light)', fontWeight: 700, marginBottom: '12px' }}>
            ✨ All aboard! The Sky Train is flying!
          </div>
          <button
            className="btn btn-primary"
            onClick={() => round === 0 ? setRound(1) : onNext()}
          >
            {round === 0 ? 'Next: Descending Order →' : '🃏 Final Challenge →'}
          </button>
        </motion.div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════
// STAGE 5: CHALLENGE (Greatest & Smallest from Digit Cards)
// ═══════════════════════════════════════════════════
function ChallengeStage({ cards, onEarnStar, onComplete, playSound }) {
  const [goal, setGoal] = useState('greatest'); // 'greatest' | 'smallest'
  const [slots, setSlots] = useState([null, null, null, null]);
  const [hint, setHint] = useState(null);
  const [badSlot, setBadSlot] = useState(-1);
  const [solved, setSolved] = useState(false);

  const digits = cards.map(c => c.digit);
  const sortedDesc = [...digits].sort((a, b) => b - a);
  const greatestNum = parseInt(sortedDesc.join(''), 10);

  // Smallest valid 4-digit number (cannot start with 0)
  const nonZeroAsc = [...digits].filter(d => d > 0).sort((a, b) => a - b);
  const zeros = digits.filter(d => d === 0);
  const smallestArr = [nonZeroAsc[0], ...zeros, ...nonZeroAsc.slice(1)];
  const smallestNum = parseInt(smallestArr.join(''), 10);

  const usedIds = new Set(slots.filter(Boolean).map(s => s.id));

  const handleCardTap = (card) => {
    if (solved || usedIds.has(card.id)) return;
    const emptyIdx = slots.findIndex(s => s === null);
    if (emptyIdx === -1) return;
    const next = [...slots];
    next[emptyIdx] = card;
    setSlots(next);
    setHint(null);
    setBadSlot(-1);
    playSound('click');
  };

  const handleSlotTap = (idx) => {
    if (solved || !slots[idx]) return;
    const next = [...slots];
    next[idx] = null;
    setSlots(next);
    setHint(null);
    setBadSlot(-1);
  };

  const checkBuild = () => {
    if (slots.some(s => s === null)) {
      setHint('Place all 4 digit cards into the Th, H, T, O slots first!');
      return;
    }
    const builtDigits = slots.map(s => s.digit);
    const builtNum = parseInt(builtDigits.join(''), 10);
    const targetDigits = goal === 'greatest' ? sortedDesc : smallestArr;

    if (goal === 'smallest' && builtDigits[0] === 0) {
      setBadSlot(0);
      setHint("A 4-digit number can't start with 0! Put the smallest non-zero digit in Thousands, then 0 in Hundreds.");
      playSound('wrong');
      return;
    }

    for (let i = 0; i < 4; i++) {
      if (builtDigits[i] !== targetDigits[i]) {
        setBadSlot(i);
        setHint(
          goal === 'greatest'
            ? `Check the ${PLACE_NAMES[i]} slot — put the biggest remaining digit there!`
            : `Check the ${PLACE_NAMES[i]} slot — put the smallest remaining digit there!`
        );
        playSound('wrong');
        return;
      }
    }

    setSolved(true);
    setBadSlot(-1);
    setHint(null);
    playSound('correct');
    if (goal === 'smallest') {
      onEarnStar(4);
    }
  };

  const nextPart = () => {
    if (goal === 'greatest') {
      setGoal('smallest');
      setSlots([null, null, null, null]);
      setSolved(false);
      setHint(null);
      setBadSlot(-1);
    } else {
      onComplete();
    }
  };

  return (
    <div style={{ textAlign: 'center' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', color: 'var(--gold)', fontSize: '1.3rem', marginBottom: '6px' }}>
        🃏 Step 5: Master Builder ({goal === 'greatest' ? '1/2' : '2/2'})
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '16px' }}>
        Tap the digit cards to build the{' '}
        <strong style={{ color: 'var(--gold)' }}>
          {goal === 'greatest' ? 'GREATEST' : 'SMALLEST'} 4-digit number
        </strong>!
      </p>

      {/* 4 Place Value Slots */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}>
        {PLACE_SHORT.map((lbl, idx) => {
          const card = slots[idx];
          const isBad = badSlot === idx;
          return (
            <div key={lbl} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: PLACE_COLORS[idx] }}>{lbl}</span>
              <button
                type="button"
                onClick={() => handleSlotTap(idx)}
                style={{
                  width: '62px',
                  height: '72px',
                  borderRadius: '14px',
                  border: `3px ${card ? 'solid' : 'dashed'} ${isBad ? 'var(--red)' : solved ? 'var(--green)' : card ? 'var(--gold)' : 'rgba(255,255,255,0.25)'}`,
                  background: card ? 'rgba(255,193,7,0.16)' : 'rgba(255,255,255,0.04)',
                  color: 'white',
                  fontFamily: 'var(--font-display)',
                  fontSize: '2rem',
                  fontWeight: 700,
                  cursor: card && !solved ? 'pointer' : 'default',
                }}
              >
                {card ? card.digit : ''}
              </button>
            </div>
          );
        })}
      </div>

      {/* Digit Cards Tray */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginBottom: '18px' }}>
        {cards.map((card) => {
          const used = usedIds.has(card.id);
          return (
            <motion.button
              key={card.id}
              type="button"
              whileHover={!used ? { scale: 1.08 } : undefined}
              whileTap={!used ? { scale: 0.94 } : undefined}
              onClick={() => handleCardTap(card)}
              disabled={used || solved}
              style={{
                width: '56px',
                height: '66px',
                borderRadius: '12px',
                border: '2px solid rgba(100,181,246,0.6)',
                background: used ? 'rgba(255,255,255,0.04)' : 'linear-gradient(145deg, #283593, #1a237e)',
                color: used ? 'transparent' : 'white',
                fontFamily: 'var(--font-display)',
                fontSize: '1.8rem',
                fontWeight: 700,
                cursor: used || solved ? 'default' : 'pointer',
                opacity: used ? 0.25 : 1,
              }}
            >
              {card.digit}
            </motion.button>
          );
        })}
      </div>

      {hint && (
        <div style={{
          padding: '10px 14px', borderRadius: '12px',
          background: 'rgba(255,152,0,0.18)', border: '1px solid var(--gold)',
          color: 'var(--gold-light)', fontWeight: 700, fontSize: '0.88rem', marginBottom: '14px'
        }}>
          💡 {hint}
        </div>
      )}

      {!solved ? (
        <button className="btn btn-secondary" onClick={checkBuild}>
          ✅ Check Number
        </button>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <div style={{ color: 'var(--green-light)', fontWeight: 700, marginBottom: '12px' }}>
            🎉 {goal === 'greatest'
              ? `Greatest number built: ${greatestNum.toLocaleString()}!`
              : `Smallest 4-digit number built: ${smallestNum.toLocaleString()}!`}
          </div>
          <button className={`btn ${goal === 'greatest' ? 'btn-primary' : 'btn-green btn-lg'}`} onClick={nextPart}>
            {goal === 'greatest' ? 'Now Build Smallest →' : '🚀 Finish Simulation!'}
          </button>
        </motion.div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════
// MAIN SIMULATE PHASE: The Sky Train Mystery
// ═══════════════════════════════════════════════════
export default function SimulatePhase({ onComplete, audioEnabled }) {
  const [step, setStep] = useState(0);
  const [stars, setStars] = useState([false, false, false, false, false]);
  const [muted, setMuted] = useState(!audioEnabled);
  const [resetCount, setResetCount] = useState(0);

  const [predictPair, setPredictPair] = useState(() => generatePredictPair(false));
  const [comparePairs, setComparePairs] = useState(() => generateComparePairs());
  const [orderSets, setOrderSets] = useState(() => [generateOrderSet(5), generateOrderSet(5)]);
  const [digitCards, setDigitCards] = useState(() => generateDigitCards());

  useEffect(() => {
    setMuted(!audioEnabled);
  }, [audioEnabled]);

  useEffect(() => {
    if (!muted && STEP_NARRATIONS[step]) {
      const ref = narrate([instruct(STEP_NARRATIONS[step])], true);
      return () => { ref?.cancel(); stopNarration(); };
    }
  }, [step, muted]);

  const playSound = useCallback((type) => {
    if (muted) return;
    if (type === 'correct') sounds?.correct?.();
    else if (type === 'wrong') sounds?.wrong?.();
    else if (type === 'click') sounds?.click?.();
  }, [muted]);

  const earnStar = useCallback((idx) => {
    setStars(prev => {
      if (prev[idx]) return prev;
      const next = [...prev];
      next[idx] = true;
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    setStep(0);
    setStars([false, false, false, false, false]);
    setPredictPair(generatePredictPair(true));
    setComparePairs(generateComparePairs());
    setOrderSets([generateOrderSet(5), generateOrderSet(5)]);
    setDigitCards(generateDigitCards());
    setResetCount(c => c + 1);
  }, []);

  const earnedCount = stars.filter(Boolean).length;

  return (
    <div className="simulate-phase">
      <div className="simulate-header" style={{ width: '100%', maxWidth: 820 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
          <div style={{ textAlign: 'left' }}>
            <h3 className="simulate-label" style={{ marginBottom: 0 }}>🚂 The Sky Train Mystery</h3>
            <p className="simulate-sublabel">Station Master Control · Up to 10,000</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              padding: '6px 12px', borderRadius: '999px',
              background: 'rgba(255,193,7,0.15)', border: '1px solid rgba(255,193,7,0.35)',
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--gold)'
            }}>
              ⭐ {earnedCount} / 5
            </div>
            <button
              type="button"
              onClick={() => setMuted(m => !m)}
              title={muted ? 'Unmute simulation sounds' : 'Mute simulation sounds'}
              style={{
                padding: '6px 10px', borderRadius: '999px',
                background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
                color: 'white', cursor: 'pointer', fontSize: '0.9rem'
              }}
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="btn btn-outline btn-sm"
              style={{ padding: '6px 12px', fontSize: '0.82rem' }}
            >
              🔄 Reset
            </button>
          </div>
        </div>
      </div>

      {/* Progress Track */}
      <div className="progress-dots" style={{ gap: '14px', marginBottom: '16px' }}>
        {STEPS.map((s, i) => (
          <div
            key={s.id}
            className="simulate-dot-wrapper"
            onClick={() => setStep(i)}
            style={{ cursor: 'pointer' }}
            title={s.label}
          >
            <div className={`progress-dot ${i === step ? 'active' : i < step ? 'completed' : ''}`} />
            <span className="simulate-dot-label" style={{ color: i === step ? 'var(--gold)' : 'var(--text-muted)' }}>
              {s.icon} {s.label}
            </span>
          </div>
        ))}
      </div>

      <div className="glass-card" key={resetCount} style={{ maxWidth: 820, width: '100%', padding: '28px 24px', animation: 'slideUp 0.35s ease' }}>
        {step === 0 && (
          <PredictStage
            pair={predictPair}
            onEarnStar={earnStar}
            onNext={() => setStep(1)}
            playSound={playSound}
          />
        )}
        {step === 1 && (
          <DiscoverStage
            pair={predictPair}
            onEarnStar={earnStar}
            onNext={() => setStep(2)}
            playSound={playSound}
          />
        )}
        {step === 2 && (
          <CompareStage
            pairs={comparePairs}
            onEarnStar={earnStar}
            onNext={() => setStep(3)}
            playSound={playSound}
          />
        )}
        {step === 3 && (
          <OrderStage
            sets={orderSets}
            onEarnStar={earnStar}
            onNext={() => setStep(4)}
            playSound={playSound}
          />
        )}
        {step === 4 && (
          <ChallengeStage
            cards={digitCards}
            onEarnStar={earnStar}
            onComplete={onComplete}
            playSound={playSound}
          />
        )}
      </div>
    </div>
  );
}
