import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { generateSessionQuestions } from '../utils/questionBank';
import { narrate, stopNarration, sounds } from '../utils/audio';
import { playWorldIntro, playReadQuestion, playCorrectNarration, playWrongNarration, playWorldComplete } from '../utils/narration';
import QuestionRenderer from './QuestionRenderer';

const WORLDS = [
  { id: 0, name: 'Level 1: Cadet', icon: '⭐', color: '#ff4081', desc: 'Numbers 10–500' },
  { id: 1, name: 'Level 2: Scout', icon: '🛸', color: '#e91e63', desc: 'Numbers 100–999' },
  { id: 2, name: 'Level 3: Explorer', icon: '🔭', color: '#9c27b0', desc: 'Numbers 1,000–2,000' },
  { id: 3, name: 'Level 4: Navigator', icon: '🧭', color: '#4caf50', desc: 'Numbers 2,001–4,000' },
  { id: 4, name: 'Level 5: Pilot', icon: '✈️', color: '#00bcd4', desc: 'Numbers 4,001–5,500' },
  { id: 5, name: 'Level 6: Captain', icon: '🌟', color: '#2196f3', desc: 'Numbers 5,501–7,000' },
  { id: 6, name: 'Level 7: Commander', icon: '🚀', color: '#673ab7', desc: 'Numbers 7,001–8,500' },
  { id: 7, name: 'Level 8: Admiral', icon: '🪐', color: '#ff9800', desc: 'Numbers 8,501–9,999' },
  { id: 8, name: 'Level 9: Star Ace', icon: '☄️', color: '#ff5722', desc: 'Mix 1,000–9,999' },
  { id: 9, name: 'Level 10: Grand Master', icon: '👑', color: '#ffc107', desc: 'Master Up to 10,000' },
];

function calcXP(attempt, streak) {
  const base = attempt === 1 ? 10 : 5;
  return base + (streak >= 5 ? 5 : 0);
}

function calcStars(correct, total) {
  const pct = correct / total;
  if (pct >= 0.9) return 3;
  if (pct >= 0.7) return 2;
  if (pct >= 0.5) return 1;
  return 0;
}

