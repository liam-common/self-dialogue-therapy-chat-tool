const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/i-';
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const mk=async(o={})=>{const c=await b.newContext({viewport:{width:640,height:760},...o});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));return p};
 const setup=async(p,names)=>{await p.goto(U);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}await p.click('#dlgOk')};
 const labels=p=>p.evaluate(()=>[...document.querySelectorAll('#turns .turn')].map(t=>t.querySelector('.av').textContent));
 // 1. few parts: full names stay
 let p=await mk();await setup(p,['Liam','Jealousy','Anger']);check('3 parts: full names, no initials mode',!(await p.evaluate(()=>document.querySelector('#turns').classList.contains('compact')))&&(await p.locator('.turn:not(.on) .tname:visible').count())===2);
 // 2. same-letter handling
 p=await mk();await setup(p,['Liam','Jealousy','Judge','Health Worries','Hunger Warrior','Anna','Anne','Nailbiting','Over-eating']);
 const L=await labels(p);console.log('badges:',L.join(' '));
 check('every badge is different',new Set(L).size===L.length);check('Jealousy/Judge -> Je/Ju',L[1]==='Je'&&L[2]==='Ju');check('two-word names use two initials, extended when they collide',L[3]==='HeW'&&L[4]==='HuW');check('Anna/Anne extend until unique',L[5]==='Anna'&&L[6]==='Anne');check('unique first letters stay single',L[0]==='L'&&L[7]==='N'&&L[8]==='O');
 const st=await p.evaluate(()=>{const b=document.querySelector('#turns');return {cls:b.className,fits:b.scrollWidth<=b.clientWidth+1,activeName:b.querySelector('.turn.on .tname').textContent,othersHidden:[...b.querySelectorAll('.turn:not(.on) .tname')].every(e=>getComputedStyle(e).display==='none')}});
 console.log('9 people:',JSON.stringify(st));check('9 people: initials mode, everyone on screen',st.cls.includes('compact')&&st.fits);check('speaker keeps their full name',st.activeName==='Liam');check('others show initials only',st.othersHidden);
 await p.locator('.turn').nth(3).click();check('clicking a badge makes that part speak (full name appears)',(await p.locator('.turn.on .tname').textContent())==='Health Worries'&&(await p.locator('.turn.on .tname').isVisible()));
 check('badge keeps its full name for hover and screen readers',(await p.locator('.turn').nth(4).getAttribute('title')).startsWith('Speak as Hunger Warrior')&&(await p.locator('.turn').nth(4).getAttribute('aria-label'))==='Hunger Warrior');
 // symbol overrides letters
 await p.click('#moreMenu summary');await p.click('#notesBtn');await p.fill('#noteFields [data-k=symbol]','🔥');await p.click('#noteForm button[type=submit]');check('a profile symbol replaces the letters',(await labels(p))[3]==='🔥');
 // wide screen: names over two lines come first, initials only when that is not enough
 {const w=await mk({viewport:{width:1100,height:760}});await setup(w,['Liam','Jealousy','Health Worries','Career Difficulties','Loneliness','Phone checking','Anger','Heartbreak','Hurt']);const wr=await w.evaluate(()=>({cls:document.querySelector('#turns').className,namesShown:[...document.querySelectorAll('#turns .turn .tname')].every(e=>getComputedStyle(e).display!=='none')}));console.log('wide, 9 people:',JSON.stringify(wr));check('wide screen: 9 people keep their full names (two lines, no initials)',wr.cls.includes('wrap')&&!wr.cls.includes('compact')&&wr.namesShown);}
 // 3. every style, desktop and phone
 for(const t of ['Modern','Zen','Letters','MSN','AOL','SMS','IRC','Matrix']){await p.click('#styleBtn');await p.locator('.scard',{hasText:t}).first().click();await p.waitForTimeout(100);
  const r=await p.evaluate(()=>{const b=document.querySelector('#turns');const vis=[...b.querySelectorAll('.turn:not(.on)')].map(t=>{const a=t.querySelector('.av'),n=t.querySelector('.tname');return getComputedStyle(a).display!=='none'||getComputedStyle(n).display!=='none'});return {fits:b.scrollWidth<=b.clientWidth+1||b.classList.contains('wrap'),allLabelled:vis.every(Boolean),cls:b.className}});
  check(`${t}: everyone visible and labelled (${r.cls})`,r.fits&&r.allLabelled);if(['Modern','Matrix','Zen','IRC','AOL','SMS'].includes(t))await p.screenshot({path:S+t+'.png'});}
 const m=await mk({viewport:{width:390,height:760},hasTouch:true,isMobile:true});await setup(m,['Liam','Jealousy','Judge','Health Worries','Hunger Warrior','Anna','Anne']);
 const mr=await m.evaluate(()=>({sw:document.documentElement.scrollWidth,cls:document.querySelector('#turns').className}));console.log('phone, 7 people:',JSON.stringify(mr));check('phone: no sideways scroll',mr.sw<=390);await m.screenshot({path:S+'mobile.png'});
 console.log(`${ok} passed, ${bad} failed | page errors ${JSON.stringify(errs)}`);await b.close();})();
