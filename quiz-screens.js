// One tap to the same prices whether the visitor takes the quiz or skips it.
function OfferShortcut({ onOffer, first }) {
  const active = useHolidayActive();
  if (!first) return (
    <button type="button" className="funnel-skip funnel-short-link" data-skip-offer="" onClick={onOffer}>
      {active ? 'Ir direto à oferta' : 'Ver o Creme Cachos 1 L'} <span aria-hidden="true">→</span>
    </button>
  );
  return (
    <button type="button" className="funnel-shortcut" data-skip-offer="" onClick={onOffer}>
      <img width="52" height="52" src="public/product.webp" alt="" />
      <span className="funnel-short-product">
        <strong>Creme Cachos 1 L</strong>
        {active ? <span><del>{money(LIST_PRICE_CENTS)}</del> <b>{money(CACHOS_OFFERS[0].total)}</b></span>
          : <span>Conheça o produto</span>}
      </span>
      <span className="funnel-short-go">{active ? 'Ir à oferta' : 'Ver produto'} <span aria-hidden="true">→</span></span>
    </button>
  );
}

function QuestionScreen({ progress, onBack, eyebrow, title, subtitle, imgLabel, imgSrc, options, value, onPick, allowSkip, onOffer }) {
  return (
    <div className="funnel-screen">
      <TopBar progress={progress} onBack={onBack} canBack={!!onBack} />
      <main className={'funnel-wrap funnel-question' + (allowSkip ? ' funnel-first' : '')}>
        <div className="funnel-q-heading">
          <p className="funnel-kicker">{eyebrow}</p>
          <h1 tabIndex="-1">{title}</h1>
          {subtitle && <p className="funnel-lead">{subtitle}</p>}
        </div>
        {imgSrc && <div className="funnel-q-photo">
          <QuizPhoto src={imgSrc} alt={imgLabel} />
        </div>}
        <div className="funnel-answers" role="group" aria-label="Escolha uma resposta para avançar">
          <div className="funnel-choice-list">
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
          </div>
          {allowSkip && <button type="button" className="funnel-skip" onClick={() => onPick('nao-sei')}>
            Não sei identificar minha curvatura
          </button>}
          <OfferShortcut first={allowSkip} onOffer={onOffer} />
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
  frizz: ['Seu foco é controlar o frizz.', 'Depois de aplicar o creme, deslize os dedos pelos fios úmidos e espere secar antes de soltar as mechas.'],
  ressecado: ['Seu foco é a maciez.', 'Com os fios ainda úmidos, deslize as mãos até as pontas. Reforce a aplicação só nas áreas que ficarem ásperas.'],
  'sem-definicao': ['Seu foco é a definição.', 'Amasse as pontas de baixo para cima com as mãos em concha para dar forma às mechas úmidas.'],
  'tudo-isso': ['Você busca maciez e definição.', 'Modele as mechas ainda úmidas e espere secar para soltá-las.'],
};

function ResultScreen({ answers, onContinue, onBack }) {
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
  const routine = answers.espessura === 'fino' || answers.curvatura === '2'
    ? 'Comece com pouco creme, só no comprimento e nas pontas, para manter a leveza.'
    : answers.espessura === 'grosso' || answers.curvatura === '4'
      ? 'Divida o cabelo em mechas menores para espalhar o creme por igual.'
      : 'Aplique aos poucos e ajuste a quantidade de acordo com o comprimento dos fios.';
  const routineTip = answers.frequencia === '3-menos'
    ? 'Entre lavagens, umedeça só as mechas que perderam a forma antes de reaplicar.'
    : 'A cada lavagem, retire o excesso de água sem esfregar os fios.';
  return (
    <div className="funnel-screen">
      <TopBar progress={100} canBack onBack={onBack} />
      <main className="funnel-wrap funnel-result">
        <div className="funnel-result-content">
          <p className="funnel-kicker">Seu resultado</p>
          <h1 tabIndex="-1">{straightHair ? "Leveza para seus fios." : headline}</h1>
          <p className="funnel-lead">{straightHair
            ? 'Você indicou que seu cabelo é liso. O Creme Cachos foi pensado para ondas, cachos e crespos. Se for usá-lo, comece com uma pequena quantidade nas pontas.'
            : tip}</p>
          {!straightHair && <p className="funnel-advice"><strong>Na sua rotina</strong> {routine} {routineTip}</p>}
          {profile.length > 0 && <dl className="funnel-profile" aria-label="Suas respostas">
            {profile.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
          </dl>}
          <div className="result-offer">
            <strong>Creme de Pentear Cachos 1 L</strong>
            {active && <span><del>{money(LIST_PRICE_CENTS)}</del> <b>{money(CACHOS_OFFERS[0].total)}</b></span>}
          </div>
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

Object.assign(window, { QuestionScreen, LoadingScreen, ResultScreen });
