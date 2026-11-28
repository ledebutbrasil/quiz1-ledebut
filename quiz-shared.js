// All visitors see the same campaign deadline, including after a refresh.
const BLACK_END = Date.parse('2026-12-05T00:00:00-03:00');
const BlackContext = React.createContext(false);
const BlackSeconds = React.createContext(0);
const remainingSeconds = () => Math.max(0, Math.ceil((BLACK_END - Date.now()) / 1000));
const useBlackActive = () => React.useContext(BlackContext);

function BlackCampaign({ children }) {
  const [sec, setSeconds] = React.useState(remainingSeconds);
  React.useEffect(() => {
    let timer;
    function tick() {
      clearTimeout(timer);
      const remaining = BLACK_END - Date.now();
      setSeconds(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining > 0) timer = setTimeout(tick, remaining % 1000 || 1000);
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, []);
  return <BlackContext.Provider value={sec > 0}>
    <BlackSeconds.Provider value={sec}>{children}</BlackSeconds.Provider>
  </BlackContext.Provider>;
}

function BlackClock() {
  const sec = React.useContext(BlackSeconds);
  const parts = [Math.floor(sec / 86400), Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60];
  const value = parts.map((v, i) => String(v).padStart(2, '0') + ['d','h','m','s'][i]).join(' ');
  return <div className="black-clock">
    <span className="black-clock-label" aria-hidden="true">Termina em</span>
    <time role="timer" aria-live="off" aria-label={'Tempo restante: ' + parts[0] + ' dias, ' + parts[1] + ' horas, ' + parts[2] + ' minutos e ' + parts[3] + ' segundos'}>{value}</time>
  </div>;
}

function BlackRibbon({ step }) {
  const [paused, setPaused] = React.useState(false);
  if (!useBlackActive()) return null;
  const unlocked = step === 'sales' || step === 'offer' || step === 'result';
  const message = unlocked ? 'Escolha sua quantidade de Creme Cachos 1 L' : 'Conclua o quiz e descubra a oferta Black';
  const copy = ['Black Friday Ledebut', message, 'Preços da Black por tempo limitado'];
  return <aside className="black-ribbon" aria-label="Black Friday Ledebut" data-paused={paused}>
    <span className="sr-only">{message}. A oferta termina à meia-noite de 5 de dezembro, horário de Brasília.</span>
    <div className="black-window" aria-hidden="true">
      <div className="black-track">
        {[0, 1].map(group => <div className="black-group" key={group}>
          {[...copy, ...copy, ...copy].map((item, i) => <span className="black-item" key={i}>{item}</span>)}
        </div>)}
      </div>
      <span className="black-static">Black Friday Ledebut</span>
    </div>
    <BlackClock />
    <button className="black-toggle" type="button" aria-label={paused ? 'Retomar faixa' : 'Pausar faixa'} onClick={() => setPaused(!paused)}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        {paused ? <path d="M4 2l9 6-9 6z"/> : <path d="M3 2h3v12H3zM10 2h3v12h-3z"/>}
      </svg>
    </button>
  </aside>;
}

function TopBar({ progress, onBack, canBack }) {
  return <header className="quiz-header">
    <div className="quiz-nav">
      {canBack && <button type="button" className="quiz-back" onClick={onBack} aria-label="Voltar">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m14 5-7 7 7 7"/></svg>
      </button>}
      <img className="quiz-logo" src="public/logo_ledebut.svg" width="170" height="20" alt="Ledebut" />
    </div>
    {progress != null && <div className="quiz-progress" role="progressbar" aria-label="Progresso do quiz" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}>
      <span style={{width: progress + '%'}} />
    </div>}
  </header>;
}

function CurlIcon({ type }) {
  const paths = {
    crespo: 'M4 6q2-2 4 0t4 0t4 0t4 0M4 12q2-2 4 0t4 0t4 0t4 0M4 18q2-2 4 0t4 0t4 0t4 0',
    cacheado: 'M3 6q3-3 6 0t6 0t6 0M3 12q3-3 6 0t6 0t6 0M3 18q3-3 6 0t6 0t6 0',
    ondulado: 'M3 7q4-3 8 0t9 0M3 13q4-3 8 0t9 0M3 19q4-3 8 0t9 0',
    liso: 'M5 4v16M10 4v16M15 4v16M19 4v16',
  };
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path d={paths[type]} />
  </svg>;
}

Object.assign(window, { BlackCampaign, BlackRibbon, useBlackActive, TopBar, CurlIcon });

// Keep the URLs and sizes in sync with the route-specific preload in the page head.
function QuizPhoto({ src, alt, layout = 'funnel' }) {
  const { mobileSrcSet, mobileSizes, srcSet, sizes } = window.quizPhotoSources(src, layout);
  return <picture style={{ display: 'contents' }}>
    {mobileSrcSet && <source media="(max-width: 719px)" srcSet={mobileSrcSet} sizes={mobileSizes} />}
    <img src={src} srcSet={srcSet} sizes={sizes} alt={alt}
      width="1120" height="1120" decoding="async" fetchPriority="high" />
  </picture>;
}

window.QuizPhoto = QuizPhoto;
