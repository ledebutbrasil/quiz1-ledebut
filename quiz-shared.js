// All visitors see the same campaign deadline, including after a refresh.
const CHRISTMAS_START = Date.parse('2026-12-05T00:00:00-03:00');
const CHRISTMAS_END = Date.parse('2026-12-26T00:00:00-03:00');
const HolidayContext = React.createContext(false);
const HolidaySeconds = React.createContext(0);
const remainingSeconds = (now = Date.now()) => now < CHRISTMAS_START ? 0 : Math.max(0, Math.ceil((CHRISTMAS_END - now) / 1000));
const useHolidayActive = () => React.useContext(HolidayContext);

function HolidayCampaign({ children }) {
  const [sec, setSeconds] = React.useState(remainingSeconds);
  React.useEffect(() => {
    let timer;
    function tick() {
      clearTimeout(timer);
      const now = Date.now();
      setSeconds(remainingSeconds(now));
      if (now < CHRISTMAS_START) timer = setTimeout(tick, Math.min(CHRISTMAS_START - now, 60000));
      else if (now < CHRISTMAS_END) timer = setTimeout(tick, (CHRISTMAS_END - now) % 1000 || 1000);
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
  return <HolidayContext.Provider value={sec > 0}>
    <HolidaySeconds.Provider value={sec}>{children}</HolidaySeconds.Provider>
  </HolidayContext.Provider>;
}

function HolidayClock() {
  const sec = React.useContext(HolidaySeconds);
  const parts = [Math.floor(sec / 86400), Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60];
  const labels = ['dias', 'horas', 'min', 'seg'];
  const spoken = ['dia', 'hora', 'minuto', 'segundo'].map((unit, i) =>
    parts[i] + ' ' + unit + (parts[i] === 1 ? '' : 's')
  );
  return <span className="black-clock">
    <span className="black-clock-label" aria-hidden="true">Natal Ledebut<br />termina em</span>
    <time role="timer" aria-live="off" aria-label={'Tempo restante: ' + spoken.slice(0, 3).join(', ') + ' e ' + spoken[3]}>
      {parts.map((part, i) => <span className="black-unit" key={labels[i]} aria-hidden="true">
        <b>{String(part).padStart(2, '0')}</b>
        <small>{labels[i]}</small>
      </span>)}
    </time>
  </span>;
}

function HolidayRibbon({ step }) {
  if (!useHolidayActive()) return null;
  const unlocked = step === 'sales' || step === 'offer' || step === 'result';
  const message = unlocked ? 'Escolha sua quantidade de Creme Cachos 1 L' : 'Conclua o quiz e descubra a oferta de Natal';
  const messages = [message, 'Preços de Natal até 25/12'];
  return <aside className="black-ribbon" aria-label="Natal Ledebut">
    <span className="sr-only">A oferta termina no fim de 25 de dezembro, horário de Brasília.</span>
    <div className="black-window">
      <div className="black-track">
        {[0, 1].map(group => <div className="black-group" key={group} aria-hidden={group === 1 || undefined}>
          {messages.map((copy, i) => <div className="black-segment" key={i} aria-hidden={i > 0 || undefined}>
            <HolidayClock />
            <span className="black-item">{copy}</span>
          </div>)}
        </div>)}
      </div>
    </div>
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

Object.assign(window, { HolidayCampaign, HolidayRibbon, useHolidayActive, TopBar, CurlIcon });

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
