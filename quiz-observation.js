// Isolated measurement, production quiz only. No writes to the funnel, pixel, URL or attribution store.
(function observeQuizEntry() {
  'use strict';
  const cutoff = 1798055785000; // 2026-12-23 16:56:25, America/Bahia (exclusive)
  const arrival = Date.now();
  if (arrival >= cutoff || window.top !== window || location.origin !== 'https://quiz.ledebut.com.br'
      || !window.crypto?.getRandomValues || !window.fetch) return;

  // Snapshot the entry query before the SPA changes the URL. Never replay saved attribution.
  let query = location.search;
  const key = 'ld_obs_d22';
  const endpoint = 'https://api.ledebut.com.br/medicao/led-20261222';
  const expire = Math.min(arrival + 3600000, cutoff);
  let sid = null, last = '', permissionLoaded = false, total = 0, generation = 0;
  let timer, currentClick = '', latestConsent = null, scanned = 0, stopped = false;

  function cookie(name) {
    const prefix = name + '=';
    const pair = document.cookie.split(/;\s*/).find(s => s.startsWith(prefix));
    if (!pair) return '';
    try { return decodeURIComponent(pair.slice(prefix.length)); } catch { return ''; }
  }

  function marketing() {
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') return false;
    const layer = window.dataLayer || [];
    for (; scanned < layer.length; scanned++) {
      const item = layer[scanned];
      if (item?.[0] !== 'consent' || !['default', 'update'].includes(item[1])) continue;
      const choice = item[2] || {};
      if (choice.ad_user_data === 'denied' || choice.ad_storage === 'denied') latestConsent = false;
      else if (item[1] === 'update' && choice.ad_user_data === 'granted' && choice.ad_storage === 'granted') latestConsent = true;
    }
    if (latestConsent === false) return false;
    const match = /^([yn])\.(\d{13})$/.exec(cookie('ld_mkt_d22'));
    const inherited = match && +match[2] > Date.now() && +match[2] <= Math.min(cutoff, Date.now() + 3600000)
      ? match[1] === 'y' : null;
    if (inherited === false) return false;
    const api = window.Shopify?.customerPrivacy;
    const direct = api?.currentVisitorConsent?.()?.marketing;
    if (direct === 'no' || direct === false || api?.marketingAllowed?.() === false) return false;
    if ((direct === 'yes' || direct === true) && api?.marketingAllowed?.() === true) return true;
    if (inherited === true || latestConsent === true) return true;
    return null;
  }

  function request(payload) {
    if (Date.now() >= cutoff) return;
    const version = ++generation;
    const retry = () => { if (generation === version) last = ''; };
    window.fetch(endpoint, {
      method: 'POST', mode: 'cors', cache: 'no-store', credentials: 'omit',
      keepalive: true, redirect: 'error', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload)
    }).then(res => { if (res.status !== 204) retry(); }, retry);
  }

  function stop() {
    stopped = true;
    window.clearInterval(timer);
    query = currentClick = last = '';
    document.removeEventListener('visitorConsentCollected', observe);
    document.removeEventListener('visibilitychange', observe);
    window.removeEventListener('pagehide', observe);
    window.removeEventListener('pageshow', observe);
  }

  function observe() {
    try {
      if (stopped) return;
      if (Date.now() >= expire) return stop();
      const allowed = marketing();
      if (allowed !== true) {
        if (sid) {
          request({ sid, revoke: true });
          try { sessionStorage.removeItem(key); } catch {}
          sid = null;
          query = currentClick = last = '';
        }
        if (allowed === false) query = '';
        if (allowed === null && !permissionLoaded && !window.Shopify && /(?:^|;\s*)_tracking_consent=/.test(document.cookie)) {
          permissionLoaded = true;
          const api = document.createElement('script');
          api.async = true;
          api.referrerPolicy = 'no-referrer';
          api.src = 'https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js';
          api.onload = observe;
          document.head.appendChild(api);
        }
        return;
      }
      if (!sid) {
        const entry = new URLSearchParams(query).get('fbclid') || '';
        query = '';
        if (/^[A-Za-z0-9_-]{10,500}$/.test(entry) && Date.now() - arrival < 1800000) currentClick = entry;
        let prior;
        try { prior = JSON.parse(sessionStorage.getItem(key)); } catch {}
        if (prior && /^[a-f0-9]{32}$/.test(prior.id) && prior.exp > Date.now() && prior.exp <= expire && !currentClick) {
          sid = prior.id;
        } else {
          sid = Array.from(window.crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join('');
          try { sessionStorage.setItem(key, JSON.stringify({id: sid, exp: expire})); } catch {}
        }
      }
      let fbc = cookie('_fbc');
      if (currentClick && fbc.split('.').slice(3).join('.') !== currentClick) fbc = 'fb.1.' + arrival + '.' + currentClick;
      const payload = {sid, consent: true, fbp: cookie('_fbp').slice(0,600), fbc: fbc.slice(0,600), click: !!currentClick, refs: {}};
      const next = JSON.stringify(payload);
      if (next === last || total >= 12) return;
      last = next;
      total++;
      request(payload);
    } catch { /* Failure of the observer must never interrupt a purchase. */ }
  }
  try {
    document.addEventListener('visitorConsentCollected', observe);
    document.addEventListener('visibilitychange', observe);
    window.addEventListener('pagehide', observe);
    window.addEventListener('pageshow', observe);
    timer = window.setInterval(observe, 4000);
    observe();
  } catch { /* The quiz runs independently. */ }
}());
