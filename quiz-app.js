// Main app: state machine for the quiz flow
const { useState: useStateA, useEffect: useEffectA } = React;

const STEPS = ['q1', 'q2', 'q3', 'q4', 'loading', 'result', 'sales'];

// Identify the bundle the visitor actually opened, even if a release changes mid-session.
const quizRelease = document.currentScript?.src?.match(/\/_releases\/([a-f0-9]{40})\/quiz-sales\.js$/);
if (quizRelease && typeof window.clarity === 'function') {
  window.clarity('set', 'quiz_version', quizRelease[1].slice(0, 12));
}

const TRACKING_STORAGE_KEY = 'ledebut_tracking_params';
let visitParams = window.location.search;

function saveTrackingParams() {
  const params = new URLSearchParams(window.location.search);
  if (!params.size) return;
  visitParams = params.toString();
  try {
    localStorage.setItem(TRACKING_STORAGE_KEY, visitParams);
  } catch {}
}

function getSavedTrackingParams() {
  if (window.location.search || visitParams) return new URLSearchParams(window.location.search || visitParams);
  try {
    return new URLSearchParams(localStorage.getItem(TRACKING_STORAGE_KEY) || '');
  } catch {
    return new URLSearchParams();
  }
}

function appendTrackingParams(url) {
  const target = new URL(url, window.location.href);
  const params = getSavedTrackingParams();

  params.forEach((value, key) => {
    if (!target.searchParams.has(key)) target.searchParams.set(key, value);
  });

  return target.toString();
}

function trackMetaEvent(eventName, params = {}, options = {}) {
  if (typeof window.fbq !== 'function') return;
  window.fbq('track', eventName, params, options);
}

function trackMetaEventOnce(storageKey, eventName, params = {}, options = {}) {
  try {
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, '1');
  } catch {}

  trackMetaEvent(eventName, params, options);
}

// One URL per screen, so Clarity (and the browser back/forward buttons) can
// tell each step of the quiz apart as its own page.
const STEP_PATHS = {
  q1: '/pergunta-1',
  q2: '/pergunta-2',
  q3: '/pergunta-3',
  q4: '/pergunta-4',
  loading: '/analisando',
  result: '/resultado',
  sales: '/comprar',
};
const PATH_STEPS = Object.fromEntries(Object.entries(STEP_PATHS).map(([k, v]) => [v, k]));

// Keep existing ad URLs and bookmarks valid without adding an artificial Back step.
PATH_STEPS['/'] = 'q1';
PATH_STEPS['/oferta'] = 'sales';
function currentQuizStep() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return Object.prototype.hasOwnProperty.call(PATH_STEPS, path) ? PATH_STEPS[path] : 'q1';
}

const STEP_TITLES = {
  q1: 'Pergunta 1 de 4 · Quiz Cachos',
  q2: 'Pergunta 2 de 4 · Quiz Cachos',
  q3: 'Pergunta 3 de 4 · Quiz Cachos',
  q4: 'Pergunta 4 de 4 · Quiz Cachos',
  loading: 'Analisando seu cabelo · Quiz Cachos',
  result: 'Seu resultado · Quiz Cachos',
  sales: 'Garanta seu Creme Cachos · Ledebut',
};

