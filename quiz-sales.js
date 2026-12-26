// Product amounts are stored in centavos so all quantities and savings agree.
const CACHOS_STORE_URL = 'https://ledebut.com.br/products/cachos-creme-de-pentear-1l-copy';
const CACHOS_CHECKOUT = 'https://seguro.ledebut.com.br/r/4VIS42E627';
const LIST_PRICE_CENTS = 11000;
const CACHOS_OFFERS = [
  { quantity: 1, total: 5999 },
  { quantity: 2, total: 10998 },
  { quantity: 3, total: 15897 },
];
const currencyBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = cents => currencyBRL.format(cents / 100);
const bottles = quantity => quantity === 1 ? '1 frasco' : quantity + ' frascos';
const lowestUnitPrice = CACHOS_OFFERS[2].total / CACHOS_OFFERS[2].quantity;

function SaleArrow() {
  return <span aria-hidden="true" className="sale-arrow">→</span>;
}

function OfferScreen({ onSeeSales }) {
  const active = useHolidayActive();
  React.useEffect(() => {
    trackMetaEventOnce('ledebut_quiz_complete_tracked', 'CompleteRegistration', {
      content_name: 'Quiz Cachos Ledebut', content_category: 'quiz', product: 'Cachos 1L',
    });
  }, []);

  return (
    <div className="sale-screen screen-enter">
      <TopBar progress={100} />
      <section className="sale-wrap sale-unlocked" aria-labelledby="unlocked-title">
        <div className="sale-unlocked-copy">
          <span className="sale-label">{active ? 'Oferta de Verão' : 'Seu resultado'}</span>
          <h1 id="unlocked-title">{active ? <>Mais Cachos. <em>Menos por litro.</em></> : 'Conheça o Creme Cachos 1 L.'}</h1>
          <p className="sale-intro">O Creme de Pentear Cachos 1 L ajuda a definir os fios e controlar o frizz na finalização.</p>
          {active && (
            <p className="sale-unit-promo">
              <strong>{money(lowestUnitPrice)} por frasco</strong>
              <span>a partir de 3 frascos de 1 litro</span>
            </p>
          )}
          <button type="button" className="sale-cta" data-choose-quantity="" onClick={onSeeSales}>
            {active ? 'Escolher minha quantidade' : 'Ver opções de compra'} <SaleArrow />
          </button>
          {active && <p className="sale-deadline">Até 15/01 às 23h59, horário de Brasília.</p>}
        </div>
        <div className="sale-demo">
          <video controls playsInline preload="none" poster="public/photo5-800.webp" src="public/video1.mp4" aria-label="Vídeo de apresentação do Creme Cachos 1 L" />
          <p>Conheça o Creme Cachos 1 L em vídeo.</p>
        </div>
      </section>
    </div>
  );
}

function QuantityOption({ offer, selected, onSelect }) {
  const { quantity, total } = offer;
  const id = 'qty-' + quantity;
  return (
    <label className={'sale-option' + (selected ? ' is-selected' : '')} htmlFor={id}>
      <input type="radio" id={id} name="quiz-quantity" value={quantity} checked={selected} onChange={onSelect} />
      <span className="sale-option-info">
        <strong>{bottles(quantity)}</strong>
        <span data-unit="">{money(total / quantity)} por frasco</span>
        <span className="sale-discount">{Math.round(100 * (1 - total / (LIST_PRICE_CENTS * quantity)))}% OFF{quantity === 3 && <span className="sale-best"> · Melhor preço</span>}</span>
      </span>
      <span className="sale-prices">
        <span className="sale-old">De <del>{money(LIST_PRICE_CENTS * quantity)}</del></span>
        <strong data-total="">{money(total)}</strong>
        <span className="sale-total-label">total</span>
      </span>
    </label>
  );
}

function RoutineVideo() {
  const video = React.useRef(null);
  const [showPoster, setShowPoster] = React.useState(() => !('IntersectionObserver' in window));
  React.useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShowPoster(true);
        observer.disconnect();
      }
    }, { rootMargin: '80px' });
    observer.observe(video.current);
    return () => observer.disconnect();
  }, []);
  return <video ref={video} controls playsInline preload="none" poster={showPoster ? 'public/photo6.webp' : undefined}
    src="public/video2.mp4" aria-label="Demonstração do Creme Cachos no cabelo" />;
}

