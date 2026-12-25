const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const fs=require('fs');const S='/tmp/inner-chat-shots/f-';
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const mk=async(o={})=>{const c=await b.newContext({viewport:{width:1000,height:760},acceptDownloads:true,...o});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));return {c,p}};
 const say=async(p,t)=>{await p.fill('#input',t);await p.press('#input','Enter')};
 const start=async(p,names,keep)=>{const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}if(keep)await p.check('#keep');await p.click('#dlgOk')};
 const dl=async(p,sel)=>{const [d]=await Promise.all([p.waitForEvent('download'),(async()=>{if(!(await p.evaluate(()=>document.querySelector('#exportMenu').open)))await p.click('#exportMenu summary');await p.click(sel)})()]);return fs.readFileSync(await d.path(),'utf8')};
 // ================= 1. room for many more parts
 {const {c,p}=await mk();await p.goto(U);const names=Array.from({length:30},(_,i)=>i===0?'Liam':`Part number ${i}`);await start(p,names);
  const n=await p.locator('.turn').count();check('30 people fit',n===30);
  await p.click('#peopleBtn');await p.click('#addPerson');check('a 31st row is refused in People',(await p.locator('#peopleList .prow').count())===30);await p.click('#dlgCancel');
  await say(p,'/join One too many');check('/join refuses a 31st person',(await p.locator('.turn').count())===30&&(await p.textContent('#toast')).includes('most'));
  const t0=Date.now();for(let i=0;i<20;i++)await say(p,'message '+i);console.log('20 sends with 30 people:',Date.now()-t0,'ms');check('sending stays quick with 30 people',Date.now()-t0<4000);
  const bar=await p.evaluate(()=>{const e=document.querySelector('#turns');return {cls:e.className,fits:e.scrollWidth<=e.clientWidth+1||e.classList.contains('wrap')}});console.log('30 people bar:',JSON.stringify(bar));check('30 people: nothing hidden off-screen',bar.fits);
  await p.click('#moreMenu summary');await p.click('#nextBtn');check('check-in lists all 29 parts',(await p.locator('#nextParts input').count())===29);await p.click('#nextCancel');
  await p.screenshot({path:S+'thirty.png'});await c.close();}
 // ================= 2. export this session only
 {const {c,p}=await mk();await p.goto(U);await start(p,['Liam','Anger'],true);
  await say(p,'OLD-ONE first session');await say(p,'OLD-TWO first session');
  await p.click('#exportMenu summary');check('first session: no scope choice needed',await p.isHidden('#exportScope'));await p.keyboard.press('Escape');
  await p.reload();await p.waitForSelector('#log .msg');
  await say(p,'NEW-ONE second session');await say(p,'NEW-TWO second session');
  await p.click('#exportMenu summary');check('second session: scope choice appears',await p.isVisible('#exportScope'));
  console.log('scope labels:',(await p.textContent('#scopeSession')),'|',(await p.textContent('#scopeAll')));
  check('counts are right (2 this session, 4 in all)',(await p.textContent('#scopeSession')).includes('(2 messages)')&&(await p.textContent('#scopeAll')).includes('(4)'));
  check('"this session only" is the default',await p.isChecked('input[value=session]'));await p.screenshot({path:S+'export-menu.png'});
  const t1=await dl(p,'[data-export=txt]');check('session export: only the new messages',t1.includes('NEW-ONE')&&t1.includes('NEW-TWO')&&!t1.includes('OLD-ONE')&&!t1.includes('OLD-TWO'));check('session export says so',t1.includes('(this session only)'));check('session export still lists the parts',t1.includes('Inner Chat: Liam & Anger'));
  await p.click('#exportMenu summary');await p.check('input[value=all]');const t2=await dl(p,'[data-export=txt]');check('whole export: everything',t2.includes('OLD-ONE')&&t2.includes('NEW-TWO')&&!t2.includes('this session only'));
  await p.click('#exportMenu summary');await p.check('input[value=session]');const h=await dl(p,'[data-export=html]');check('web-page export respects the choice',h.includes('NEW-ONE')&&!h.includes('OLD-ONE')&&h.includes('this session only'));
  await p.click('#clearBtn').catch(()=>{});p.once('dialog',d=>d.accept());await p.click('#clearBtn');await say(p,'AFTER-CLEAR');await p.click('#exportMenu summary');check('after Clear the old sessions are gone, so no choice is offered',await p.isHidden('#exportScope'));await p.keyboard.press('Escape');
  await c.close();}
 {const {c,p}=await mk();await p.goto(U);await start(p,['Liam','Anger'],true);await say(p,'one');await p.reload();await p.waitForSelector('#log .msg');await p.click('#exportMenu summary');check('nothing written yet this session: defaults to the whole conversation',await p.isChecked('input[value=all]'));await p.check('input[value=session]');await p.click('[data-export=txt]');await p.waitForTimeout(100);check('empty session chosen on purpose: friendly message, no file',(await p.textContent('#toast')).includes('Nothing from this session yet'));await c.close();}
 // ================= 3. carry parts forward
 let partsJson;
 {const {c,p}=await mk();await p.goto(U);await start(p,['Liam','Anger','Jealousy','Fear']);
  await p.locator('.turn',{hasText:'Anger'}).click();await p.click('#moreMenu summary');await p.click('#notesBtn');await p.fill('#noteFields [data-k=symbol]','🔥');await p.fill('#noteFields [data-k=needs]','to be heard before bed');await p.fill('#noteFields [data-k=where]','Chest, Neck (tight)');await p.click('#noteForm button[type=submit]');
  await p.locator('.turn',{hasText:'Liam'}).click();await say(p,'PRIVATE MESSAGE should never be in the parts file');
  partsJson=await dl(p,'[data-export=parts]');const d=JSON.parse(partsJson);
  check('parts file has the parts and profiles',d.app==='inner-chat-parts'&&d.me==='Liam'&&d.parts.length===3&&d.parts[0].name==='Anger'&&d.parts[0].notes.symbol==='🔥'&&d.parts[0].notes.needs==='to be heard before bed');
  check('parts file contains NO messages',!partsJson.includes('PRIVATE MESSAGE')&&!/"messages"/.test(partsJson)&&!/"text"/.test(partsJson));
  await c.close();}
 {const {c,p}=await mk();await p.goto(U);const q=await mk();await q.p.goto(U);await q.p.fill('#peopleList input >> nth=0','Liam');await q.p.click('#dlgOk');await q.p.click('#exportMenu summary');await q.p.click('[data-export=parts]');await q.p.waitForTimeout(100);check('alone: "Add a part first"',(await q.p.textContent('#toast')).includes('Add a part first'));await q.c.close();await c.close();}
 // load into a brand-new session (first screen)
 {const {c,p}=await mk();await p.goto(U);
  await p.setInputFiles('#partsFile',{name:'parts.json',mimeType:'application/json',buffer:Buffer.from(partsJson)});await p.waitForTimeout(200);
  console.log('note:',await p.textContent('#peopleNote'));
  check('first screen: my name and 3 parts fill the boxes',(await p.locator('#peopleList input').evaluateAll(a=>a.map(x=>x.value))).join()==='Liam,Anger,Jealousy,Fear');
  await p.click('#dlgOk');check('chat starts with everyone',(await p.locator('.turn .tname').allTextContents()).join()==='Liam,Anger,Jealousy,Fear');
  await p.locator('.turn',{hasText:'Anger'}).click();check('profile came back (symbol shows)',(await p.locator('.turn',{hasText:'Anger'}).locator('.av').textContent())==='🔥');
  await p.click('#moreMenu summary');await p.click('#notesBtn');check('profile fields restored',(await p.inputValue('#noteFields [data-k=needs]'))==='to be heard before bed'&&(await p.inputValue('#noteFields [data-k=where]'))==='Chest, Neck (tight)');await p.click('#noteCancel');
  check('no old messages came with it',(await p.locator('.msg:not(.system)').count())===0);
  // load again in the People window: only new names are added
  const more=JSON.parse(partsJson);more.parts.push({name:'Heartbreak',notes:{job:'grieves'}});more.parts.push({name:'jealousy',notes:{}});
  await p.click('#peopleBtn');await p.setInputFiles('#partsFile',{name:'p2.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(more))});await p.waitForTimeout(200);
  console.log('note:',await p.textContent('#peopleNote'));check('People window: only the new part is added, duplicates skipped',(await p.locator('#peopleList input').evaluateAll(a=>a.map(x=>x.value))).join()==='Liam,Anger,Jealousy,Fear,Heartbreak'&&(await p.textContent('#peopleNote')).includes('Loaded 1'));
  await p.click('#dlgOk');await p.locator('.turn',{hasText:'Heartbreak'}).click();await p.click('#moreMenu summary');await p.click('#notesBtn');check('new part kept its profile',(await p.inputValue('#noteFields [data-k=job]'))==='grieves');await p.click('#noteCancel');
  // bad files
  await p.click('#peopleBtn');
  for(const [label,buf,expect] of [['not JSON',Buffer.from('hello {{'),'parts file'],['wrong kind of JSON',Buffer.from('{"people":[]}'),'isn\'t a parts file'],['huge',Buffer.alloc(1.2e6,'a'),'too big']]){await p.setInputFiles('#partsFile',{name:'x.json',mimeType:'application/json',buffer:buf});await p.waitForTimeout(150);check(`bad file (${label}) is refused politely`,(await p.textContent('#peopleNote')).includes(expect)&&await p.evaluate(()=>document.querySelector('#peopleNote').className==='err'));}
  // a file with more parts than there is room for
  const big={app:'inner-chat-parts',version:1,me:'X',parts:Array.from({length:60},(_,i)=>({name:'P'+i,notes:{}}))};await p.setInputFiles('#partsFile',{name:'big.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(big))});await p.waitForTimeout(250);
  check('too many parts: stops at the limit, says so',(await p.locator('#peopleList .prow').count())===30&&(await p.textContent('#peopleNote')).includes('skipped'));await p.click('#dlgCancel');
  await c.close();}
 // ================= 4. show one part's words
 {const {c,p}=await mk();await p.goto(U);await start(p,['Liam','Anger','Fear']);
  await say(p,'Anger, hello');await say(p,'ANGER-ONE I am here');await say(p,'Fear, you?');await say(p,'FEAR-ONE me too');await say(p,'Anger, again');await say(p,'ANGER-TWO still here');
  await p.click('#moreMenu summary');await p.click('#viewBtn');
  const rows=await p.locator('#viewList .choice').evaluateAll(a=>a.map(x=>x.textContent+(x.disabled?'(off)':'')));console.log('view list:',rows.join(' | '));check('lists each part with a count',rows.join('|').includes('Anger')&&rows.some(r=>r.startsWith('Anger2')));
  await p.locator('#viewList .choice',{hasText:'Anger'}).click();
  const texts=await p.locator('.msg:not(.system) .text').allTextContents();check('shows only Anger\'s messages, in order',texts.join('|')==='ANGER-ONE I am here|ANGER-TWO still here');
  check('header says whose words and how many',(await p.textContent('.viewhead')).includes("Only Anger's messages (2)"));
  check('system lines are hidden in the filtered view',await p.locator('.msg.system').count()===0);
  await p.screenshot({path:S+'view-anger.png'});
  // another part speaks while filtered: stored but not shown
  await p.locator('.turn',{hasText:'Fear'}).click();await p.evaluate(()=>{});
  // typing clears the filter and shows the whole conversation
  await say(p,'FEAR-TWO new while filtered');check('writing brings the whole conversation back',await p.locator('.viewhead').count()===0&&(await p.locator('.msg:not(.system) .text').allTextContents()).join('|').includes('FEAR-ONE')&&(await p.locator('.msg:not(.system) .text').last().textContent())==='FEAR-TWO new while filtered');
  await say(p,'/only fear');check('/only Fear',(await p.locator('.msg:not(.system) .text').allTextContents()).every(t=>t.startsWith('FEAR')||t==='me too'||t.includes('FEAR'))&&await p.locator('.viewhead').count()===1);
  await say(p,'/all').catch(()=>{});await p.fill('#input','/all');await p.press('#input','Enter');check('/all returns to everything',await p.locator('.viewhead').count()===0);
  await say(p,'/only nobody');check('unknown name: friendly toast',(await p.textContent('#toast')).includes("don't know"));
  await p.fill('#input','/only anger');await p.press('#input','Enter');await p.click('.viewhead .linkbtn');check('"Show everyone" button works',await p.locator('.viewhead').count()===0);
  // switching style keeps the filter
  await p.fill('#input','/only Anger');await p.press('#input','Enter');for(const t of ['Zen','Letters','AOL','SMS','IRC','Matrix']){await p.click('#styleBtn');await p.locator('.scard',{hasText:t}).first().click();await p.waitForTimeout(80);check(`filter survives switching to ${t}`,await p.locator('.viewhead').count()===1)}
  // reacting inside the filtered view
  const m=p.locator('.msg:not(.system)').first();await m.hover();await m.locator('.react-add:not(.msg-more)').click();await p.locator('#reactPicker button').first().click();check('can react inside the filtered view',(await p.locator('.react').count())>=1);
  // a part with no messages is greyed out
  await p.fill('#input','/all');await p.press('#input','Enter');await p.click('#moreMenu summary');await p.click('#viewBtn');check('everyone with messages can be picked',await p.locator('#viewList .choice:not([disabled])').count()>=2);await p.click('#viewCancel');
  await c.close();}
 // clear / start over reset the filter
 {const {c,p}=await mk();await p.goto(U);await start(p,['Liam','Anger']);await say(p,'Anger, hi');await say(p,'hello');await p.fill('#input','/only Anger');await p.press('#input','Enter');p.once('dialog',d=>d.accept());await p.click('#clearBtn');check('Clear ends the filtered view',await p.locator('.viewhead').count()===0);await c.close();}
 // phone
 {const {c,p}=await mk({viewport:{width:390,height:760},hasTouch:true,isMobile:true});await p.goto(U);await start(p,['Liam','Anger'],true);await say(p,'Anger, hi');await say(p,'hello');await p.click('#moreMenu summary');await p.click('#viewBtn');await p.locator('#viewList .choice').first().tap();check('phone: no sideways scroll in filtered view',await p.evaluate(()=>document.documentElement.scrollWidth)<=390);
  await p.click('#exportMenu summary');await p.waitForTimeout(100);const bx=await p.locator('#exportMenu .menu-panel').boundingBox();check('phone: export menu fits on screen',bx.x>=0&&bx.x+bx.width<=390);await p.screenshot({path:S+'mobile-export.png'});await c.close();}
 console.log(`${ok} passed, ${bad} failed | page errors ${JSON.stringify(errs)}`);await b.close();})();
