// Offline checks: node --test deploy/observation.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const code = fs.readFileSync(require.resolve('../quiz-observation.js'), 'utf8');
const end = 1798055785000, time = end-120000;
const granted = 'ld_mkt_d22=y.' + end;
const query = '?fbclid=TestOnlyClick123&other=not-a-signal';
function run({ cookie='', search='', gpc=false, now=time, origin='https://quiz.ledebut.com.br', fail=false }={}) {
  const events={}, sent=[], storage=new Map(), scripts=[], clock={ t:now };
  const listeners={ addEventListener:(k,fn)=>events[k]=fn, removeEventListener:k=>delete events[k] };
  const document={...listeners,cookie,head:{appendChild:s=>scripts.push(s)},createElement:()=>({})};
  const window={...listeners,crypto:crypto.webcrypto,dataLayer:[],setInterval(fn){events.tick=fn;},clearInterval(){},
    fetch(url,settings) {
      if(fail) throw new Error('offline');
      sent.push({url,settings,payload:JSON.parse(settings.body)});
      return Promise.resolve({status:204});
    }};
  window.top=window;
  const location={origin,search};
  const ctx={window,document,location,navigator:{globalPrivacyControl:gpc},URLSearchParams,Date:{now:()=>clock.t},
    localStorage:{getItem(){throw Error('saved query must not be read');}},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}};
  vm.runInNewContext(code,ctx);
  return {document,location,events,sent,storage,window,scripts,clock};
}
test('unknown, expired, malformed, denied, GPC and non-production visitors send nothing',()=>{
  for(const cfg of [{},{cookie:'_fbp=fb.1.1666000000000.123456;_fbc=fb.1.1666000000000.ExampleOnly'},
    {cookie:'ld_mkt_d22=y.invalid'},{cookie:'ld_mkt_d22=y.'+(time-1)},{cookie:'ld_mkt_d22=n.'+end},
    {cookie:granted,gpc:true},{cookie:granted,now:end},{cookie:granted,origin:'https://example.com'}]){
    const s=run({...cfg,search:query});
    assert.equal(s.sent.length,0);
    assert.equal(s.storage.size,0);
  }
});
test('only direct clicks plus cookies, late cookie available, no request on unchanged state',()=>{
  const s=run({cookie:granted,search:query});
  assert.equal(s.sent.length,1);
  const {settings,url,payload}=s.sent[0];
  assert.equal(url,'https://api.ledebut.com.br/medicao/led-20261222');
  assert.equal(settings.referrerPolicy,'no-referrer');
  assert.equal(settings.credentials,'omit');
  assert.equal(payload.click,true);
  assert.equal(payload.fbc,'fb.1.'+time+'.TestOnlyClick123');
  assert.equal(settings.body.includes('not-a-signal'),false);
  assert.deepEqual(payload.refs,{});
  s.location.search='';
  s.events.tick();assert.equal(s.sent.length,1);
  s.document.cookie+='; _fbp=fb.1.'+time+'.1234567';
  s.events.tick();assert.equal(s.sent.length,2);
  assert.equal(s.sent[1].payload.sid,payload.sid);
  assert.equal(s.sent[1].payload.fbp,'fb.1.'+time+'.1234567');
  s.events.pagehide();assert.equal(s.sent.length,2);
});
test('does not refresh an existing matching cookie or revive a stored query',()=>{
  const fc='fb.1.'+(time-1000)+'.TestOnlyClick123';
  const s=run({cookie:granted+'; _fbc='+fc,search:query});
  assert.equal(s.sent[0].payload.fbc,fc);
  const clean=run({cookie:granted});
  assert.equal(clean.sent[0].payload.click,false);assert.equal(clean.sent[0].payload.fbc,'');
});
test('permission after route change reads initial query and revocation purges the session',()=>{
  const s=run({search:query,cookie:'_tracking_consent=fixture'});
  assert.equal(s.scripts.length,1);
  s.location.search='';
  s.window.Shopify={customerPrivacy:{currentVisitorConsent:()=>({marketing:'yes'}),marketingAllowed:()=>true}};
  s.scripts[0].onload();
  assert.equal(s.sent[0].payload.click,true);
  s.window.dataLayer.push(['consent','update',{ad_storage:'denied'}]);s.events.tick();
  assert.deepEqual(s.sent[1].payload,{sid:s.sent[0].payload.sid,revoke:true});
  assert.equal(s.storage.size,0);
});
test('deadline and offline failures never interrupt navigation',()=>{
  const s=run({cookie:granted});
  s.clock.t=end;s.events.tick();
  assert.equal(s.sent.length,1);assert.equal(s.events.pagehide,undefined);
  const offline=run({cookie:granted,fail:true});
  assert.doesNotThrow(()=>offline.events.pagehide());
});
