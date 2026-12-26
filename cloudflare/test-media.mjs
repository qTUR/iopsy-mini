// Three real browsers with fake cameras against `npx wrangler dev --var ADMIN_PASSWORD:test123`. Needs a Chromium at CHROME (default /tmp/chromium).
// On a machine without a GPU the first check can time out while the room is still drawing.
import { chromium, devices } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/tmp/chromium', headless: true, args: ['--no-sandbox','--no-proxy-server','--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--auto-select-desktop-capture-source=Entire screen','--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns'] });
const T=Date.now(),L=(...a)=>console.log(((Date.now()-T)/1000).toFixed(1),...a); const w=(ms)=>new Promise(r=>setTimeout(r,ms));
const mk=async(n,g,a,o)=>{const c=await b.newContext({viewport:{width:640,height:660},permissions:['microphone','camera'],...o});await c.addInitScript(()=>{window.requestAnimationFrame=(cb)=>setTimeout(()=>cb(performance.now()),1500);});const p=await c.newPage();p.setDefaultTimeout(12000);p.on('console',m=>{if(/mesh/.test(m.text()))L(n,'LOG',m.text().slice(0,200))});await p.goto('http://localhost:8787/'+(a.code?'?code='+a.code:''));await p.fill('input',n);await p.evaluate((g)=>document.querySelectorAll('.gcard')[g-1].click(),g);if(a.pw){await p.evaluate(()=>document.querySelectorAll('.mode button')[1].click());await p.fill('input[type=password]',a.pw)}await p.evaluate(()=>document.querySelector('.go').click());await p.waitForFunction(()=>__store.getState().phase==='in',null,{polling:100});return p};
const until=async(p,fn,arg,ms=9000)=>{const e=Date.now()+ms;while(Date.now()<e){if(await p.evaluate(fn,arg).catch(()=>0))return true;await w(100)}return false};
let bad=0;const ok=(c,m)=>{L(c?'PASS':'FAIL',m);if(!c)bad++};
const click=(p,t)=>until(p,(t)=>{const e=document.querySelector(`[data-t=${t}]`);e?.click();return !!e},t);const idOf=(p)=>p.evaluate(()=>__store.getState().myId);
const inv=async(p)=>{const old=await p.evaluate(()=>__store.getState().invite);await until(p,()=>{const e=document.querySelector('.invite>button');e?.click();return !!e});await until(p,(o)=>__store.getState().invite&&__store.getState().invite!==o,old);return p.evaluate(()=>__store.getState().invite)};
const linked=(p,n)=>until(p,(n)=>[...__mesh().values()].filter(x=>x.pc.connectionState==='connected').length===n,n);
const heard=async(p,i)=>{const f=()=>p.evaluate(async(i)=>{const r=await __mesh().get(i)?.pc.getTransceivers()[0].receiver.getStats();let n=0,e=0;r?.forEach(s=>{if(s.type==='inbound-rtp'){n=s.bytesReceived;e=s.totalAudioEnergy||0}});return [n,e]},i);const x=await f();await w(1200);const y=await f();return y[0]>x[0]&&y[1]>x[1]};
const vids=(k,n)=>[(a)=>[...document.querySelectorAll(`.tile[data-kind=${a[0]}] video`)].filter(v=>v.videoWidth>0&&!v.paused).length>=a[1],[k,n]];
const A=await mk('Host',2,{pw:'test123'});await click(A,'cam');await click(A,'mic');ok(await until(A,()=>__store.getState().media.cam&&__store.getState().media.mic),'host turns on camera and mic alone');
const {defaultBrowserType,...px}=devices['Pixel 7'];const B=await mk('Guest',1,{code:await inv(A)},px);const [ia,ib]=[await idOf(A),await idOf(B)];
ok(await linked(B,1)&&await linked(A,1),'phone linked to host');ok(await until(B,...vids('cam',1)),'late joiner sees the camera that was already on');ok(await heard(B,ia),'late joiner hears the host');
await click(B,'mic');await click(B,'cam');ok(await heard(A,ib),'host hears the phone');ok(await until(A,...vids('cam',2)),'host sees both cameras');
ok(await until(A,(i)=>__store.getState().media.speaking[i],ib),'speaking ring works');
const C=await mk('Third',2,{code:await inv(A)});const ic=await idOf(C);ok(await linked(C,2)&&await linked(A,2)&&await linked(B,2),'three people all linked');ok(await until(C,...vids('cam',2)),'third sees both cameras');
await click(A,'screen');ok(await until(C,...vids('screen',1))&&await until(B,...vids('screen',1)),'both see the shared screen');
await click(A,'screen');await click(A,'cam');ok(await until(B,()=>!document.querySelector('.tile[data-kind=screen]')&&document.querySelectorAll('.tile[data-kind=cam]').length===1),'tiles go away when switched off');
await click(A,'cam');ok(await until(B,...vids('cam',2)),'camera comes back');
await click(B,'mic');ok(await until(A,(i)=>__store.getState().media.micOn[i]===false,ib),'mute shows');
await B.evaluate(()=>{const p=[...__mesh().values()][0];p.pc.onconnectionstatechange&&0});
await C.close();ok(await until(A,()=>__mesh().size===1&&Object.keys(__store.getState().players).length===2),'leaving cleans up');
L(bad?bad+' FAILED':'ALL PASS');await b.close();
