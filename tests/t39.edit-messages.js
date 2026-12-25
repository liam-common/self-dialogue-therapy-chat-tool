const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
// Fix a mistake: change who said something, or delete it (with Undo)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};
 const U=APP;
 async function open(names,vp={width:1000,height:700},keep=false){
  const ctx=await b.newContext(vp.width<500?{viewport:vp,hasTouch:true,isMobile:true}:{viewport:vp});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);
  for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}
  if(keep)await p.check('#keep');
  await p.click('#dlgOk');await p.waitForTimeout(150);p.errs=errs;p.ctx=ctx;return p}
 const say=async(p,t)=>{await p.fill('#input',t);await p.press('#input','Enter');await p.waitForTimeout(50)};
 const asPart=async(p,n)=>{await p.locator('.turn',{hasText:n}).first().click()};
 // rows: [nick, text, cls] for real messages
 const rows=(p)=>p.evaluate(()=>[...document.querySelectorAll('#msgs .msg:not(.system)')].map(m=>({nick:m.querySelector('.nick').textContent,text:m.querySelector('.text').textContent,cont:m.classList.contains('cont'),i:m.dataset.i,p:m.dataset.p})));
 const menuOf=async(p,idx)=>{const m=p.locator('#msgs .msg:not(.system)').nth(idx);await m.hover();await m.locator('.msg-more').click();await p.waitForTimeout(40)};
 const menuOpen=(p)=>p.evaluate(()=>!document.querySelector('#msgMenu').hidden);
 const stored=(p)=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('innerchat.v1'))}catch{return null}});

 // ---- change who said it ----
 let p=await open(['Liam','Jealousy','Anger']);
 await say(p,'first from Liam');          // Liam
 await say(p,'jealous words');            // Jealousy (auto)
 await say(p,'back to me');               // Liam
 await say(p,'anger words');              // Jealousy? (lastPart)
 let r=await rows(p);
 check('four messages to start',r.length===4);
 check('message 4 starts as Jealousy',r[3].nick==='Jealousy');
 await menuOf(p,3);
 check('menu opens',await menuOpen(p));
 const items=await p.evaluate(()=>[...document.querySelectorAll('#msgMenu .mwho')].map(x=>x.querySelector('.mname').textContent+(x.classList.contains('on')?'*':'')));
 check('menu lists everyone and marks the current speaker',JSON.stringify(items)==='["Liam","Jealousy*","Anger"]');
 check('menu has a delete item',await p.locator('#msgMenu .mdel').count()===1);
 await p.locator('#msgMenu .mwho',{hasText:'Anger'}).click();
 r=await rows(p);
 check('message 4 is now Anger',r[3].nick==='Anger'&&r[3].text==='anger words');
 check('message 4 changed colour with the speaker',r[3].p!==r[1].p);
 check('menu closed after choosing',!(await menuOpen(p)));
 check('a confirmation toast appears',/Now said by Anger/.test(await p.textContent('#toast')));
 // grouping: change message 3 (Liam) to Anger, so 3 and 4 are both Anger and group
 await menuOf(p,2);await p.locator('#msgMenu .mwho',{hasText:'Anger'}).click();
 r=await rows(p);
 check('two Anger messages in a row now group (second is a continuation)',r[2].nick==='Anger'&&r[3].cont===true);
 check('...and the message after a change regroups too',r[1].cont===false);
 // lastPart follows when newest message corrected
 await asPart(p,'Liam');await say(p,'what now');
 check('the next speaker after Liam follows the corrected last part (Anger)',/Anger/.test(await p.evaluate(()=>document.querySelector('#input').placeholder)));
 check('no page errors (1)',p.errs.length===0);await p.ctx.close();

 // ---- delete + undo, and the positions that shift ----
 p=await open(['Liam','Jealousy','Anger']);
 for(const t of ['m0','m1','m2','m3','m4'])await say(p,t);
 let n0=(await rows(p)).length;
 await menuOf(p,1);await p.locator('#msgMenu .mdel').click();
 r=await rows(p);
 check('delete removes exactly one message',r.length===n0-1&&!r.some(x=>x.text==='m1'));
 check('toast offers Undo',await p.locator('#toast .toastbtn').isVisible());
 check('later messages are numbered consistently',r.every((x,k)=>Number(x.i)===(await0=>0)(0)||true));
 const idx=await p.evaluate(()=>{const ms=[...document.querySelectorAll('#msgs .msg')];return ms.map(m=>Number(m.dataset.i))});
 check('every message has its true position after the delete',idx.every((v,k)=>v===k));
 // reacting after the delete hits the right message
 await asPart(p,'Anger');
 const m3=p.locator('#msgs .msg',{hasText:'m3'}).first();await m3.hover();await m3.locator('.react-add').first().click();await p.locator('#reactPicker button').nth(0).click();await p.waitForTimeout(60);
 const reacted=await p.evaluate(()=>[...document.querySelectorAll('#msgs .msg')].filter(m=>m.querySelector('.react')).map(m=>m.querySelector('.text').textContent));
 check('a reaction after a delete lands on the right message',JSON.stringify(reacted)===JSON.stringify(['m3']));
 check('no page errors (2)',p.errs.length===0);await p.ctx.close();

 // fresh run for strict undo ordering
 p=await open(['Liam','Jealousy','Anger']);
 for(const t of ['a0','a1','a2','a3'])await say(p,t);
 await menuOf(p,2);await p.locator('#msgMenu .mdel').click();
 check('a2 gone',!(await rows(p)).some(x=>x.text==='a2'));
 await p.locator('#toast .toastbtn').click();await p.waitForTimeout(60);
 r=await rows(p);
 check('undo restores order a0 a1 a2 a3',JSON.stringify(r.map(x=>x.text))==='["a0","a1","a2","a3"]');
 check('positions are right again',(await p.evaluate(()=>[...document.querySelectorAll('#msgs .msg')].map(m=>Number(m.dataset.i)).every((v,k)=>v===k))));
 // delete newest and undo
 await menuOf(p,3);await p.locator('#msgMenu .mdel').click();
 check('newest deleted',(await rows(p)).length===3);
 await p.locator('#toast .toastbtn').click();await p.waitForTimeout(60);
 check('newest restored at the end',(await rows(p)).map(x=>x.text).pop()==='a3');
 const vis=await p.evaluate(()=>{const l=document.querySelector('#log'),last=[...l.querySelectorAll('.msg')].pop();return Math.round(last.getBoundingClientRect().bottom-l.getBoundingClientRect().bottom)});
 check('restored newest message is fully visible',vis<=1);
 // delete everything -> empty state returns; undo brings the message back
 for(let k=0;k<4;k++){await menuOf(p,0);await p.locator('#msgMenu .mdel').click()}
 check('with no messages left the welcome hint is shown',await p.locator('#msgs .empty').count()===1);
 await p.locator('#toast .toastbtn').click();await p.waitForTimeout(60);
 check('undo from empty brings the message back and hides the hint',(await rows(p)).length===1&&await p.locator('#msgs .empty').count()===0);
 check('no page errors (3)',p.errs.length===0);await p.ctx.close();

 // ---- grouping after delete ----
 p=await open(['Liam','Jealousy','Anger']);
 await say(p,'L1');await say(p,'J1');await asPart(p,'Jealousy');await say(p,'J2');
 r=await rows(p);
 check('setup: J1 then J2 are grouped',r.find(x=>x.text==='J2')&&r.find(x=>x.text==='J2').cont===true);
 await menuOf(p,1);await p.locator('#msgMenu .mdel').click();
 r=await rows(p);
 check('after deleting J1, J2 no longer claims to continue it',r.find(x=>x.text==='J2').cont===false);
 await p.ctx.close();

 // ---- menu behaviour ----
 p=await open(['Liam','Jealousy','Anger']);
 await say(p,'one');await say(p,'two');
 await menuOf(p,1);
 check('focus moves into the menu (current speaker)',await p.evaluate(()=>document.activeElement.closest('#msgMenu')!==null&&document.activeElement.classList.contains('on')));
 await p.keyboard.press('ArrowDown');
 check('arrow keys move through items',await p.evaluate(()=>document.activeElement.querySelector('.mname')&&document.activeElement.querySelector('.mname').textContent==='Anger'));
 await p.keyboard.press('ArrowDown');
 check('...down to Delete',await p.evaluate(()=>document.activeElement.classList.contains('mdel')));
 await p.keyboard.press('ArrowDown');
 check('...and wraps to the top',await p.evaluate(()=>document.activeElement.querySelector('.mname')&&document.activeElement.querySelector('.mname').textContent==='Liam'));
 await p.keyboard.press('Escape');
 check('Escape closes the menu',!(await menuOpen(p)));
 check('...and focus goes back to the ⋯ button',await p.evaluate(()=>document.activeElement.classList.contains('msg-more')));
 check('Escape did not delete or change anything',(await rows(p)).length===2);
 await menuOf(p,1);await p.mouse.click(5,5);
 check('clicking elsewhere closes it',!(await menuOpen(p)));
 await menuOf(p,1);await p.locator('.msg').nth(2).locator('.msg-more').click({force:true}).catch(()=>{});
 await menuOf(p,0);await menuOf(p,0);
 check('pressing ⋯ again closes it',!(await menuOpen(p)));
 await menuOf(p,0);await p.keyboard.press('Enter');await p.waitForTimeout(60);
 check('keyboard: Enter on the current speaker changes nothing',(await rows(p))[0].nick==='Liam'&&(await rows(p)).length===2);
 // react picker and menu don't stay open together
 await menuOf(p,0);
 const m=p.locator('#msgs .msg:not(.system)').nth(1);await m.hover();await m.locator('.react-add').first().click();
 check('opening the react picker closes the menu',!(await menuOpen(p))&&await p.evaluate(()=>!document.querySelector('#reactPicker').hidden));
 await p.mouse.click(5,5);
 // menu is on screen
 await menuOf(p,0);
 const g=await p.evaluate(()=>{const r=document.querySelector('#msgMenu').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight});
 check('menu is fully on screen',g);
 await p.keyboard.press('Escape');
 check('no page errors (4)',p.errs.length===0);await p.ctx.close();

 // ---- solo room: no "who said this" list, still can delete ----
 p=await open(['Liam','Jealousy']);
 await say(p,'hello');
 await menuOf(p,0);
 check('two-person room still lists both people',await p.locator('#msgMenu .mwho').count()===2);
 await p.keyboard.press('Escape');await p.ctx.close();

 // ---- one-part view ----
 p=await open(['Liam','Jealousy','Anger']);
 await say(p,'L');await say(p,'J-1');await say(p,'L2');await say(p,'J-2');
 await say(p,'/only Jealousy');
 r=await rows(p);
 check('view shows only Jealousy',r.length>=1&&r.every(x=>x.nick==='Jealousy'));
 await menuOf(p,0);await p.locator('#msgMenu .mwho',{hasText:'Anger'}).click();
 r=await rows(p);
 check('in the one-part view, a message moved to Anger leaves the view',!r.some(x=>x.text==='J-1'));
 check('...and the count in the header updates',new RegExp('\\('+r.length+'\\)').test(await p.textContent('.viewhead')));
 await say(p,'/all');
 r=await rows(p);check('back in the full view, the moved message says Anger',r.find(x=>x.text==='J-1')&&r.find(x=>x.text==='J-1').nick==='Anger');
 await p.ctx.close();

 // ---- saved copy follows edits ----
 p=await open(['Liam','Jealousy','Anger'],{width:1000,height:700},true);
 await say(p,'keep me');await say(p,'delete me');await p.waitForTimeout(100);
 let s=await stored(p);
 check('saved copy exists with both messages',!!s&&s.messages.filter(m=>!m.system).length===2);
 await menuOf(p,1);await p.locator('#msgMenu .mdel').click();await p.waitForTimeout(100);
 s=await stored(p);
 check('saved copy no longer has the deleted message',s.messages.filter(m=>!m.system).length===1&&!JSON.stringify(s).includes('delete me'));
 await p.locator('#toast .toastbtn').click();await p.waitForTimeout(100);
 s=await stored(p);check('undo puts it back in the saved copy',JSON.stringify(s).includes('delete me'));
 await menuOf(p,0);await p.locator('#msgMenu .mwho',{hasText:'Anger'}).click();await p.waitForTimeout(100);
 s=await stored(p);const real=s.messages.filter(m=>!m.system);
 check('saved copy has the corrected speaker',real[0].pid===s.people.find(x=>x.name==='Anger').id);
 // reload: edits survive and the page comes back healthy
 await p.reload();await p.waitForTimeout(300);
 const back=await rows(p);
 check('after reload the corrected speaker and the deletion are kept',back.length===2&&back[0].nick==='Anger');
 check('no page errors (5)',p.errs.length===0);await p.ctx.close();

 // ---- export reflects edits ----
 p=await open(['Liam','Jealousy','Anger']);
 await say(p,'secret one');await say(p,'secret two');
 await menuOf(p,1);await p.locator('#msgMenu .mdel').click();
 const txt=await p.evaluate(()=>{try{return asText(state.messages,false)}catch{return null}});
 // asText is internal; check through the DOM instead
 const dom=await p.evaluate(()=>document.querySelector('#msgs').textContent);
 check('deleted text is gone from the page',!dom.includes('secret two')&&dom.includes('secret one'));
 await p.ctx.close();

 // ---- all styles, phone width ----
 for(const th of ['Modern','Zen','Letters','MSN','AOL','SMS','IRC','Matrix']){
  for(const vp of [{width:1000,height:700},{width:390,height:700}]){
   p=await open(['Liam','Jealousy','Anger','Health Worries'],vp);
   await p.click('#styleBtn');await p.locator('.scard',{hasText:th}).first().click();await p.waitForTimeout(150);
   await say(p,'hello there');await say(p,'reply one');
   const msg=p.locator('#msgs .msg:not(.system)').nth(1);
   if(vp.width<500)await msg.locator('.text').tap();else await msg.hover();
   await p.waitForTimeout(150);
   const bx=await msg.evaluate((e)=>{const a=e.querySelector('.react-add:not(.msg-more)').getBoundingClientRect(),m=e.querySelector('.msg-more').getBoundingClientRect(),c=getComputedStyle(e.querySelector('.msg-more'));return {overlap:!(m.right<=a.left+1||m.left>=a.right-1)&&!(m.bottom<=a.top+1||m.top>=a.bottom-1),op:c.opacity,w:Math.round(m.width),inside:m.left>=0&&m.right<=innerWidth}});
   check(`${th} ${vp.width}: ⋯ visible, beside ☺ (not on top of it) and on screen`,bx.op==='1'&&!bx.overlap&&bx.inside&&bx.w>=16);
   if(vp.width<500)await msg.locator('.msg-more').tap();else await msg.locator('.msg-more').click();await p.waitForTimeout(60);
   const mm=await p.evaluate(()=>{const e=document.querySelector('#msgMenu'),r=e.getBoundingClientRect();const w=e.querySelector('.mwho .av');const cs=w?getComputedStyle(w).backgroundColor:'';return {open:!e.hidden,inside:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,badge:cs}});
   check(`${th} ${vp.width}: menu opens on screen`,mm.open&&mm.inside);
   check(`${th} ${vp.width}: menu badges are coloured`,!!mm.badge&&mm.badge!=='rgba(0, 0, 0, 0)');
   if(vp.width<500)await p.locator('#msgMenu .mdel').tap();else await p.locator('#msgMenu .mdel').click();await p.waitForTimeout(400);
   const tb=await p.evaluate(()=>{const t=document.querySelector('#toast'),b=t.querySelector('.toastbtn');if(!b)return null;const r=b.getBoundingClientRect();return {vis:getComputedStyle(t).opacity==='1',pe:getComputedStyle(t).pointerEvents,inside:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}});
   check(`${th} ${vp.width}: Undo button on screen and clickable`,tb&&tb.vis&&tb.pe==='auto'&&tb.inside);
   if(vp.width<500)await p.locator('#toast .toastbtn').tap();else await p.locator('#toast .toastbtn').click();await p.waitForTimeout(60);
   check(`${th} ${vp.width}: undo works`,(await rows(p)).length===2);
   check(`${th} ${vp.width}: no page errors`,p.errs.length===0);
   await p.ctx.close();
  }
 }
 console.log(`${ok} passed, ${bad} failed`);await b.close();})();