function App() {
  const [step, setStep] = useStateA(currentQuizStep);
  const [answers, setAnswers] = useStateA(() => {
    if (step !== 'q1') {
      try {
        const saved = JSON.parse(localStorage.getItem('ledebut-quiz') || '{}');
        if (saved?.answers && typeof saved.answers === 'object') return saved.answers;
      } catch {}
    }
    return {};
  });
  const pendingAdvance = React.useRef(null);
  const priorStep = React.useRef(step);

  useEffectA(() => { saveTrackingParams(); }, []);
  useEffectA(() => () => {
    clearTimeout(pendingAdvance.current);
    pendingAdvance.current = null;
  }, [step]);
  useEffectA(() => {
    try { localStorage.setItem('ledebut-quiz', JSON.stringify({ step, answers })); } catch {}
  }, [step, answers]);

  // Keep the URL (and Clarity's page tracking) in sync with the current screen.
  useEffectA(() => {
    const path = STEP_PATHS[step] || '/';
    if (currentQuizStep() !== step) {
      if (currentQuizStep() === 'loading' && step === 'result') {
        // Back from the result returns to the last question, bypassing the transient screen.
        window.history.replaceState({ step, from: window.history.state?.from }, '', path);
      } else {
        window.history.pushState({ step, from: currentQuizStep() }, '', path);
      }
    }
    document.title = STEP_TITLES[step] || STEP_TITLES.q1;
    if (typeof window.clarity === 'function') {
      window.clarity('set', 'quiz_step', step);
    }
  }, [step]);

  // Support the browser's back/forward buttons.
  useEffectA(() => {
    const onPopState = () => {
      setStep(currentQuizStep());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll to top on step change
  useEffectA(() => {
    if (priorStep.current !== step) {
      const heading = document.querySelector('#root h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      priorStep.current = step;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [step]);

  const setAnswer = (k, v) => {
    if (pendingAdvance.current !== null) return;
    setAnswers(a => ({ ...a, [k]: v }));
    const nextStep = STEPS[STEPS.indexOf(step) + 1];
    // Start the chosen screen's photo during the selection feedback/loading transition.
    window.preloadQuizPhoto(STEP_PATHS[nextStep === 'loading' ? 'result' : nextStep]);
    pendingAdvance.current = setTimeout(() => setStep(nextStep), 220);
  };

  function openOffer() {
    if (pendingAdvance.current !== null) return;
    const completed = step === 'result' && ['curvatura', 'espessura', 'frequencia', 'incomodo'].every(k => answers[k]);
    if (completed) {
      trackMetaEventOnce('ledebut_quiz_complete_tracked', 'CompleteRegistration', {
        content_name: 'Quiz Cachos Ledebut', content_category: 'quiz', product: 'Cachos 1L',
      });
    }
    if (typeof window.clarity === 'function') {
      window.clarity('event', completed ? 'quiz_offer_after_result' : 'quiz_offer_shortcut');
      window.clarity('set', 'quiz_offer_from', step);
    }
    window.preloadQuizPhoto(STEP_PATHS.sales);
    setStep('sales');
  }

  const prev = () => {
    const from = window.history.state?.from;
    const previous = step === 'sales'
      ? (['q1', 'q2', 'q3', 'q4', 'result'].includes(from) ? from : 'q1')
      : STEPS[STEPS.indexOf(step) - 1];
    if (!previous) return;
    if (window.history.state?.from === previous) window.history.back();
    else setStep(previous);
  };

  function renderScreen() {
    if (step === 'q1') return (
      <QuestionScreen
        progress={25}
        subtitle="Receba sua dica de finalização em 4 perguntas."
        onOffer={openOffer}
        eyebrow="Pergunta 1 de 4"
        title="Como é o seu cabelo?"
        imgLabel="mulheres com cabelos cacheados, crespos e ondulados"
        imgSrc="public/photo4.webp"
        value={answers.curvatura}
        onPick={(v) => setAnswer('curvatura', v)}
        options={[
          { value: '4', label: 'Crespo', sub: '4A — 4C', icon: <CurlIcon type="crespo" /> },
          { value: '3', label: 'Cacheado', sub: '3A — 3C', icon: <CurlIcon type="cacheado" /> },
          { value: '2', label: 'Ondulado', sub: '2A — 2C', icon: <CurlIcon type="ondulado" /> },
          { value: '1', label: 'Liso', sub: '1A — 1C', icon: <CurlIcon type="liso" /> },
        ]}
        allowSkip
      />
    );

    if (step === 'q2') return (
      <QuestionScreen
        progress={50}
        onBack={prev}
        onOffer={openOffer}
        eyebrow="Pergunta 2 de 4"
        title="Seu fio é mais fino ou mais grosso?"
        imgLabel="close em cabelo cacheado com uma mão segurando uma mecha"
        imgSrc="public/photo2.webp"
        value={answers.espessura}
        onPick={(v) => setAnswer('espessura', v)}
        options={[
          { value: 'fino', label: 'Fino', sub: 'pesa fácil com produto' },
          { value: 'medio', label: 'Médio', sub: 'se dá bem com cremes leves' },
          { value: 'grosso', label: 'Grosso', sub: 'costuma precisar de mais creme' },
        ]}
      />
    );

    if (step === 'q3') return (
      <QuestionScreen
        progress={75}
        onBack={prev}
        onOffer={openOffer}
        eyebrow="Pergunta 3 de 4"
        title="Quantas vezes por semana você lava o cabelo?"
        subtitle="Pense em uma semana típica da sua rotina."
        imgLabel="mulher lavando o cabelo no banho"
        imgSrc="public/photo3.webp"
        value={answers.frequencia}
        onPick={(v) => setAnswer('frequencia', v)}
        options={[
          { value: 'todos', label: 'Todos os dias' },
          { value: '3-mais', label: 'De 4 a 6 vezes por semana' },
          { value: '3-menos', label: 'Até 3 vezes por semana' },
        ]}
      />
    );

    if (step === 'q4') return (
      <QuestionScreen
        progress={100}
        onBack={prev}
        onOffer={openOffer}
        eyebrow="Pergunta 4 de 4"
        title="O que você quer melhorar?"
        imgLabel="Mulher tocando os cabelos cacheados"
        imgSrc="public/photo7.webp"
        value={answers.incomodo}
        onPick={(v) => setAnswer('incomodo', v)}
        options={[
          { value: 'frizz', label: 'Frizz', sub: 'cabelo arrepiado, sem controle' },
          { value: 'ressecado', label: 'Ressecado', sub: 'fios duros, sem brilho' },
          { value: 'sem-definicao', label: 'Sem definição', sub: 'cacho murcho, perde forma' },
          { value: 'tudo-isso', label: 'Tudo isso', sub: 'um pouco de cada coisa' },
        ]}
      />
    );

    if (step === 'loading') return <LoadingScreen onDone={() => setStep('result')} />;
    if (step === 'result')  return <ResultScreen answers={answers} onBack={prev} onContinue={openOffer} />;
    if (step === 'sales')   return <SalesPage onBack={prev} />;

    return null;
  }

  return <>
    <HolidayRibbon step={step} />
    {renderScreen()}
  </>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<HolidayCampaign><App /></HolidayCampaign>);
