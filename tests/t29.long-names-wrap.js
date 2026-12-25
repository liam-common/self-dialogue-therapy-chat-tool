const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/w-';
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const names=['Liam','Jealousy','Health Worries','Career Difficulties','Loneliness','Phone checking','Anger','Perfectionist who never rests at all','Heartbreak','Hurt'];
 const mk=async(o={})=>{const c=await b.newContext({viewport:{width:1000,height:760},...o});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));return p};
 const setup=async(p)=>{await p.goto(U);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}await p.click('#dlgOk')};
 const p=await mk();await setup(p);
 const cut=()=>p.evaluate(()=>{const bad=[];document.querySelectorAll('.rname,.tname,.title').forEach(e=>{if(e.offsetParent===null)return;const cs=getComputedStyle(e);if(cs.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1)bad.push(e.textContent);if(e.scrollWidth>e.clientWidth+2&&cs.overflow!=='visible'&&cs.overflowX!=='visible')bad.push('clipped:'+e.textContent)});return bad});
 for(const t of ['Modern','Zen','Letters','MSN','AOL','SMS','IRC','Matrix']){await p.click('#styleBtn');await p.locator('.scard',{hasText:t}).first().click();await p.waitForTimeout(120);
  const r=await p.evaluate(()=>{const ru=[...document.querySelectorAll('.rname')].filter(e=>e.offsetParent);const full=ru.every(e=>{const r=document.createRange();r.selectNodeContents(e);return Math.round(r.getBoundingClientRect().width)<=e.clientWidth+1});return {rosterShown:ru.length,full}});
  const c=await cut();check(`${t}: nothing is cut off with "…" or clipped (${c.length?c.join('|'):'ok'})`,c.length===0);
  if(r.rosterShown)check(`${t}: all ${r.rosterShown} names in the people list are shown in full`,r.full);
  if(['Matrix','IRC','AOL','MSN','Modern'].includes(t))await p.screenshot({path:S+t+'.png'});}
 // the person speaking keeps a long name in full (wrapping if needed)
 await p.locator('.turn',{hasText:'Perfectionist'}).click();const act=await p.evaluate(()=>{const e=document.querySelector('.turn.on .tname');return {text:e.textContent,wraps:e.getBoundingClientRect().height>e.parentElement.getBoundingClientRect().height*0.3,cut:e.scrollWidth>e.clientWidth+1}});check('a long speaker name is never cut',!act.cut);
 // IRC name column wraps too
 await p.click('#styleBtn');await p.locator('.scard',{hasText:'IRC'}).first().click();await p.fill('#input','hello there');await p.press('#input','Enter');
 const irc=await p.evaluate(()=>{const e=[...document.querySelectorAll('.msg .nick')].pop();return {t:e.textContent,cut:e.scrollWidth>e.clientWidth+1,lines:Math.round(e.getBoundingClientRect().height/parseFloat(getComputedStyle(e).lineHeight))}});console.log('IRC nick:',JSON.stringify(irc));check('IRC: long name wraps instead of being cut',!irc.cut);
 await p.screenshot({path:S+'IRC-chat.png'});
 // title on a phone
 const m=await mk({viewport:{width:390,height:760},hasTouch:true,isMobile:true});await setup(m);check('phone: no sideways scroll',await m.evaluate(()=>document.documentElement.scrollWidth)<=390);await m.screenshot({path:S+'mobile.png'});
 console.log(`${ok} passed, ${bad} failed | errors ${JSON.stringify(errs)}`);await b.close();})();
