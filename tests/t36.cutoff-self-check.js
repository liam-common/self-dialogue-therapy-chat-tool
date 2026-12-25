const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
// Canary test: pretend the engine claims native bottom-anchoring but doesn't (CSS forced back to a normal column).
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};
 const long='she\'ll never get back to where she was after everything. I know it, and I think she knows it based on the last communication we\'ve had. ';
 for(const broken of [false,true]){
  const ctx=await b.newContext({viewport:{width:1000,height:640}});
  if(broken)await ctx.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='#log{flex-direction:column !important}';document.head.append(s)})});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(APP);
  const i=p.locator('#peopleList input');await i.nth(0).fill('Liam');await i.nth(1).fill('Anger');await p.click('#dlgOk');
  for(let k=0;k<8;k++){await p.fill('#input',long+k);await p.press('#input','Enter');await p.waitForTimeout(60)}
  await p.waitForTimeout(200);
  const r=await p.evaluate(()=>{const l=document.querySelector('#log');const last=[...l.querySelectorAll('.msg')].pop();return {fallback:document.documentElement.classList.contains('legacy-scroll'),hidden:Math.round(last.getBoundingClientRect().bottom-l.getBoundingClientRect().bottom)}});
  console.log(broken?'engine that does NOT anchor natively ->':'normal engine                           ->',JSON.stringify(r));
  check(broken?'broken engine: page switched itself to the fallback':'normal engine: stays on native anchoring',broken?r.fallback:!r.fallback);
  check(broken?'broken engine: newest message still fully visible':'normal engine: newest message fully visible',r.hidden<=1);
  await p.fill('#input','1\n2\n3\n4\n5\n6');await p.waitForTimeout(250);const r2=await p.evaluate(()=>{const l=document.querySelector('#log');const last=[...l.querySelectorAll('.msg')].pop();return Math.round(last.getBoundingClientRect().bottom-l.getBoundingClientRect().bottom)});
  check((broken?'broken':'normal')+' engine: still visible after the message box grows',r2<=1);check('no page errors',errs.length===0);await ctx.close();}
 console.log(`${ok} passed, ${bad} failed`);await b.close();})();
