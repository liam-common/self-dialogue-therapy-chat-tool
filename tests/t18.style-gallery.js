const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/';
(async()=>{const b=await chromium.launch();const errs=[],reqs=[];const U=APP;let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};
 const ctx=await b.newContext({viewport:{width:1000,height:760}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('request',r=>{if(!/^(file|blob|data|about):/.test(r.url()))reqs.push(r.url())});
 await p.goto(U);
 let i=p.locator('#peopleList input');await i.nth(0).fill('Liam');await i.nth(1).fill('Anger');await p.click('#dlgOk');
 await p.fill('#input','Anger, how are you?');await p.press('#input','Enter');
 const t0=Date.now();await p.click('#styleBtn');await p.waitForSelector('.scard');
 const info=await p.evaluate(()=>({cards:document.querySelectorAll('.scard').length,iframes:document.querySelectorAll('iframe').length,loaded:[...document.querySelectorAll('.sview img')].every(i=>i.complete&&i.naturalWidth>0),nodes:document.getElementsByTagName('*').length}));
 console.log('open took',Date.now()-t0,'ms',JSON.stringify(info));
 check('8 cards',info.cards===8);check('no iframes',info.iframes===0);check('all images loaded',info.loaded);
 await p.screenshot({path:S+'h-desktop.png'});
 // repeated open/close: no growth
 const base=await p.evaluate(()=>document.getElementsByTagName('*').length);await p.keyboard.press('Escape');
 for(let k=0;k<40;k++){await p.evaluate(()=>document.querySelector('#styleBtn').click());await p.waitForTimeout(15);await p.keyboard.press('Escape');}
 const after=await p.evaluate(()=>document.getElementsByTagName('*').length);const heap=await p.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):-1);
 console.log('DOM nodes closed: before',base-0,'after 40 cycles',after,'| JS heap MB',heap);check('DOM stable after 40 open/close cycles',after<=base+5);
 // switching + keyboard + conversation
 await p.click('#styleBtn');await p.locator('.scard',{hasText:'AOL'}).click();check('switch',await p.evaluate(()=>document.body.className)==='t-aol');check('conversation intact',await p.locator('.msg:not(.system)').count()===1);
 await p.fill('#input','/style');await p.press('#input','Enter');check('/style',await p.evaluate(()=>document.querySelector('#styleDlg').open));await p.keyboard.press('Escape');
 // first-run path
 const fp=await (await b.newContext({viewport:{width:1000,height:760}})).newPage();await fp.goto(U);await fp.click('#dlgStyle');await fp.waitForSelector('.scard');await fp.locator('.scard',{hasText:'Zen'}).click();check('first-run pick',await fp.evaluate(()=>document.body.className)==='t-zen');
 // dark
 const dp=await (await b.newContext({viewport:{width:1000,height:760},colorScheme:'dark'})).newPage();await dp.goto(U);let j=dp.locator('#peopleList input');await j.nth(0).fill('A');await j.nth(1).fill('B');await dp.click('#dlgOk');await dp.click('#styleBtn');await dp.waitForTimeout(300);await dp.screenshot({path:S+'h-dark.png'});
 // mobile
 const mp=await (await b.newContext({viewport:{width:390,height:760},hasTouch:true,isMobile:true})).newPage();mp.on('pageerror',e=>errs.push(e.message));await mp.goto(U);let k=mp.locator('#peopleList input');await k.nth(0).fill('A');await k.nth(1).fill('B');await mp.click('#dlgOk');
 await mp.click('#styleBtn');await mp.waitForTimeout(300);await mp.screenshot({path:S+'h-mobile.png'});check('mobile no h-scroll',await mp.evaluate(()=>document.documentElement.scrollWidth)<=390);
 await mp.locator('.scard',{hasText:'SMS'}).tap();check('mobile tap',await mp.evaluate(()=>document.body.className)==='t-sms');
 console.log(`${ok} passed, ${bad} failed | external requests: ${JSON.stringify(reqs)} | errors: ${JSON.stringify(errs)}`);await b.close();})();
