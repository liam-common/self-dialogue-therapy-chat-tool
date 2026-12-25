const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/g-';
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const names=['Liam','Jealousy','Loneliness','Phone checking','Anger','Heartbreak','Hurt','Guilt','Joy'];
 const long='she\'ll never get back to where she was after everything. I know it, and I think she knows it based on the last communication we\'ve had. ';
 const gap=p=>p.evaluate(()=>{const log=document.querySelector('#log');const last=[...log.querySelectorAll('.msg')].pop();const lb=log.getBoundingClientRect().bottom,mb=last.getBoundingClientRect().bottom;return {hiddenPx:Math.round(mb-lb),fromBottom:Math.round(lb-mb)<0?0:Math.round(lb-mb)-Math.round(parseFloat(getComputedStyle(document.querySelector('#msgs')).paddingBottom)||0)-Math.round(parseFloat(getComputedStyle(last).marginBottom)||0)}});
 for(const theme of ['Matrix','Modern','Zen','Letters','AOL','SMS','IRC','MSN']){
  const p=await (await b.newContext({viewport:{width:1100,height:640}})).newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(U);
  const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}await p.click('#dlgOk');
  await p.click('#styleBtn');await p.locator('.scard',{hasText:theme}).first().click();await p.waitForTimeout(150);
  // enough long messages to need scrolling; the speaker with the longest name makes the bar wrap to two rows
  for(let k=0;k<8;k++){await p.fill('#input',long+k);await p.press('#input','Enter')}
  await p.waitForTimeout(150);const before=await gap(p);
  const cls0=await p.evaluate(()=>document.querySelector('#turns').className);
  await p.locator('.turn',{hasText:'Phone checking'}).click();await p.waitForTimeout(200);
  const cls1=await p.evaluate(()=>document.querySelector('#turns').className);const h1=await p.evaluate(()=>document.querySelector('.composer').offsetHeight);
  await p.fill('#input','line one\nline two\nline three\nline four');await p.waitForTimeout(200);const typing=await gap(p);
  const after=await gap(p);
  check(`${theme}: last line stays visible after the bar changes height (bar: ${cls0||'full'} -> ${cls1||'full'}, composer ${h1}px)`,after.hiddenPx<=1&&after.fromBottom<=40);
  check(`${theme}: and while typing a multi-line message`,typing.hiddenPx<=1&&typing.fromBottom<=40);
  if(theme==='Matrix')await p.screenshot({path:S+'matrix.png'});
  await p.context().close();}
 console.log(`${ok} passed, ${bad} failed | errors ${JSON.stringify(errs)}`);await b.close();})();