export default function PlayPhase({ onComplete, audioEnabled }) {
  const [currentWorld, setCurrentWorld] = useState(-1);
  const [worldResults, setWorldResults] = useState({});
  const [qIndex, setQIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [totalXP, setTotalXP] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [feedback, setFeedback] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [xpPopup, setXpPopup] = useState(null);
  const [worldComplete, setWorldComplete] = useState(false);
  const narrationRef = useRef(null);
  const timerRef = useRef(null);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const [worldQuestions, setWorldQuestions] = useState([]);

  const q = worldQuestions[qIndex];

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      narrationRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    if (audioEnabled && q && !worldComplete && !feedback && currentWorld >= 0) {
      const timer = setTimeout(() => {
        narrationRef.current = narrate(playReadQuestion(q.question), true);
      }, 300);
      return () => {
        clearTimeout(timer);
        narrationRef.current?.cancel();
      };
    }
  }, [qIndex, audioEnabled, q, worldComplete, feedback, currentWorld]);

  const startWorld = useCallback((worldId) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const bank = generateSessionQuestions();
    const filtered = bank.filter(q => q.world === worldId);
    setWorldQuestions(filtered);
    setCurrentWorld(worldId);
    scoreRef.current = 0;
    livesRef.current = 3;
    setQIndex(0); setScore(0); setLives(3); setStreak(0);
    setWorldComplete(false); setFeedback(null); setAnswered(false);
    narrationRef.current?.cancel();
    if (audioEnabled) {
      narrationRef.current = narrate(playWorldIntro(WORLDS[worldId].name), true);
    }
  }, [audioEnabled]);

  const finishWorld = useCallback((finalScore = scoreRef.current) => {
    const w = WORLDS[currentWorld];
    const total = worldQuestions.length;
    const stars = calcStars(finalScore, total);
    sounds.badge();
    setWorldResults(prev => ({ ...prev, [currentWorld]: { score: finalScore, total, stars } }));
    setWorldComplete(true);
    narrationRef.current?.cancel();
    if (audioEnabled) {
      narrationRef.current = narrate(playWorldComplete(w.name, finalScore, total), true);
    }
  }, [currentWorld, audioEnabled, worldQuestions.length]);

  const backToMap = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    narrationRef.current?.cancel();
    stopNarration();
    setCurrentWorld(-1); setWorldComplete(false); setFeedback(null);
  }, []);

  const handleAllComplete = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    narrationRef.current?.cancel();
    stopNarration();
    const totalScore = Object.values(worldResults).reduce((a, r) => a + r.score, 0);
    const totalQ = Object.values(worldResults).reduce((a, r) => a + r.total, 0);
    onComplete({
      score: totalScore, xp: totalXP, maxStreak,
      totalAnswered: totalQ,
      worldResults,
    });
  }, [worldResults, totalXP, maxStreak, onComplete]);

  const advance = useCallback(() => {
    setFeedback(null); setAnswered(false);
    if (qIndex + 1 < worldQuestions.length && livesRef.current > 0) {
      setQIndex(i => i + 1);
    } else {
      finishWorld(scoreRef.current);
    }
  }, [qIndex, worldQuestions.length, finishWorld]);

  const handleAnswer = useCallback((isCorrect) => {
    setAnswered(true);
    narrationRef.current?.cancel();
    if (isCorrect) {
      const ns = streak + 1;
      const earned = calcXP(1, ns);
      scoreRef.current += 1;
      setScore(scoreRef.current);
      setStreak(ns);
      setMaxStreak(ms => Math.max(ms, ns));
      setTotalXP(x => x + earned);
      sounds.correct();
      if (ns >= 5 && ns % 5 === 0) sounds.streak();
      setXpPopup(`+${earned} XP`);
      setTimeout(() => setXpPopup(null), 1500);
      setFeedback({ type: 'correct', message: ns >= 5 ? `🔥 ${ns} Streak!` : 'Correct! 🎉', sub: q.explanation });
      if (audioEnabled) {
        narrationRef.current = narrate(playCorrectNarration(ns), true);
      }
      timerRef.current = setTimeout(advance, 1800);
    } else {
      setStreak(0);
      livesRef.current -= 1;
      setLives(livesRef.current);
      sounds.wrong();
      setFeedback({ type: 'wrong', message: 'Not quite!', sub: q.explanation });
      if (audioEnabled) {
        narrationRef.current = narrate(playWrongNarration(), true);
      }
      if (livesRef.current <= 0) {
        timerRef.current = setTimeout(() => finishWorld(scoreRef.current), 2000);
      } else {
        timerRef.current = setTimeout(advance, 2000);
      }
    }
  }, [streak, q, advance, finishWorld, audioEnabled]);

  // World Map
  if (currentWorld < 0) {
    const allDone = WORLDS.every((_, i) => worldResults[i]);
    return (
      <div className="play-phase">
        <div className="play-header">
          <h2 className="play-title">🎯 Practice — Choose Your Level!</h2>
          <p className="play-subtitle">Beat each world to unlock the next one. Earn stars and XP!</p>
          {totalXP > 0 && <div className="play-xp-badge">⭐ {totalXP} XP</div>}
        </div>
        <div className="world-map">
          {WORLDS.map((w, i) => {
            const unlocked = i === 0 || worldResults[i - 1];
            const completed = worldResults[i];
            return (
              <div key={w.id} className={`world-card ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''}`}
                onClick={() => unlocked && startWorld(i)} style={{ '--world-color': w.color }}>
                {!unlocked && <div className="world-lock">🔒</div>}
                <div className="world-icon">{w.icon}</div>
                <div className="world-name">{w.name}</div>
                <div className="world-desc">{w.desc}</div>
                {completed && (
                  <div className="world-stars">
                    {[1, 2, 3].map(s => (<span key={s} style={{ opacity: s <= completed.stars ? 1 : 0.2 }}>⭐</span>))}
                    <span className="world-score">{completed.score}/{completed.total}</span>
                  </div>
                )}
                {unlocked && !completed && <div className="world-play-btn">▶ PLAY</div>}
              </div>
            );
          })}
        </div>
        {allDone && (
          <button className="btn btn-green btn-lg" onClick={handleAllComplete} style={{ marginTop: 24, animation: 'bounceIn 0.5s ease' }}>
            🏆 Complete Challenge!
          </button>
        )}
      </div>
    );
  }

  // World Complete
  if (worldComplete) {
    const w = WORLDS[currentWorld];
    const stars = calcStars(score, worldQuestions.length);
    const isLastWorld = currentWorld === WORLDS.length - 1;
    return (
      <div className="play-phase">
        <div className="world-complete-card">
          <div className="world-complete-icon">{w.icon}</div>
          <h2 className="world-complete-title">{w.name} Complete!</h2>
          <div className="world-complete-score">{score}/{worldQuestions.length}</div>
          <div className="world-complete-stars">
            {[1, 2, 3].map(s => (
              <span key={s} className={`world-star ${s <= stars ? 'earned' : ''}`} style={{ animationDelay: `${s * 0.2}s` }}>⭐</span>
            ))}
          </div>
          <div className="world-complete-xp">⭐ {totalXP} XP earned</div>
          <div style={{ display: 'flex', gap: 12, marginTop: 24, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="btn btn-outline btn-sm" onClick={backToMap}>← World Map</button>
            <button className="btn btn-secondary btn-sm" onClick={() => startWorld(currentWorld)}>🔄 Retry</button>
            {isLastWorld ? (
              <button className="btn btn-green" onClick={handleAllComplete}>🏆 Finish!</button>
            ) : (
              <button className="btn btn-primary" onClick={() => startWorld(currentWorld + 1)}>Next World →</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Question View
  if (!q) return null;
  const w = WORLDS[currentWorld];
  const pct = Math.round((qIndex / worldQuestions.length) * 100);

  return (
    <div className="play-phase">
      <div className="play-world-badge" style={{ background: w.color }}>{w.icon} {w.name}</div>
      <div className="hud">
        <div className="hud-item">⭐ {totalXP}</div>
        <div className="hearts">
          {Array.from({ length: 3 }, (_, i) => (<span key={i} style={{ opacity: i < lives ? 1 : 0.2 }}>❤️</span>))}
        </div>
        <div className={`hud-item ${streak >= 5 ? 'streak-fire' : ''}`}>🔥 {streak}x</div>
      </div>
      <div style={{ width: '100%', maxWidth: 700, marginBottom: 16 }}>
        <div className="progress-bar-container">
          <div className="progress-bar-label">
            <span>Question {qIndex + 1}/{worldQuestions.length}</span>
            <span>{pct}%</span>
          </div>
          <div className="progress-bar-track"><div className="progress-bar-fill" style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <div className="question-card" style={{ animation: 'slideUp 0.3s ease' }}>
        <QuestionRenderer question={q} onAnswer={handleAnswer} disabled={answered} />
      </div>
      {xpPopup && <div className="xp-popup">{xpPopup}</div>}
      {feedback && (
        <div className="feedback-overlay">
          <div className={`feedback-content ${feedback.type}`}>
            <div className="feedback-emoji">{feedback.type === 'correct' ? '🎉' : '😢'}</div>
            <div className="feedback-message">{feedback.message}</div>
            <div className="feedback-sub">{feedback.sub}</div>
          </div>
        </div>
      )}
    </div>
  );
}
