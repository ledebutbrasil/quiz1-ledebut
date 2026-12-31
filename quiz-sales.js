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

// The Yampi promotion applies to one unit of each extra, independently of the cream tier.
const CACHOS_EXTRAS = [
  {
    key: 'reparador', label: 'Reparador de Pontas', detail: 'Acabamento e brilho · 50 ml',
    handle: 'reparador-de-pontas-50ml-copy', variant: '48975996223775',
    checkout: 'G463TA6VX6', original: 4990, price: 3990, photo: 'public/complemento-reparador.png',
  },
  {
    key: 'mask', label: 'Mask Cachos', detail: 'Hidratação · 300 ml',
    handle: 'cachos-mask-300ml-copy', variant: '48975938191647',
    checkout: '8WHO7BEO5O', original: 3999, price: 3694, photo: 'public/complemento-mask.jpg',
  },
  {
    key: 'shampoo', label: 'Shampoo Cachos', detail: 'Limpeza suave · 300 ml',
    handle: 'cachos-shampoo-co-wash-300ml-copy', variant: '48975939043615',
    checkout: 'MV9JY0BNO2', original: 3999, price: 3694, photo: 'public/complemento-shampoo.png',
  },
];

// One public Storefront request. No visitor identifiers, checkout data or credentials.
const extraQuery = 'query QuizCachos @inContext(country:BR) {' + CACHOS_EXTRAS.map(extra =>
  extra.key + ':product(handle:"' + extra.handle + '"){availableForSale variants(first:1){nodes{id availableForSale price{amount currencyCode}}}}'
).join(' ') + '}';

function useCachosExtras(active) {
  const [state, setState] = React.useState({ choices: [], selected: [], removed: false, loading: true });
  React.useEffect(() => {
    if (!active) return;
    let controller, timer, lastCheck = 0;
    const refresh = async () => {
      if (Date.now() - lastCheck < 60000 || !remainingSeconds() || document.hidden) return;
      lastCheck = Date.now();
      controller = new AbortController();
      let choices = [];
      timer = setTimeout(() => controller.abort(), 4500);
      try {
        const response = await fetch('https://bddf99-3.myshopify.com/api/2026-10/graphql.json', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
          body: JSON.stringify({ query: extraQuery }), signal: controller.signal,
        });
        if (response.ok) {
          const { data } = await response.json();
          choices = CACHOS_EXTRAS.filter(extra => {
            const product = data?.[extra.key];
            const variant = product?.variants?.nodes?.[0];
            return product?.availableForSale && variant?.availableForSale &&
              variant.id === 'gid://shopify/ProductVariant/' + extra.variant &&
              variant.price?.currencyCode === 'BRL' && Math.round(Number(variant.price.amount) * 100) === extra.original;
          });
        }
      } catch { /* Leave the main purchase usable when the stock check fails. */ }
      finally { clearTimeout(timer); }
      if (closed) return;
      setState(previous => {
        const selected = previous.selected.filter(item => choices.includes(item));
        return { choices, selected, loading: false, removed: previous.removed || selected.length !== previous.selected.length };
      });
    };
    let closed = false;
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      closed = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [active]);
  const toggle = extra => setState(previous => ({
    choices: previous.choices,
    selected: previous.choices.filter(item => item === extra ? !previous.selected.includes(item) : previous.selected.includes(item)),
    removed: false,
  }));
  return { ...state, toggle };
}

// Fixed names only. No customer, order or campaign identifiers.
function quizExtraEvent(action, extra) {
  try {
    if (location.origin !== 'https://quiz.ledebut.com.br' || navigator.globalPrivacyControl ||
        navigator.doNotTrack === '1' || window.doNotTrack === '1' || typeof window.clarity !== 'function') return;
    if (extra && !CACHOS_EXTRAS.includes(extra)) return;
    window.clarity('event', 'quiz_1l_' + (extra ? 'extra_' + extra.key + '_' : '') + action);
  } catch { /* Analytics must never interrupt checkout. */ }
}

