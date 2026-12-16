import React, { useState, useCallback, useEffect, useRef } from 'react';

// Visual aids for comparing and ordering
function Visual({ question }) {
  if (question.type === 'binary_compare') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '20px 0', gap: '20px', flexWrap: 'wrap' }}>
        <div style={{ padding: '16px 24px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '14px', fontSize: '2.3rem', fontFamily: 'var(--font-display)', fontWeight: 'bold' }}>
          {Number(question.numA).toLocaleString()}
        </div>
        <div style={{ fontSize: '2rem', color: 'var(--gold)', fontFamily: 'var(--font-display)', fontWeight: 'bold' }}>?</div>
        <div style={{ padding: '16px 24px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '14px', fontSize: '2.3rem', fontFamily: 'var(--font-display)', fontWeight: 'bold' }}>
          {Number(question.numB).toLocaleString()}
        </div>
      </div>
    );
  }

  return null;
}

// Main Question Renderer
export default function QuestionRenderer({ question, onAnswer, disabled }) {
  const [selectedOption, setSelectedOption] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    setSelectedOption(null);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [question]);

  const handleOptionClick = useCallback((option) => {
    if (disabled || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = String(option) === String(question.answer);
    timerRef.current = setTimeout(() => {
      onAnswer(isCorrect);
    }, 550);
  }, [disabled, selectedOption, question.answer, onAnswer]);

  return (
    <div>
      <div style={{ display: 'inline-block', background: 'var(--gold)', color: '#000', padding: '4px 12px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 700, marginBottom: 12, letterSpacing: '0.5px' }}>
        🚀 {question.type === 'binary_compare' ? 'COMPARE' : question.type === 'order_set' ? 'ORDER' : 'PROBLEM SOLVING'}
      </div>
      <p className="question-text" style={{ whiteSpace: 'pre-line' }}>{question.question}</p>

      <Visual question={question} />

      {question.options && (
        <div className="options-grid" style={{ gridTemplateColumns: question.type === 'order_set' ? '1fr' : 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          {question.options.map((opt, i) => {
            let cls = 'option-btn';
            if (disabled || selectedOption !== null) cls += ' disabled';
            if (selectedOption === opt) {
              cls += String(opt) === String(question.answer) ? ' correct' : ' wrong';
            } else if ((disabled || selectedOption !== null) && String(opt) === String(question.answer)) {
              cls += ' correct';
            }
            return (
              <button key={i} className={cls} onClick={() => handleOptionClick(opt)} style={{ fontSize: question.type === 'order_set' ? '1.15rem' : '1.4rem', padding: '16px' }}>
                {opt}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
