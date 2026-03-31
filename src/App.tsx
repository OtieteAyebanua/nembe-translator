import { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';

interface Entry {
  nembe: string;
  english: string;
}

type Direction = 'nembe-to-english' | 'english-to-nembe';

const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

const highlight = (text: string, query: string): string => {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
};

export default function App() {
  const [dict, setDict] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [direction, setDirection] = useState<Direction>('nembe-to-english');
  const [results, setResults] = useState<Entry[]>([]);
  const [searched, setSearched] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load dictionary
  useEffect(() => {
    fetch('/nembe_dict.json')
      .then(r => r.json())
      .then((data: Entry[]) => {
        setDict(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const translate = useCallback(() => {
    const q = input.trim();
    if (!q || !dict.length) return;

    const normQ = normalize(q);
    const found: Entry[] = [];
    const seen = new Set<string>();

    if (direction === 'nembe-to-english') {
      // Exact match first
      for (const e of dict) {
        const key = e.nembe + '||' + e.english;
        if (!seen.has(key) && normalize(e.nembe) === normQ) {
          found.push(e);
          seen.add(key);
        }
      }
      // Starts-with
      for (const e of dict) {
        const key = e.nembe + '||' + e.english;
        if (!seen.has(key) && normalize(e.nembe).startsWith(normQ)) {
          found.push(e);
          seen.add(key);
        }
      }
      // Contains
      for (const e of dict) {
        const key = e.nembe + '||' + e.english;
        if (!seen.has(key) && normalize(e.nembe).includes(normQ)) {
          found.push(e);
          seen.add(key);
        }
      }
    } else {
      // English → Nembe
      for (const e of dict) {
        const key = e.nembe + '||' + e.english;
        if (!seen.has(key) && normalize(e.english).includes(normQ)) {
          found.push(e);
          seen.add(key);
        }
      }
    }

    setResults(found.slice(0, 40));
    setSearched(true);
  }, [input, direction, dict]);

  // Translate on Enter
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      translate();
    }
  };

  // Speak using Web Speech API
  const speak = (text: string, idx: number, lang: 'nembe' | 'english') => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const utt = new SpeechSynthesisUtterance(text);
    // Nembe is not a recognised BCP-47 tag so we use Yoruba (yo) as
    // the closest available Niger-Congo language voice; falls back to en
    utt.lang = lang === 'nembe' ? 'yo' : 'en-US';
    utt.rate = 0.85;
    utt.pitch = 1;

    utt.onstart = () => { setSpeaking(true); setSpeakingIdx(idx); };
    utt.onend   = () => { setSpeaking(false); setSpeakingIdx(null); };
    utt.onerror = () => { setSpeaking(false); setSpeakingIdx(null); };

    window.speechSynthesis.speak(utt);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setSpeakingIdx(null);
  };

  const copyText = (text: string, idx: number) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(idx);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  const toggleDirection = () => {
    setDirection(d => d === 'nembe-to-english' ? 'english-to-nembe' : 'nembe-to-english');
    setInput('');
    setResults([]);
    setSearched(false);
    stopSpeaking();
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const clear = () => {
    setInput('');
    setResults([]);
    setSearched(false);
    stopSpeaking();
    inputRef.current?.focus();
  };

  const fromLabel = direction === 'nembe-to-english' ? 'Nembe' : 'English';
  const toLabel   = direction === 'nembe-to-english' ? 'English' : 'Nembe';

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-mark">N</span>
            <div className="logo-text">
              <span className="logo-title">Nembe Translator</span>
              <span className="logo-sub">Niger Delta · Bayelsa, Nigeria</span>
            </div>
          </div>
          {!loading && (
            <div className="dict-badge">
              {dict.length.toLocaleString()} entries
            </div>
          )}
        </div>
      </header>

      <main className="main">
        {/* Direction toggle bar */}
        <div className="direction-bar">
          <div className="lang-label from">{fromLabel}</div>

          <button className="toggle-btn" onClick={toggleDirection} title="Swap languages">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 16V4m0 0L3 8m4-4l4 4"/>
              <path d="M17 8v12m0 0l4-4m-4 4l-4-4"/>
            </svg>
            <span>Swap</span>
          </button>

          <div className="lang-label to">{toLabel}</div>
        </div>

        {/* Input card */}
        <div className="input-card">
          <div className="input-header">
            <span className="input-lang-tag">{fromLabel}</span>
            {input && (
              <button className="icon-btn clear-btn" onClick={clear} title="Clear">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            )}
          </div>

          <textarea
            ref={inputRef}
            className="input-area"
            placeholder={`Type a ${fromLabel} word or phrase…`}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={3}
            autoFocus
          />

          <div className="input-footer">
            <span className="hint">Press Enter or click Translate</span>
            <button
              className="translate-btn"
              onClick={translate}
              disabled={!input.trim() || loading}
            >
              {loading ? 'Loading dictionary…' : 'Translate'}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Results */}
        {searched && (
          <div className="results-section">
            <div className="results-header">
              <span className="results-count">
                {results.length === 0
                  ? 'No results found'
                  : `${results.length} result${results.length !== 1 ? 's' : ''}${results.length === 40 ? ' (showing top 40)' : ''}`}
              </span>
              {results.length > 0 && (
                <span className="results-meta">
                  {fromLabel} → {toLabel}
                </span>
              )}
            </div>

            {results.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🔍</div>
                <p>No matches for <strong>"{input}"</strong> in {fromLabel}.</p>
                <p className="empty-tip">Try a different spelling or swap the direction.</p>
                <button className="swap-suggestion" onClick={toggleDirection}>
                  Search in {toLabel} instead →
                </button>
              </div>
            ) : (
              <div className="results-list">
                {results.map((r, i) => {
                  const isNembeToEng = direction === 'nembe-to-english';
                  const srcText  = isNembeToEng ? r.nembe   : r.english;
                  const destText = isNembeToEng ? r.english : r.nembe;
                  const srcLang  = isNembeToEng ? 'nembe'   : 'english';
                  const destLang = isNembeToEng ? 'english' : 'nembe';

                  return (
                    <div key={i} className="result-card">
                      {/* Source word */}
                      <div className="result-src">
                        <div className="result-word"
                          dangerouslySetInnerHTML={{
                            __html: highlight(srcText, input)
                          }}
                        />
                        <div className="result-actions">
                          <button
                            className={`icon-btn speak-btn ${speakingIdx === i * 2 ? 'active' : ''}`}
                            onClick={() => speakingIdx === i * 2 ? stopSpeaking() : speak(srcText, i * 2, srcLang)}
                            title={`Pronounce in ${fromLabel}`}
                          >
                            {speakingIdx === i * 2
                              ? <StopIcon />
                              : <SpeakIcon />}
                          </button>
                          <button
                            className={`icon-btn copy-btn ${copied === i * 2 ? 'copied' : ''}`}
                            onClick={() => copyText(srcText, i * 2)}
                            title="Copy"
                          >
                            {copied === i * 2 ? <CheckIcon /> : <CopyIcon />}
                          </button>
                        </div>
                      </div>

                      {/* Divider */}
                      <div className="result-divider">
                        <span className="result-arrow">→</span>
                      </div>

                      {/* Translation */}
                      <div className="result-dest">
                        <div className="result-tag">{toLabel}</div>
                        <div className="result-translation">{destText}</div>
                        <div className="result-actions">
                          <button
                            className={`icon-btn speak-btn ${speakingIdx === i * 2 + 1 ? 'active' : ''}`}
                            onClick={() => speakingIdx === i * 2 + 1 ? stopSpeaking() : speak(destText, i * 2 + 1, destLang)}
                            title={`Pronounce in ${toLabel}`}
                          >
                            {speakingIdx === i * 2 + 1
                              ? <StopIcon />
                              : <SpeakIcon />}
                          </button>
                          <button
                            className={`icon-btn copy-btn ${copied === i * 2 + 1 ? 'copied' : ''}`}
                            onClick={() => copyText(destText, i * 2 + 1)}
                            title="Copy"
                          >
                            {copied === i * 2 + 1 ? <CheckIcon /> : <CopyIcon />}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Idle state */}
        {!searched && !loading && (
          <div className="idle-state">
            <div className="idle-examples">
              <p className="idle-label">Try searching for:</p>
              <div className="example-chips">
                {['abadí', 'water', 'fish', 'ababá', 'sea', 'fire'].map(ex => (
                  <button key={ex} className="example-chip"
                    onClick={() => {
                      const isNembe = ['abadí','ababá'].includes(ex);
                      if (isNembe && direction !== 'nembe-to-english') toggleDirection();
                      if (!isNembe && direction !== 'english-to-nembe') toggleDirection();
                      setInput(ex);
                      setTimeout(() => translate(), 50);
                    }}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="footer">
        <p>Based on the <em>Nembe-English Dictionary</em> by M.H.I. Kaliai (1964), revised by Roger Blench (2008).</p>
        <p>Pronunciation uses your browser's text-to-speech. Nembe is spoken in Bayelsa State, Nigeria.</p>
      </footer>
    </div>
  );
}

/* ── Inline SVG icon components ── */
const SpeakIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
  </svg>
);
const StopIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
    <rect x="6" y="6" width="12" height="12" rx="2"/>
  </svg>
);
const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </svg>
);
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);