function SalesPage({ onBack }) {
  const active = useHolidayActive();
  const [picked, setPicked] = React.useState(3);
  const offer = CACHOS_OFFERS.find(option => option.quantity === picked);
  const checkout = active ? appendTrackingParams(CACHOS_CHECKOUT + ':' + picked) : null;

  const trackCheckout = event => {
    // A suspended tab can outlive the countdown. Never start an expired offer.
    if (!remainingSeconds()) {
      event.preventDefault();
      window.location.assign(appendTrackingParams(CACHOS_STORE_URL));
      return;
    }
    trackMetaEvent('InitiateCheckout', {
      content_name: 'Cachos 1L',
      content_category: 'quiz',
      variant: picked + 'un',
      currency: 'BRL',
      value: offer.total / 100,
      num_items: picked,
    });
  };

  return (
    <div className="sale-screen screen-enter">
      <TopBar onBack={onBack} canBack />
      <div className="sale-wrap">
        <div className="sale-offer-layout">
          <header className="sale-hero">
            <QuizPhoto src="public/photo5.webp" layout="sales" alt="Creme Cachos de 1 litro nas mãos de uma mulher cacheada" />
            <div className="sale-hero-copy">
              <p className="sale-hero-category">Creme de pentear</p>
              <h1>Cachos 1 L</h1>
              <p>Definição e controle de frizz na sua finalização.</p>
            </div>
          </header>
          {active ? (
            <section className="sale-order" aria-labelledby="quantity-title" id="oferta-section">
              <div className="sale-campaign-line">
                <span className="sale-label">Oferta de Verão</span>
                <span>Até 15/01 às 23h59 (Brasília)</span>
              </div>
              <fieldset>
                <legend id="quantity-title">Escolha a quantidade</legend>
                <div className="sale-options">
                  {CACHOS_OFFERS.map(option => (
                    <QuantityOption key={option.quantity} offer={option}
                      selected={picked === option.quantity} onSelect={() => setPicked(option.quantity)} />
                  ))}
                </div>
              </fieldset>
              <p className="sale-savings" aria-live="polite">
                Você economiza <strong>{money(LIST_PRICE_CENTS * picked - offer.total)}</strong> com {bottles(picked)}.
              </p>
              <a className="sale-cta" data-checkout="" href={checkout} target="_blank" rel="noopener" onClick={trackCheckout}>
                Comprar {bottles(picked)} por {money(offer.total)} <SaleArrow />
              </a>
              <p className="sale-terms">Frete e formas de pagamento no checkout da Ledebut.</p>
            </section>
          ) : (
            <section className="sale-order sale-after" aria-labelledby="store-price-title">
              <h2 id="store-price-title">Consulte o preço de hoje</h2>
              <p>Veja as quantidades e condições disponíveis para o Creme Cachos 1 L na loja oficial Ledebut.</p>
              <a className="sale-cta" href={appendTrackingParams(CACHOS_STORE_URL)}>Ver preço na loja <SaleArrow /></a>
            </section>
          )}
        </div>
        <section className="sale-story" aria-labelledby="routine-title">
          <div className="sale-story-copy">
            <h2 id="routine-title">Cachos na rotina</h2>
            <p>Veja o creme no cabelo e conheça a experiência de quem já usou.</p>
            <figure className="sale-quote">
              <blockquote>“Que produto maravilhoso! Rende muito, tô usando sempre e a cada uso parece que meus cachos ficam ainda mais lindos. Amando!”</blockquote>
              <figcaption><img src="public/profile2.webp" alt="" loading="lazy" width="40" height="40" />Anna Guedes</figcaption>
            </figure>
            <details className="sale-more-quotes">
              <summary>Mais duas avaliações</summary>
              <figure className="sale-quote">
                <blockquote>“Eu nunca tinha usado um produto profissional, achava que seria super caro! Muito bom vocês liberarem direto da fábrica, estou apaixonada pelo produto.”</blockquote>
                <figcaption><img src="public/profile1.webp" alt="" loading="lazy" width="40" height="40" />Rafaela Oliveira</figcaption>
              </figure>
              <figure className="sale-quote">
                <blockquote>“Comprei na dúvida e foi a melhor escolha. Definição que dura 3 dias sem retoque. Já tô comprando o segundo!”</blockquote>
                <figcaption><img src="public/profile3.webp" alt="" loading="lazy" width="40" height="40" />Mariana Costa</figcaption>
              </figure>
            </details>
          </div>
          <RoutineVideo />
        </section>
        <section className="sale-help" aria-labelledby="sales-faq-title">
          <div>
            <h2 id="sales-faq-title">Dúvidas sobre a compra</h2>
            <a className="sale-support" href="https://wa.me/5571983143408?text=Oi%2C%20vim%20pelo%20quiz%20Cachos%20da%20Ledebut." target="_blank" rel="noopener">Falar com a Ledebut no WhatsApp <span aria-hidden="true">↗</span></a>
          </div>
          <div className="sale-questions">
            <details><summary>Para quais curvaturas o creme é indicado?</summary><p>Para cabelos ondulados, cacheados e crespos, das curvaturas 2A a 4C.</p></details>
            <details><summary>Como consultar o frete e o prazo?</summary><p>Informe o CEP no checkout para ver as opções de entrega e os valores disponíveis para o seu endereço.</p></details>
            <details><summary>Qual é a garantia?</summary><p>A garantia é de 7 dias. Para solicitar a devolução, entre em contato com a Ledebut.</p></details>
          </div>
        </section>
      </div>
    </div>
  );
}

Object.assign(window, { OfferScreen, SalesPage });
