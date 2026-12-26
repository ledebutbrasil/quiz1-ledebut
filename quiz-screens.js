// Entry, four questions, and the result of the curl-care quiz.
function WelcomeScreen({ onStart }) {
  const active = useHolidayActive();
  return (
    <div className="funnel-screen welcome-screen">
      <TopBar />
      <main className="funnel-wrap funnel-welcome">
        <div className="funnel-intro">
          <p className="funnel-kicker">{active ? 'Verão Ledebut' : 'Quiz de cachos'}</p>
          <h1 tabIndex="-1">O que seus cachos <em>pedem hoje?</em></h1>
          <p className="funnel-lead">
            Responda a <strong>4 perguntas</strong> sobre seus fios e sua rotina.
            {active
              ? <> No final, veja sua dica de finalização e a <strong>oferta de Verão</strong> do Creme Cachos 1 L.</>
              : <> No final, veja uma dica de finalização e conheça o Creme Cachos 1 L.</>}
          </p>
          <button type="button" className="btn-primary funnel-cta" onClick={onStart}>
            Começar o quiz <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="funnel-cover">
          <img src="public/verao-cachos.webp" width="1983" height="793" fetchPriority="high"
            alt="Modelo cacheada com o Creme Cachos 1 L, babosa, coco e girassol" />
        </div>
      </main>
    </div>
  );
}

function QuestionScreen({ progress, onBack, eyebrow, title, subtitle, imgLabel, imgSrc, options, value, onPick, allowSkip }) {
  return (
    <div className="funnel-screen">
      <TopBar progress={progress} onBack={onBack} canBack={!!onBack} />
      <main className="funnel-wrap funnel-question">
        <div className="funnel-q-heading">
          <p className="funnel-kicker">{eyebrow}</p>
          <h1 tabIndex="-1">{title}</h1>
          {subtitle && <p className="funnel-lead">{subtitle}</p>}
        </div>
        {imgSrc && <div className="funnel-q-photo">
          <QuizPhoto src={imgSrc} alt={imgLabel} />
        </div>}
        <div className="funnel-answers" role="group" aria-label="Escolha uma resposta para avançar">
          {options.map(opt => (
            <button
              key={opt.value} type="button"
              className={'card-option funnel-choice' + (value === opt.value ? ' selected' : '')}
              aria-pressed={value === opt.value} onClick={() => onPick(opt.value)}
            >
              {opt.icon && <span className="funnel-curl" aria-hidden="true">{opt.icon}</span>}
              <span className="funnel-choice-label">
                <strong>{opt.label}</strong>
                {opt.sub && <small>{opt.sub}</small>}
              </span>
              <span className="funnel-choice-marker" aria-hidden="true" />
            </button>
          ))}
          {allowSkip && <button type="button" className="funnel-skip" onClick={() => onPick('nao-sei')}>
            Não sei identificar a minha curvatura
          </button>}
        </div>
      </main>
    </div>
  );
}

function LoadingScreen({ onDone }) {
  React.useEffect(() => {
    const transition = window.setTimeout(onDone, 650);
    return () => window.clearTimeout(transition);
  }, [onDone]);

  return (
    <div className="funnel-screen">
      <TopBar progress={100} />
      <main className="funnel-wrap funnel-loading" role="status">
        <p className="funnel-kicker">Quiz de cachos</p>
        <h1 tabIndex="-1">Preparando seu resultado…</h1>
      </main>
    </div>
  );
}

const CURL_PROFILES = { '4': 'Crespo', '3': 'Cacheado', '2': 'Ondulado', '1': 'Liso' };
const STRAND_PROFILES = { fino: 'Fino', medio: 'Médio', grosso: 'Grosso' };
const WASH_PROFILES = { todos: 'Todos os dias', '3-mais': '4 a 6 vezes por semana', '3-menos': 'Até 3 vezes por semana' };
const CARE_TIPS = {
  frizz: ['Seu foco é controlar o frizz.', 'Distribua o creme em mechas úmidas. Depois de modelar, deixe os fios secarem antes de soltar as mechas.'],
  ressecado: ['Seu foco é a maciez.', 'Comece pelas pontas e espalhe o creme pelo comprimento ainda úmido. Acrescente um pouco mais só onde sentir necessidade.'],
  'sem-definicao': ['Seu foco é a definição.', 'Separe o cabelo úmido em mechas e distribua o creme por igual. Amasse as pontas de baixo para cima para ajudar a formar os cachos.'],
  'tudo-isso': ['Você busca maciez e definição.', 'Distribua o creme aos poucos, do comprimento às pontas. Modele as mechas ainda úmidas e espere secar para soltá-las.'],
};

function ResultScreen({ answers, onContinue }) {
  const active = useHolidayActive();
  const profile = [
    ['Curvatura', CURL_PROFILES[answers.curvatura]],
    ['Espessura', STRAND_PROFILES[answers.espessura]],
    ['Lavagens', WASH_PROFILES[answers.frequencia]],
  ].filter(([, text]) => text);
  const [headline, tip] = CARE_TIPS[answers.incomodo] || [
    'Uma dica para sua rotina.', 'Com os fios úmidos, espalhe uma pequena quantidade de creme nas mãos e distribua pelo comprimento e pelas pontas.',
  ];
  const straightHair = answers.curvatura === '1';
  return (
    <div className="funnel-screen">
      <TopBar progress={100} />
      <main className="funnel-wrap funnel-result">
        <div className="funnel-result-content">
          <p className="funnel-kicker">Seu resultado</p>
          <h1 tabIndex="-1">{headline}</h1>
          <p className="funnel-lead">{straightHair
            ? 'Você indicou que seu cabelo é liso. O Creme Cachos foi pensado para ondas, cachos e crespos. Se for usá-lo, comece com uma pequena quantidade nas pontas.'
            : tip}</p>
          {profile.length > 0 && <dl className="funnel-profile" aria-label="Suas respostas">
            {profile.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
          </dl>}
          <button type="button" className="btn-primary funnel-cta" onClick={onContinue}>
            {active ? 'Ver minha oferta de Verão' : 'Conhecer o Creme Cachos'} <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="funnel-result-photo">
          <QuizPhoto src="public/photo5.webp" alt="Mulher de cabelo crespo com o Creme Cachos 1 L" />
        </div>
      </main>
    </div>
  );
}

Object.assign(window, { WelcomeScreen, QuestionScreen, LoadingScreen, ResultScreen });