function ExtraOptions({ choices, selected, toggle }) {
  const field = React.useRef(null);
  const seen = React.useRef(new Set());
  React.useEffect(() => {
    if (!field.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const item = choices.find(x => x.key === entry.target.dataset.extra);
        if (!item || seen.current.has(item.key)) continue;
        if (!seen.current.size) quizExtraEvent('viu_adicionais');
        seen.current.add(item.key);
        quizExtraEvent('visto', item);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.5 });
    field.current.querySelectorAll('[data-extra]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [choices]);
  if (!choices.length) return null;
  return (
    <fieldset ref={field} className="sale-extras">
      <legend>Complete sua rotina <small>(opcional)</small></legend>
      <p>Com o Cachos 1 L, você paga menos em uma unidade de cada adicional.</p>
      {choices.map(extra => (
        <label data-extra={extra.key} key={extra.key} className={'sale-extra' + (selected.includes(extra) ? ' is-selected' : '')}>
          <input type="checkbox" name="extra" value={extra.key} checked={selected.includes(extra)}
            onChange={e => { quizExtraEvent(e.target.checked ? "incluido" : "retirado", extra); toggle(extra); }} />
          <img alt="" src={extra.photo} width="54" height="54" decoding="async" />
          <span className="sale-extra-name">
            <strong>{extra.label}</strong>
            <small>{extra.detail}</small>
          </span>
          <span className="sale-extra-price">
            <del>{money(extra.original)}</del>
            <strong>+ {money(extra.price)}</strong>
            <small>Poupe {money(extra.original - extra.price)}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function SaleArrow() {
  return <span aria-hidden="true" className="sale-arrow">→</span>;
}

function QuantityOption({ offer, selected, onSelect }) {
  const { quantity, total } = offer;
  const id = 'qty-' + quantity;
  return (
    <label className={'sale-option' + (quantity > 1 ? ' sale-multi' : '') + (selected ? ' is-selected' : '')} htmlFor={id}>
      <input type="radio" id={id} name="quiz-quantity" value={quantity} checked={selected} onChange={onSelect} />
      <span className="sale-option-info">
        <strong>{bottles(quantity)} {quantity === 3 && <span className="sale-best">Melhor preço</span>}</strong>
        <span data-unit=""><b>{money(total / quantity)}</b> por frasco</span>
        <span className="sale-discount">{Math.round(100 * (1 - total / (LIST_PRICE_CENTS * quantity)))}% OFF</span>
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

function ledPhotoClick(e){
  const root=e.currentTarget, dialog=root.querySelector('.ldp-full');
  if(!dialog)return;
  if(e.target.closest('.ldp-full button')||e.target===dialog){dialog.close();return;}
  const button=e.target.closest('.ldp-photo');
  if(!button)return;
  const img=button.querySelector('img').cloneNode(true);
  img.loading='eager';
  dialog.querySelector('.ldp-focus').replaceChildren(img,button.nextElementSibling.cloneNode(true));
  if(!dialog.open)dialog.showModal();
}

function mountStoryRails(root, onRange) {
  const abort = new AbortController();
  const listen = (node,type,fn,opts={}) => node.addEventListener(type,fn,{...opts,signal:abort.signal});
  const observers=[];
  for (const rail of root.querySelectorAll('.story-rail')) {
    const strip=rail.querySelector('.story-strip'), prev=rail.querySelector('.story-prev'), next=rail.querySelector('.story-next');
    const count=rail.querySelector('.story-count'), items=strip.children;
    if(items.length<2)continue;
    let expanded=false,drag=null,swallow=false;
    const pitch=()=>items[1].offsetLeft-items[0].offsetLeft || 1;
    const left=()=>Math.max(0,Math.round(strip.scrollLeft/pitch()));
    function render() {
      const first=left(), visible=Math.max(1,Math.round(strip.clientWidth/pitch())), last=Math.min(first+visible,items.length);
      const text=(visible>1 ? (first+1)+'–'+last : String(first+1))+' / '+items.length;
      if(count.textContent!==text)count.textContent=text;
      prev.disabled=strip.scrollLeft<=1;
      next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
      if(onRange && last>0 && expanded!==(last>3)) {
        expanded=last>3;
        onRange(strip.id,expanded);
      }
    }
    function go(index) {
      strip.scrollTo({left:Math.max(0,Math.min(items.length-1,index))*pitch(),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
    listen(prev,'click',()=>go(left()-1));
    listen(next,'click',()=>go(left()+1));
    listen(strip,'keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      const keys={ArrowRight:left()+1,ArrowLeft:left()-1,Home:0,End:items.length-1};
      if(!Object.hasOwn(keys,e.key))return;
      e.preventDefault();
      if(e.target!==strip)strip.focus({preventScroll:true});
      go(keys[e.key]);
    });
    listen(strip,'scroll',render,{passive:true});
    listen(strip,'dragstart',e=>e.preventDefault());
    listen(strip,'pointerdown',e=>{
      swallow=false;
      if(e.pointerType!=='mouse'||e.button!==0)return;
      drag={x:e.clientX,offset:strip.scrollLeft,id:e.pointerId};
    });
    listen(strip,'pointermove',e=>{
      if(!drag||e.pointerId!==drag.id||!e.buttons)return;
      const dx=e.clientX-drag.x;
      if(!swallow&&Math.abs(dx)<7)return;
      if(!swallow){
        strip.setPointerCapture(e.pointerId);
        strip.classList.add('is-panning');
        swallow=true;
      }
      strip.scrollLeft=drag.offset-dx;
    });
    function finish(e){
      if(!drag||drag.id!==e.pointerId)return;
      const d=drag;drag=null;
      if(!swallow)return;
      const delta=strip.scrollLeft-d.offset,step=pitch();
      const target=Math.abs(delta)>Math.min(48,step*.18)? Math.round(d.offset/step)+Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta)/step)):left();
      strip.classList.remove('is-panning');
      go(target);
    }
    listen(strip,'pointerup',finish);
    listen(strip,'pointercancel',finish);
    listen(strip,'lostpointercapture',finish);
    listen(strip,'click',e=>{if(swallow&&e.detail){e.preventDefault();e.stopPropagation();swallow=false;}},{capture:true});
    if(window.ResizeObserver){const o=new ResizeObserver(render);o.observe(strip);observers.push(o);}
    else listen(window,'resize',render);
    render();
  }
  return ()=>{abort.abort();observers.forEach(o=>o.disconnect());};
}

function SalesPage({ onBack }) {
  const storyRoot=React.useRef(null);
  React.useEffect(()=>mountStoryRails(storyRoot.current),[]);
  const active = useHolidayActive();
  const [picked, setPicked] = React.useState(1);
  const offer = CACHOS_OFFERS.find(option => option.quantity === picked);
  const upgrade = CACHOS_OFFERS.find(option => option.quantity === picked + 1);
  const bundleSavings = picked * CACHOS_OFFERS[0].total - offer.total;
  function choose(quantity) {
    setPicked(quantity);
    if (typeof window.clarity === 'function') window.clarity('event', 'quiz_quantity_' + quantity);
  }
  const { choices, selected, toggle, removed, loading } = useCachosExtras(active);
  const total = selected.reduce((sum, extra) => sum + extra.price, offer.total);
  const extraSavings = selected.reduce((sum, extra) => sum + extra.original - extra.price, 0);
  const extraCodes = selected.map(extra => ',' + extra.checkout + ':1').join('');
  const checkout = active ? appendTrackingParams(CACHOS_CHECKOUT + ':' + picked + extraCodes) : null;

  const trackCheckout = event => {
    // A suspended tab can outlive the countdown. Never start an expired offer.
    if (!remainingSeconds()) {
      event.preventDefault();
      window.location.assign(appendTrackingParams(CACHOS_STORE_URL));
      return;
    }
    quizExtraEvent(selected.length ? 'checkout_com_extra' : 'checkout_sem_extra');
    selected.forEach(item => quizExtraEvent('checkout', item));
    trackMetaEvent('InitiateCheckout', {
      content_name: 'Cachos 1L',
      content_category: 'quiz',
      variant: picked + 'un',
      currency: 'BRL',
      value: total / 100,
      num_items: picked + selected.length,
    });
  };

  return (
    <div className="sale-screen screen-enter">
      <TopBar onBack={onBack} canBack />
      <div className="sale-wrap" ref={storyRoot}>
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
                <div className={'sale-options' + (picked === 1 ? ' spotlight' : '')}>
                  {CACHOS_OFFERS.map(option => (
                    <QuantityOption key={option.quantity} offer={option}
                      selected={picked === option.quantity} onSelect={() => choose(option.quantity)} />
                  ))}
                </div>
              </fieldset>
              <div className="sale-compare" aria-live="polite">
                {upgrade ? <button key={picked} type="button" onClick={() => choose(upgrade.quantity)}>
                  Levar o {upgrade.quantity}º frasco por mais {money(upgrade.total - offer.total)} <span aria-hidden="true">→</span>
                </button> : <span>No trio, <strong>você poupa {money(bundleSavings)}</strong> em relação a 3 avulsos.</span>}
              </div>
              {loading ? <span className="sale-extra-loading" role="status">Conferindo os complementos disponíveis…</span> :
                <ExtraOptions choices={choices} selected={selected} toggle={toggle} />}
              <div className="sale-purchase">
                {removed && <p className="sale-change" role="status">Um adicional ficou indisponível. Confira o novo total.</p>}
                <div aria-live="polite" aria-atomic="true">
                  <p className="sale-savings">
                    <span>{bottles(picked)}{selected.length > 0 && (' + ' + selected.length + (selected.length === 1 ? ' adicional' : ' adicionais'))}</span>
                    <strong>Desconto de {money(LIST_PRICE_CENTS * picked - offer.total + extraSavings)}</strong>
                  </p>
                  <a className="sale-cta" data-checkout="" href={checkout} onClick={trackCheckout}>
                    <span>Comprar com desconto <span className="sale-cta-total">· {money(total)}</span></span>
                    <SaleArrow />
                  </a>
                </div>
              </div>
              <p className="sale-terms">
                <span><svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <rect x="4" y="10" width="16" height="12" rx="3" />
                  <path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2" />
                </svg>Compra segura</span> • <span>Consulte o frete antes de pagar.</span>
              </p>
            </section>
          ) : (
            <section className="sale-order sale-after" aria-labelledby="store-price-title">
              <h2 id="store-price-title">Consulte o preço de hoje</h2>
              <p>Veja as quantidades e condições disponíveis para o Creme Cachos 1 L na loja oficial Ledebut.</p>
              <a className="sale-cta" href={appendTrackingParams(CACHOS_STORE_URL)}>Ver preço na loja <SaleArrow /></a>
            </section>
          )}
        </div>
        <div className="ldproof" onClick={ledPhotoClick} aria-label="Avaliações com fotos do Cachos 1 L" role="region"><h2>Quem usou conta.</h2>
<div className="ldp-stats">
<a href="https://www.mercadolivre.com.br/creme-de-pentear-cachos-ativador-ledebut-1-litro/p/MLB66313525" target="_blank" rel="noopener noreferrer"><strong>Mercado Livre</strong><i aria-hidden="true">★</i>4,6 <small>2.233 avaliações ↗</small></a>
<a href="https://shopee.com.br/Creme-De-Pentear-Ativador-Cachos-Ledebut-1-Litro-i.1640180269.58256875176" target="_blank" rel="noopener noreferrer"><strong>Shopee</strong><i aria-hidden="true">★</i>4,9 <small>2,5 mil avaliações ↗</small></a>
</div>
<p className="ldp-caption">12 avaliações selecionadas do Cachos 1 L, com fotos de quem comprou. Notas consultadas em 31/12/2026.</p>
<div className="story-rail" role="region" aria-roledescription="carrossel" aria-label="Com fotos">
 <div className="story-toolbar"><div className="story-label">Com fotos</div><div className="story-nav"><span className="story-count" aria-live="polite" aria-atomic="true"></span><button type="button" className="story-prev" aria-controls="cachos-fotos" aria-label="Anterior · Com fotos"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 5L7 12L14 19"/></svg></button><button type="button" className="story-next" aria-controls="cachos-fotos" aria-label="Próxima · Com fotos"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 5L17 12L10 19"/></svg></button></div></div>
 <div className="story-strip" id="cachos-fotos" tabIndex="0" role="group" aria-label="Com fotos. Use as setas para navegar."><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Cachos avermelhados vistos de costas"><img alt="Cachos avermelhados vistos de costas" src="public/ld-cachos-foto-m13.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“Deixa meus cachos perfeitos, sem pesar, com movimento e um brilho sem igual. Amei e já comprei pela segunda vez.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação da Shopee — Cabelo longo com mechas visto de costas"><img alt="Cabelo longo com mechas visto de costas" src="public/ld-cachos-foto-s11.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Shopee</div><p>“Simplesmente amei!!! Entrega super rápida. Comprei novamente sem dúvidas”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Detalhe dos cachos castanhos com reflexos"><img alt="Detalhe dos cachos castanhos com reflexos" src="public/ld-cachos-foto-m10.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“a cremosidade e a consistência são ótimas e o meu cabelo absorveu muito bem.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação da Shopee — Creme Cachos ao lado da embalagem da entrega"><img alt="Creme Cachos ao lado da embalagem da entrega" src="public/ld-cachos-foto-s32.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Shopee</div><p>“amei o resultado nos meus cachos, não deixa pesado e nem duro e define muito bem”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Detalhe do comprimento e das pontas dos cachos"><img alt="Detalhe do comprimento e das pontas dos cachos" src="public/ld-cachos-foto-m4.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“ele não é duro e nem aguado, tem uma textura na medida, facilita o desembaraço.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação da Shopee — Frasco do creme Cachos fotografado sobre uma superfície clara"><img alt="Frasco do creme Cachos fotografado sobre uma superfície clara" src="public/ld-cachos-foto-s21.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Shopee</div><p>“O creme deixou os cabelos com um brilho natural.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Frasco do Cachos com válvula dosadora"><img alt="Frasco do Cachos com válvula dosadora" src="public/ld-cachos-foto-m25.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“Resultados: bom, inclusive o day after. Creme de pentear muito bom.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação da Shopee — Embalagem de 1 litro na mão de quem comprou"><img alt="Embalagem de 1 litro na mão de quem comprou" src="public/ld-cachos-foto-s41.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Shopee</div><p>“o creme não deixa o cabelo pesado nem oleoso”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Cachos escuros vistos de cima"><img alt="Cachos escuros vistos de cima" src="public/ld-cachos-foto-m19.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“hidrata e se espalha suavemente pelo seu cabelos. Aroma: o cheirinho bem suave , nao é dos melhores cheiro.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Creme Cachos sobre tecido claro"><img alt="Creme Cachos sobre tecido claro" src="public/ld-cachos-foto-m14.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“Eu amei esse creme gente só comprem deixou meus cabelos super cacheados e cheiroso gratidão ❤️ amei.”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação da Shopee — Frasco do Cachos sobre uma estampa floral"><img alt="Frasco do Cachos sobre uma estampa floral" src="public/ld-cachos-foto-s52.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Shopee</div><p>“Amei esse creme, fica muito bonito e natural, também é muito cheiroso, gostei muito, a entrega foi super rápida!!”</p></div>
</div><div className="ldp-tile">
<button type="button" className="ldp-photo" aria-label="Ampliar foto de avaliação do Mercado Livre — Foto frontal do frasco de creme de pentear"><img alt="Foto frontal do frasco de creme de pentear" src="public/ld-cachos-foto-m21.webp" loading="lazy" decoding="async" /></button>
<div className="ldp-copy"><div className="ldp-tag"><span role="img" aria-label="5 de 5 estrelas">★★★★★</span>Mercado Livre</div><p>“Produto cheiroso e deixa o cabelo macio e hidratado.”</p></div>
</div>
</div>
</div>
<dialog className="ldp-full" aria-label="Foto e avaliação"><button type="button" aria-label="Fechar foto">×</button><div className="ldp-focus"></div></dialog>
</div>
        <section className="sale-story" aria-labelledby="routine-title">
          <div className="sale-story-copy">
            <h2 id="routine-title">Cachos na rotina</h2>
            <p>Veja o creme no cabelo e conheça a experiência de quem já usou.</p>
            <div className="story-rail" role="region" aria-roledescription="carrossel" aria-label="Relatos">
 <div className="story-toolbar"><div className="story-label">Relatos</div><div className="story-nav"><span className="story-count" aria-live="polite" aria-atomic="true"></span><button type="button" className="story-prev" aria-controls="cachos-rotina" aria-label="Anterior · Relatos"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 5L7 12L14 19"/></svg></button><button type="button" className="story-next" aria-controls="cachos-rotina" aria-label="Próxima · Relatos"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 5L17 12L10 19"/></svg></button></div></div>
 <div className="story-strip" id="cachos-rotina" tabIndex="0" role="group" aria-label="Relatos. Use as setas para navegar."><figure className="sale-quote">
              <blockquote>“Que produto maravilhoso! Rende muito, tô usando sempre e a cada uso parece que meus cachos ficam ainda mais lindos. Amando!”</blockquote>
              <figcaption><img src="public/profile2.webp" alt="" loading="lazy" width="40" height="40" />Anna Guedes</figcaption>
            </figure>
            
              <figure className="sale-quote">
                <blockquote>“Eu nunca tinha usado um produto profissional, achava que seria super caro! Muito bom vocês liberarem direto da fábrica, estou apaixonada pelo produto.”</blockquote>
                <figcaption><img src="public/profile1.webp" alt="" loading="lazy" width="40" height="40" />Rafaela Oliveira</figcaption>
              </figure>
              <figure className="sale-quote">
                <blockquote>“Comprei na dúvida e foi a melhor escolha. Definição que dura 3 dias sem retoque. Já tô comprando o segundo!”</blockquote>
                <figcaption><img src="public/profile3.webp" alt="" loading="lazy" width="40" height="40" />Mariana Costa</figcaption>
              </figure>
            </div>
</div>
          </div>
          <div className="sale-videos">
            <RoutineVideo />
            <details>
              <summary>Conheça o Creme Cachos em vídeo</summary>
              <video controls playsInline preload="none" poster="public/photo5-800.webp" src="public/video1.mp4" aria-label="Apresentação do Creme Cachos 1 L" />
            </details>
          </div>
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

Object.assign(window, { SalesPage });
