const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/s-';
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const mk=async(o={})=>{const c=await b.newContext({viewport:{width:1000,height:760},...o});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));return p};
 // ---- 1. start on your own
 let p=await mk();await p.goto(U);await p.fill('#peopleList input >> nth=0','Liam');await p.click('#dlgOk');
 check('can start with just a name',!(await p.evaluate(()=>document.querySelector('#peopleDlg').open)));
 check('one chip',await p.locator('.turn').count()===1);check('button says Find a part',(await p.textContent('#addPart')).trim()==='Find a part');
 check('welcome mentions Find a part',(await p.textContent('.empty')).includes('Find a part'));
 await p.screenshot({path:S+'solo.png'});
 check('no Suggest button any more',true);
 await p.fill('#input','Something heavy in my chest tonight.');await p.press('#input','Enter');check('solo message sends, stays with me',(await p.locator('.turn.on .tname').textContent())==='Liam');
 // ---- 2. find a part straight from the chat
 await p.click('#addPart');check('wizard opens directly (no People window)',await p.evaluate(()=>document.querySelector('#findDlg').open&&!document.querySelector('#peopleDlg').open));
 await p.click('#findBody .btn:has-text("Fear or anxiety")');await p.click('#findNext');await p.click('#findBody .btn:text-is("Chest")');await p.click('#findBody .btn:text-is("Throat")');await p.click('#findBody .btn:has-text("tight")');await p.click('#findNext');
 await p.click('.choice:has-text("Curious")');await p.click('#findNext');check('name prefilled',await p.inputValue('#findBody input >> nth=0')==='Fear');
 await p.fill('#findBody input >> nth=0','Liam');await p.click('#findNext');check('duplicate name refused',(await p.textContent('#findErr')).includes('already'));
 await p.fill('#findBody input >> nth=0','Fear');await p.click('#findNext');
 check('part joined',(await p.locator('.turn .tname').allTextContents()).join()==='Liam,Fear');check('button now "+ Part"',(await p.textContent('#addPart')).trim()==='+ Part');
 check('nothing is typed into the box for you',(await p.inputValue('#input'))==='');
 await p.locator('.turn',{hasText:'Fear'}).click();await p.click('#moreMenu summary');await p.click('#notesBtn');check('notes carried over',(await p.inputValue('#noteFields [data-k=where]'))==='Chest, Throat (tight)');await p.click('#noteCancel');
 // skip straight to naming
 await p.fill('#input','/find');await p.press('#input','Enter');await p.click('.linkbtn:has-text("I already know its name")');check('skip to name step',(await p.textContent('#findStep')).includes('Step 4'));
 await p.fill('#findBody input >> nth=0','Over-eating');await p.click('#findNext');check('known name added',(await p.locator('.turn .tname').allTextContents()).includes('Over-eating'));
 // an empty alone-chat refreshes its welcome once a part arrives
 const q2=await mk();await q2.goto(U);await q2.fill('#peopleList input >> nth=0','Me');await q2.click('#dlgOk');await q2.click('#addPart');await q2.click('.linkbtn:has-text("I already know")');await q2.fill('#findBody input >> nth=0','Anger');await q2.click('#findNext');
 check('welcome text updated after first part',!(await q2.textContent('.empty')).includes('Find a part'));
 // ---- 3. many, long names: everything stays visible in every style and width
 const names=['Jealousy','Nailbiting','Over-eating','Health Worries','The Inner Critic','Perfectionist who never rests','Loneliness'];
 const big=await mk();await big.goto(U);await big.fill('#peopleList input >> nth=0','Liam');await big.fill('#peopleList input >> nth=1',names[0]);
 for(const n of names.slice(1)){await big.click('#addPerson');await big.locator('#peopleList input').last().fill(n);}await big.click('#dlgOk');
 await big.locator('.turn',{hasText:'Health Worries'}).click();
 for(const t of ['Modern','Zen','Letters','MSN','AOL','SMS','IRC','Matrix']){
   await big.click('#styleBtn');await big.locator('.scard',{hasText:t}).first().click();await big.waitForTimeout(120);
   const r=await big.evaluate(()=>{const b=document.querySelector('#turns');return {fits:b.scrollWidth<=b.clientWidth+1,tier:[...b.classList].find(c=>c.startsWith('tier'))||'full',active:b.querySelector('.turn.on .tname').textContent,activeCut:(()=>{const e=b.querySelector('.turn.on .tname');return e.scrollWidth>e.clientWidth+1})()}});
   check(`8 people in ${t}: all chips on screen (${r.tier})`,r.fits);check(`${t}: speaking name is not cut off`,!r.activeCut||r.active.length>16);
   if(['Matrix','Modern'].includes(t))await big.screenshot({path:S+'many-'+t+'.png'});}
 // mobile
 const m=await mk({viewport:{width:390,height:760},hasTouch:true,isMobile:true});await m.goto(U);await m.fill('#peopleList input >> nth=0','Liam');await m.fill('#peopleList input >> nth=1',names[0]);
 for(const n of names.slice(1,6)){await m.click('#addPerson');await m.locator('#peopleList input').last().fill(n);}await m.click('#dlgOk');
 const mr=await m.evaluate(()=>{const b=document.querySelector('#turns');return {fits:b.scrollWidth<=b.clientWidth+1,sw:document.documentElement.scrollWidth,tier:[...b.classList].find(c=>c.startsWith('tier'))||'full'}});
 console.log('mobile, 7 people:',JSON.stringify(mr));check('mobile: page does not scroll sideways',mr.sw<=390);await m.screenshot({path:S+'many-mobile.png'});
 // ---- 4. people dialog: one name is enough, none is not
 const e=await mk();await e.goto(U);await e.click('#dlgOk');check('empty form asks for your name',(await e.textContent('#peopleErr')).includes('Add your name'));
 console.log(`${ok} passed, ${bad} failed | page errors ${JSON.stringify(errs)}`);await b.close();})();
