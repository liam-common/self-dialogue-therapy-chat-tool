const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/';
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const p=await (await b.newContext({viewport:{width:1000,height:760}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto(U);
 check('no Options menu any more',await p.locator('details.opts, .opts').count()===0);
 check('Keep checkbox visible straight away',await p.isVisible('#keep'));check('Style button visible straight away',await p.isVisible('#dlgStyle'));
 check('Keep text is clear',(await p.textContent('.checkrow')).includes('Keep this conversation on this device'));
 await p.screenshot({path:S+'firstrun2.png'});
 await p.click('#dlgStyle');await p.locator('.scard',{hasText:'Zen'}).click();check('style change from first screen',await p.evaluate(()=>document.body.className)==='t-zen'&&(await p.textContent('#dlgStyle')).startsWith('Zen'));
 await p.fill('#peopleList input >> nth=0','Me');await p.fill('#peopleList input >> nth=1','Anger');await p.check('#keep');await p.click('#dlgOk');
 await p.fill('#input','hello');await p.press('#input','Enter');await p.waitForTimeout(100);
 check('keep ticked on first screen saves',await p.evaluate(()=>!!localStorage.getItem('innerchat.v1')));
 await p.click('#peopleBtn');check('People (editing) shows Keep + Style too',await p.isVisible('#keep')&&await p.isVisible('#dlgStyle')&&await p.isChecked('#keep'));await p.screenshot({path:S+'people2.png'});
 await p.uncheck('#keep');await p.click('#dlgOk');await p.waitForTimeout(100);check('unticking erases saved copy',await p.evaluate(()=>localStorage.getItem('innerchat.v1'))===null);
 for(const t of ['Modern','AOL','SMS','Letters']){await p.click('#styleBtn');await p.locator('.scard',{hasText:t}).first().click();await p.click('#peopleBtn');await p.waitForTimeout(150);await p.screenshot({path:S+`people-${t}.png`});await p.click('#dlgCancel');}
 const mp=await (await b.newContext({viewport:{width:390,height:760},hasTouch:true,isMobile:true})).newPage();mp.on('pageerror',e=>errs.push(e.message));await mp.goto(U);await mp.screenshot({path:S+'firstrun-mobile2.png'});
 check('mobile: no sideways scroll',await mp.evaluate(()=>document.documentElement.scrollWidth)<=390);
 console.log(`${ok} passed, ${bad} failed | errors ${JSON.stringify(errs)}`);await b.close();})();
