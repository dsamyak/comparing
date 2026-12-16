import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { narrate, stopNarration } from '../utils/audio';
import { wonderNarration, wonderDiscoverNarration } from '../utils/narration';

export default function WonderPhase({ onComplete, audioEnabled }) {
  const [stage, setStage] = useState(0);
  const narrationRef = useRef(null);
  const completedRef = useRef(false);

  const particles = useMemo(() => (
    Array.from({ length: 30 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      delay: `${Math.random() * 5}s`,
      duration: `${5 + Math.random() * 10}s`,
      fontSize: `${0.5 + Math.random() * 1.5}rem`,
    }))
  ), []);

  useEffect(() => {
    const t1 = setTimeout(() => setStage(1), 300);
    const t2 = setTimeout(() => setStage(2), 1200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  useEffect(() => {
    if (audioEnabled) {
      narrationRef.current = narrate(
        wonderNarration(),
        true
      );
    }
    return () => {
      narrationRef.current?.cancel();
    };
  }, [audioEnabled]);

  const handleDiscover = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    narrationRef.current?.cancel();
    stopNarration();
    if (audioEnabled) {
      const msgs = wonderDiscoverNarration();
      if (msgs && msgs.length > 0) {
        const n = narrate(msgs, true);
        n.promise.then(() => onComplete());
        return;
      }
    }
    setTimeout(() => onComplete(), 400);
  }, [onComplete, audioEnabled]);

  return (
    <div className="wonder-phase">
      <div className="wonder-particles">
        {/* Simple starfield effect reusing CSS classes */}
        {particles.map((p) => (
          <span key={p.id} className="wonder-particle" style={{
            left: p.left, top: p.top,
            animationDelay: p.delay, animationDuration: p.duration,
            fontSize: p.fontSize,
            color: 'white'
          }}>⭐</span>
        ))}
      </div>
      <div className="wonder-content">
        <div className={`wonder-rockets-container ${stage >= 1 ? 'visible' : ''}`}>
          <div className="wonder-rocket-item">
            <div className="wonder-rocket-frame rocket-a">
              <img src="/assets/images/rocket_a_1780392590329.png" className="wonder-rocket-img" alt="Rocket A" />
            </div>
            <div className="wonder-rocket-badge">
              <span className="wonder-rocket-number">3,847</span>
            </div>
            <div className="wonder-rocket-label">Sarah's Fuel</div>
          </div>
          
          <div className={`wonder-qmark ${stage >= 1 ? 'revealed' : ''}`} style={{ alignSelf: 'center', transform: stage >= 1 ? 'scale(0.85)' : 'scale(0)' }}>
            <span className="wonder-qmark-icon">?</span>
            <div className="wonder-qmark-glow" />
          </div>

          <div className="wonder-rocket-item">
            <div className="wonder-rocket-frame rocket-b">
              <img src="/assets/images/rocket_b_1780392641310.png" className="wonder-rocket-img" alt="Rocket B" />
            </div>
            <div className="wonder-rocket-badge">
              <span className="wonder-rocket-number">4,219</span>
            </div>
            <div className="wonder-rocket-label">John's Fuel</div>
          </div>
        </div>

        <div className={`wonder-question-card ${stage >= 1 ? 'visible' : ''}`}>
          <h2 className="wonder-question-text">Which rocket has more fuel?</h2>
          <p className="wonder-subtext">Mission Control says only the bigger number gets to launch!</p>
        </div>
        
        <button className={`btn btn-wonder ${stage >= 2 ? 'visible' : ''}`} onClick={handleDiscover} id="discover-btn">
          <span className="wonder-btn-sparkle">✨</span>
          Let's Find Out!
          <span className="wonder-btn-sparkle">✨</span>
        </button>
      </div>
    </div>
  );
}
