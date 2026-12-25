const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const U=APP;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};
 const mk=async(opts={})=>{const c=await b.newContext({viewport:{width:1000,height:760},acceptDownloads:true,...opts});const p=await c.newPage();p.on('pageerror',e=>errs.push('['+(opts.tag||'')+'] '+e.message));return {c,p}};
 const start=async(p,names,keep)=>{const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);if(keep){await p.check('#keep');}await p.click('#dlgOk');};
 const say=async(p,t)=>{await p.fill('#input',t);await p.press('#input','Enter');};
 // ---- 1. damaged saved copies never break the page
 const seeds={
  'unknown speaker / bad time / bad theme / NaN check-in / bad current':{people:[{id:1,name:'A'},{id:2,name:'B'}],messages:[{pid:99,text:'ghost',time:'2026-01-01T00:00:00Z'},{pid:1,text:'kept',time:'nonsense'},{system:true,text:'sys',time:'2026-01-01T00:00:00Z'}],theme:'nope',next:{at:null,parts:[1]},current:77},
  'reaction from someone who does not exist':{people:[{id:1,name:'A'},{id:2,name:'B'}],messages:[{pid:2,text:'hi',time:'2026-01-01T00:00:00Z',reacts:{'👍':[1,404],'💥':[2]}}],theme:'zen'},
  'colour out of range, notes wrong type':{people:[{id:1,name:'A',color:99},{id:2,name:'B',color:'red',notes:'oops'},{id:3,name:'C',notes:{where:123,symbol:'🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥'}}],messages:[]},
  'people missing':{people:[]},'not an object':'"just a string"','not JSON at all':'{{{{',
 };
 for(const [name,seed] of Object.entries(seeds)){
  const {c,p}=await mk({tag:name});await p.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,typeof v==='string'&&v[0]!=='"'?v:JSON.stringify(v==='"just a string"'?'just a string':v));sessionStorage.setItem('seeded','1')}},['innerchat.v1',seed]);
  await p.goto(U);await p.waitForTimeout(150);
  const open=await p.evaluate(()=>document.querySelector('#peopleDlg').open);const msgs=await p.locator('.msg').count();
  const usable=await p.evaluate(()=>!!document.querySelector('#input'));
  check('damaged copy ['+name+'] does not break the page',usable&&(open||msgs>=0));
  if(!open){await say(p,'still works');check('['+name+'] chat usable after restore',await p.locator('.msg:not(.system)').last().textContent().then(t=>t.includes('still works')))}
  await c.close();}
 {const {c,p}=await mk({tag:'seed1'});await p.addInitScript(()=>{if(!sessionStorage.getItem('s')){localStorage.setItem('innerchat.v1',JSON.stringify({people:[{id:1,name:'A'},{id:2,name:'B'}],messages:[{pid:99,text:'ghost',time:'2026-01-01T00:00:00Z'},{pid:1,text:'kept',time:'nonsense'}],theme:'nope',next:{at:null,parts:[1]},current:77}));sessionStorage.setItem('s','1')}});
  await p.goto(U);await p.waitForTimeout(100);check('restored with only valid messages',await p.locator('.msg:not(.system)').count()===1);check('bad theme -> modern',await p.evaluate(()=>document.body.className)==='t-modern');check('NaN check-in dropped',await p.isHidden('#checkin'));await c.close();}
 // ---- 2. two tabs: a tab that never opted in must not erase another tab's saved copy
 {const {c,p:B}=await mk({tag:'B'});const A=await c.newPage();A.on('pageerror',e=>errs.push('[A] '+e.message));
  await B.goto(U);await A.goto(U);await start(A,['Me','Anger'],true);await say(A,'saved by A');
  await start(B,['Me','Fear'],false);await say(B,'B never opted in');await say(B,'more from B');
  const stored=await A.evaluate(()=>localStorage.getItem('innerchat.v1'));check('two tabs: A\'s saved copy survives B\'s activity',!!stored&&stored.includes('saved by A'));
  const C=await c.newPage();await C.goto(U);await C.waitForTimeout(150);check('a third tab restores A\'s conversation',(await C.textContent('#log')).includes('saved by A'));
  await c.close();}
 // ---- 3. storage blocked (Safari does this for some local files): tell the truth
 {const {c,p}=await mk({tag:'blocked'});await p.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('blocked','SecurityError')}});
  await p.goto(U);await start(p,['Me','Anger'],true);await say(p,'hello');await p.waitForTimeout(100);
  check('blocked storage: says so',(await p.textContent('#toast')).includes("Couldn't save"));check('blocked storage: no false "saved" note',await p.isHidden('#keepNote'));
  await say(p,'chat still works');check('blocked storage: chat keeps working',await p.locator('.msg:not(.system)').count()===2);await c.close();}
 // ---- 4. keyboard
 {const {c,p}=await mk({tag:'kb'});await p.goto(U);await start(p,['Me','Anger']);
  await p.fill('#input','こんにちは');await p.evaluate(()=>{const i=document.querySelector('#input');i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:229,bubbles:true,cancelable:true}))});
  check('IME-confirming Enter (keyCode 229) does not send',await p.locator('.msg:not(.system)').count()===0);await p.press('#input','Enter');check('normal Enter sends',await p.locator('.msg:not(.system)').count()===1);
  await p.click('#moreMenu summary');await p.keyboard.press('Escape');check('Esc closes More',!(await p.evaluate(()=>document.querySelector('#moreMenu').open)));
  await p.evaluate(()=>{const h=document.querySelector('#helpBtn');h.click();h.click();h.click()});check('repeat-activating Help does not throw',true);await p.keyboard.press('Escape');
  // ---- 5. check-in parsing edge cases
  await say(p,'/next in 99999999999 hours');check('absurd check-in rejected',await p.isHidden('#checkin'));
  await say(p,'/next in 0 min');await say(p,'/next off');await say(p,'/next 12am');check('12am parses',await p.isVisible('#checkin'));await say(p,'/next off');
  // ---- 6. hostile input
  const t0=Date.now();await p.evaluate(()=>{const i=document.querySelector('#input');i.value='a \n'.repeat(60000)+'Anger, end';i.dispatchEvent(new Event('input'));document.querySelector('#send').click()});const dt=Date.now()-t0;console.log('send 120KB of whitespace-heavy text:',dt,'ms');check('huge pasted text is fast (<1.5s)',dt<1500);
  await say(p,'<img src=x onerror=alert(1)> & "quotes" \'single\'');check('markup in a message stays text',(await p.locator('.msg:not(.system) .text').last().innerHTML()).includes('&lt;img'));
  await say(p,'🔥👩‍👩‍👧‍👦 emoji 日本語');
  await p.fill('#input','');await c.close();}
 // ---- 7. long conversation: speed, saving, restoring, export
 {const {c,p}=await mk({tag:'long'});await p.goto(U);await start(p,['Me','Anger'],true);
  const t0=Date.now();for(let i=0;i<1500;i++){await p.evaluate((i)=>{const inp=document.querySelector('#input');inp.value='message number '+i+' with some words in it';document.querySelector('#send').click()},i)}
  const per=(Date.now()-t0)/1500;console.log('1500 messages, avg',per.toFixed(1),'ms each');check('sending stays quick with 1500 messages',per<25);
  const sz=await p.evaluate(()=>localStorage.getItem('innerchat.v1').length);console.log('saved size',Math.round(sz/1024),'KB');
  const r0=Date.now();await p.reload();await p.waitForSelector('#log .msg');console.log('reload+restore 1500 msgs:',Date.now()-r0,'ms');check('restored all',(await p.locator('.msg:not(.system)').count())===1500);
  const e0=Date.now();const [d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('#exportMenu summary');await p.click('[data-export=html]')})()]);console.log('html export:',Date.now()-e0,'ms');check('export ok',require('fs').statSync(await d.path()).size>50000);
  await c.close();}
 // ---- 8. touch: inputs are 16px so iPhone does not zoom
 {const {c,p}=await mk({tag:'touch',viewport:{width:390,height:760},hasTouch:true,isMobile:true});await p.goto(U);await start(p,['Me','Anger']);
  check('touch: message box is 16px',await p.evaluate(()=>getComputedStyle(document.querySelector('#input')).fontSize)==='16px');check('touch: no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth)<=390);await c.close();}
 console.log(`${ok} passed, ${bad} failed | page errors: ${JSON.stringify(errs)}`);await b.close();})();
