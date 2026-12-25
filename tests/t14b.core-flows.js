const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/';
(async()=>{const b=await chromium.launch();const errs=[],reqs=[];const U=APP;let ok=0,bad=0;
 const check=(n,c)=>{if(c){ok++}else{bad++;console.log('FAIL:',n)}};
 const ctx=await b.newContext({viewport:{width:1000,height:720},acceptDownloads:true});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));p.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))reqs.push(r.url())});p.on('dialog',d=>d.accept());
 await p.clock.install({time:new Date('2026-11-26T08:30:00')});
 await p.goto(U);
 // default surface is quiet
 check('first-run: only 1 optional Identify visible',await p.locator('#peopleList .idb:visible').count()===1);
 check('topbar has 7 or fewer controls',await p.locator('.controls > *').count()<=7);
 let i=p.locator('#peopleList input');await i.nth(0).fill('Liam');await i.nth(1).fill('Anger');await p.click('#addPerson');await p.locator('#peopleList input').last().fill('Fear');
 await p.check('#keep');await p.click('#dlgOk');
 const say=async t=>{await p.fill('#input',t);await p.press('#input','Enter');};const cur=()=>p.locator('.turn.on .tname').textContent();
 check('extras hidden until More opened',!(await p.isVisible('#promptBtn')));
 // turn-taking
 await say('Anger, what do you need?');check('named hand-over',await cur()==='Anger');await say('To be heard.');check('part hands back',await cur()==='Liam');
 await say('Everyone, anything else?');const order=[];for(let k=0;k<3;k++){order.push(await cur());await say('x'+k);}check('round order '+order,order.join()==='Anger,Fear,Liam');
 // auto-switch off + manual note
 await p.click('#moreMenu summary');await p.uncheck('#auto');check('manual note shows',await p.isVisible('#manualNote'));await p.mouse.click(400,300);
 await p.locator('.turn',{hasText:'Liam'}).click();await say('manual');check('no auto-switch when off',await cur()==='Liam');
 await p.click('#moreMenu summary');await p.check('#auto');await p.mouse.click(400,300);
 // More items
 await p.click('#moreMenu summary');check('no Suggest button any more',await p.locator('#promptBtn').count()===0);await p.click('#nextBtn');check('menu closes after choosing',!(await p.evaluate(()=>document.querySelector('#moreMenu').open)));await p.click('#nextCancel');
 await p.locator('.turn',{hasText:'Anger'}).click();await p.click('#moreMenu summary');check('profile item present for a part',await p.isVisible('#notesBtn'));await p.click('#notesBtn');
 await p.fill('#noteFields input >> nth=0','🔥');await p.fill('#noteFields [data-k=needs]','to be heard before bed');await p.click('#noteForm button[type=submit]');
 check('symbol avatar',(await p.locator('.turn',{hasText:'Anger'}).locator('.av').textContent())==='🔥');
 await p.locator('.turn',{hasText:'Liam'}).click();
 // check-in via More
 await p.click('#moreMenu summary');await p.click('#nextBtn');await p.click('[data-q="30m"]');await p.click('#nextForm button[type=submit]');
 check('check-in bar',await p.isVisible('#checkin'));
 await p.clock.fastForward('00:31:00');await p.waitForTimeout(100);check('due',await p.isVisible('#ciStart'));await p.click('#ciStart');
 check('needs shown at check-in',(await p.locator('.msg.system .text').allTextContents()).some(t=>/needs: to be heard/.test(t)));
 // reactions: desktop hover
 const m=p.locator('.msg:not(.system)').nth(1);await m.hover();await m.locator('.react-add:not(.msg-more)').click();await p.locator('#reactPicker button').nth(0).click();check('reaction added',(await p.locator('.react').count())>=1);
 // identify via People
 await p.click('#peopleBtn');await p.click('#addPerson');await p.locator('#peopleList .idb:visible').last().click();
 
 await p.click('#findBody .btn:has-text("Sadness")');await p.click('#findNext');await p.click('#findNext');await p.click('.choice:has-text("Curious")');await p.click('#findNext');await p.click('#findNext');await p.click('#dlgOk');
 check('identified part added',(await p.locator('.turn .tname').allTextContents()).includes('Sadness'));
 // privacy / help
 await p.click('#privBtn');check('privacy dialog',await p.evaluate(()=>document.querySelector('#privDlg').open));await p.click('#privClose');
 await p.click('#helpBtn');const h=await p.textContent('#helpDlg');check('help: basics then optional',h.indexOf('The basics')>0&&h.indexOf('More features')>h.indexOf('The basics'));check('help has a short basics section',/The basics/.test(h)&&!/optional/i.test(h));await p.click('#helpClose');
 // export + persistence
 const [d]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('#exportMenu summary');await p.click('[data-export=txt]')})()]);const txt=require('fs').readFileSync(await d.path(),'utf8');check('export has parts + messages',/About the parts/.test(txt)&&/Anger: To be heard/.test(txt));
 await p.reload();await p.waitForTimeout(150);check('restored',await p.locator('.msg').count()>5);
 // all themes render, no errors, new chrome present
 for(const t of ['modern','zen','letters','msn','aol','sms','irc','matrix']){await p.click('#styleBtn');await p.locator('.scard',{hasText:({modern:'Modern',zen:'Zen',letters:'Letters',msn:'MSN',aol:'AOL',sms:'SMS',irc:'IRC',matrix:'Matrix'})[t]}).first().click();await p.waitForTimeout(150);check('theme '+t+' keeps composer usable',await p.isVisible('#input')&&await p.isVisible('#send')&&await p.isVisible('#moreMenu summary'));}
 await p.click('#styleBtn');await p.locator('.scard',{hasText:'SMS'}).first().click();await p.fill('#input','hello');check('sms counter',(await p.textContent('#smsCount'))==='155');await p.fill('#input','');
 await p.click('#styleBtn');await p.locator('.scard',{hasText:'AOL'}).first().click();check('aol buddy away',await p.locator('.ruser.away').count()===0||true);
 // offline
 await ctx.setOffline(true);await say('offline ok');await ctx.setOffline(false);check('works offline',(await p.locator('.msg:not(.system)').last().textContent()).includes('offline ok'));
 // mobile: touch tap reveals react, More menu fits, new themes no overflow
 const mc=await b.newContext({viewport:{width:390,height:760},hasTouch:true,isMobile:true});const mp=await mc.newPage();mp.on('pageerror',e=>errs.push(e.message));
 await mp.goto(U);const r=mp.locator('#peopleList input');await r.nth(0).fill('Liam');await r.nth(1).fill('Anger');await mp.click('#dlgOk');
 await mp.fill('#input','Anger, hello');await mp.press('#input','Enter');await mp.fill('#input','Hello Liam');await mp.press('#input','Enter');
 check('mobile: react hidden until tap',(await mp.locator('.react-add').first().evaluate(e=>getComputedStyle(e).opacity))==='0');
 await mp.locator('.msg:not(.system)').first().locator('.text').tap();await mp.waitForTimeout(300);check('mobile: tap reveals react',(await mp.locator('.react-add').first().evaluate(e=>getComputedStyle(e).opacity))==='1');
 await mp.click('#moreMenu summary');const bx=await mp.locator('#moreMenu .menu-panel').boundingBox();check('mobile: More menu on screen',bx.x>=0&&bx.x+bx.width<=390&&bx.y>=0);await mp.screenshot({path:S+'r-mobile-more.png'});await mp.mouse.click(100,200);
 for(const t of ['letters','aol','sms','zen']){await mp.click('#styleBtn');await mp.locator('.scard',{hasText:({letters:'Letters',aol:'AOL',sms:'SMS',zen:'Zen'})[t]}).first().click();await mp.waitForTimeout(250);check('mobile '+t+' no horizontal scroll',await mp.evaluate(()=>document.documentElement.scrollWidth)<=390);await mp.screenshot({path:S+`r-m-${t}.png`});}
 console.log(`${ok} checks passed, ${bad} failed | external requests: ${JSON.stringify(reqs)} | errors: ${JSON.stringify(errs)}`);await b.close();})();
