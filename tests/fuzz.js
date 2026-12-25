const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
// Randomised stress test: after every action, if the reader is at the bottom, the newest message (system notes included) must be fully visible and not covered.
const {chromium}=require('playwright');
const FILE=process.argv[2]||APP;const SEEDS=+process.argv[3]||3;const STEPS=+process.argv[4]||40;
function rng(seed){let s=seed>>>0;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)}
const names=['Liam','Jealousy','Loneliness','Phone checking','Anger','Heartbreak','Hurt','Guilt','Joy','Perfectionist who never rests'];
const long='she\'ll never get back to where she was after everything. I know it, and I think she knows it based on the last communication we\'ve had. ';
(async()=>{const b=await chromium.launch();let total=0,viol=0;const report={};
 const state=p=>p.evaluate(()=>{const log=document.querySelector('#log');const msgs=[...log.querySelectorAll('.msg')];const last=msgs[msgs.length-1];if(!last)return null;
   const lr=log.getBoundingClientRect(),mr=last.getBoundingClientRect();const t=last.querySelector('.text')||last;const tr=t.getBoundingClientRect();
   const cx=tr.left+Math.min(tr.width/2,200),cy=tr.bottom-3;const hit=document.elementFromPoint(cx,cy);
   const comp=document.querySelector('.composer').getBoundingClientRect();
   return {turns:document.querySelector('#turns').className+'/'+document.querySelectorAll('#turns .turn').length,sh:log.scrollHeight,ch:log.clientHeight,scrollTop:Math.round(log.scrollTop),vp:innerWidth+'x'+innerHeight,hidden:Math.round(mr.bottom-lr.bottom),textBottom:Math.round(tr.bottom),logBottom:Math.round(lr.bottom),covered:hit?!last.contains(hit)&&!hit.contains(last):true,coveredBy:hit?(hit.id||hit.className||hit.tagName):'none',overlapComposer:Math.round(tr.bottom-comp.top)}});
 for(const theme of (process.env.THEMES||'Modern,Zen,Letters,MSN,AOL,SMS,IRC,Matrix').split(',')){
  for(const dpr of [1,2]){for(let seed=1;seed<=SEEDS;seed++){
   const r=rng(seed*7919+dpr);const ctx=await b.newContext({viewport:{width:r()<.3?390:1000+Math.floor(r()*200),height:520+Math.floor(r()*300)},deviceScaleFactor:dpr});if(process.env.LEGACY)await ctx.addInitScript(()=>{window.__legacyScroll=true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
   await p.goto(FILE);const n=2+Math.floor(r()*8);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const nm of names.slice(2,n)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(nm)}await p.click('#dlgOk');
   await p.click('#styleBtn');await p.locator('.scard',{hasText:theme}).first().click();await p.waitForTimeout(100);
   for(let k=0;k<6;k++){await p.fill('#input',long.repeat(1+Math.floor(r()*2))+k);await p.press('#input','Enter')}
   let atBottom=true;const trail=[];
   for(let step=0;step<STEPS;step++){
    const roll=r();let act='';
    try{
     if(roll<.22){const lines=1+Math.floor(r()*6);await p.fill('#input',Array.from({length:lines},(_,j)=>'typing line '+j).join('\n'));act=`type ${lines} lines`}
     else if(roll<.38){const c=await p.locator('.turn').count();await p.locator('.turn').nth(Math.floor(r()*c)).click();act='click chip'}
     else if(roll<.55){await p.fill('#input',long+step);await p.press('#input','Enter');atBottom=true;act='send'}
     else if(roll<.63){await p.mouse.move(400,200);await p.mouse.wheel(0,-(100+Math.floor(r()*600)));atBottom=false;act='scroll up'}
     else if(roll<.70){await p.mouse.move(400,200);await p.mouse.wheel(0,2000);await p.waitForTimeout(120);atBottom=await p.evaluate(()=>{const l=document.querySelector('#log');return document.documentElement.classList.contains('legacy-scroll')?Math.abs(l.scrollHeight-l.scrollTop-l.clientHeight)<4:Math.abs(l.scrollTop)<4});act='scroll down'}
     else if(roll<.78){await p.click('#moreMenu summary');await p.keyboard.press('Escape');act='more menu'}
     else if(roll<.84){const vp=p.viewportSize();await p.setViewportSize({width:vp.width,height:Math.max(420,vp.height+(r()<.5?-120:120))});act='resize height'}
     else if(roll<.89){await p.fill('#input','');act='clear box'}
     else if(roll<.92){await p.fill('#input','/next in 2h');await p.press('#input','Enter');await p.waitForTimeout(120);atBottom=await p.evaluate(()=>{const l=document.querySelector('#log');return document.documentElement.classList.contains('legacy-scroll')?Math.abs(l.scrollHeight-l.scrollTop-l.clientHeight)<4:Math.abs(l.scrollTop)<4});act='check-in bar'}
     else if(roll<.94){await p.fill('#input','/next off');await p.press('#input','Enter');await p.waitForTimeout(120);atBottom=await p.evaluate(()=>{const l=document.querySelector('#log');return document.documentElement.classList.contains('legacy-scroll')?Math.abs(l.scrollHeight-l.scrollTop-l.clientHeight)<4:Math.abs(l.scrollTop)<4});act='check-in off'}
     else if(roll<.97){const m=p.locator('#msgs .msg:not(.system)').last();await m.hover();await m.locator('.msg-more').click({timeout:2000});await p.locator('#msgMenu .mdel').click({timeout:2000});act='delete newest'}
     else {const m=p.locator('#msgs .msg:not(.system)').last();await m.hover();await m.locator('.msg-more').click({timeout:2000});const k=await p.locator('#msgMenu .mwho').count();await p.locator('#msgMenu .mwho').nth(Math.floor(r()*k)).click({timeout:2000});act='change speaker'}
    }catch(e){act='(skipped: '+e.message.split('\n')[0].slice(0,50)+')'}
    await p.waitForTimeout(90);trail.push(act+(atBottom?'':'(up)'));
    if(!atBottom)continue;
    // the reader is at the bottom (or just sent): newest message must be fully visible
    const s=await state(p);if(!s)continue;total++;
    const bad=s.hidden>1||s.covered||s.overlapComposer>1;
    if(bad){viol++;const key=`${theme}`;report[key]=(report[key]||0)+1;if(report[key]<=2)console.log(`VIOLATION ${theme} dpr${dpr} seed${seed} after "${act}": ${JSON.stringify(s)}\n   recent steps: ${trail.slice(-6).join(' > ')}`)}
   }
   if(errs.length)console.log('page errors',errs.slice(0,2));await ctx.close();}}}
 console.log(`\nchecks: ${total}, violations: ${viol}`);console.log('by theme:',JSON.stringify(report));await b.close();})();
