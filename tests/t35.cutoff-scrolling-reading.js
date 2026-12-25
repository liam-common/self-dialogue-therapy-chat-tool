const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};const U=APP;
 const names=['Liam','Jealousy','Loneliness','Phone checking','Anger','Heartbreak','Hurt','Guilt','Joy'];const long='she\'ll never get back to where she was after everything. I know it, and I think she knows it based on the last communication we\'ve had. ';
 const setup=async(p)=>{await p.goto(U);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}await p.click('#dlgOk');for(let k=0;k<8;k++){await p.fill('#input',long+k);await p.press('#input','Enter')}await p.waitForTimeout(150)};
 const st=p=>p.evaluate(()=>{const l=document.querySelector('#log');const last=[...l.querySelectorAll('.msg')].pop();const sl=Math.round(l.getBoundingClientRect().bottom-last.getBoundingClientRect().bottom);return {top:Math.round(l.scrollTop),gap:Math.max(0,sl-40),hidden:Math.round(last.getBoundingClientRect().bottom-l.getBoundingClientRect().bottom)}});
 // 1. reading earlier messages: leave the scroll position alone
 let p=await (await b.newContext({viewport:{width:1100,height:640}})).newPage();p.on('pageerror',e=>errs.push(e.message));await setup(p);
 await p.mouse.move(500,250);await p.mouse.wheel(0,-900);await p.waitForTimeout(200);const b4=await st(p);
 await p.fill('#input','one\ntwo\nthree\nfour\nfive');await p.waitForTimeout(250);await p.locator('.turn',{hasText:'Phone checking'}).click();await p.waitForTimeout(250);const a4=await st(p);
 check(`scrolled up to read: position is left alone (${b4.top} -> ${a4.top})`,Math.abs(a4.top-b4.top)<=2);
 // 2. a new message still scrolls to the bottom
 await p.fill('#input','brand new message');await p.press('#input','Enter');await p.waitForTimeout(200);const n4=await st(p);console.log('after new message:',JSON.stringify(n4));check('a new message still takes you to the bottom (the 12px is the hover timestamp)',n4.gap<=14&&n4.hidden<=1);
 // 3. back at the bottom and typing a long message keeps the last line in view, then it shrinks again when sent
 await p.fill('#input','a\nb\nc\nd\ne\nf');await p.waitForTimeout(250);const t4=await st(p);check('typing a tall message: latest line stays in view',t4.gap<=2&&t4.hidden<=1);
 await p.press('#input','Enter');await p.waitForTimeout(250);const s4=await st(p);check('after sending it, still at the bottom',s4.gap<=2&&s4.hidden<=1);
 // 4. the composer shrinking again (log gets taller) never leaves a blank gap
 await p.fill('#input','');await p.waitForTimeout(250);const e4=await st(p);check('box emptied: no gap, nothing hidden',e4.gap<=2&&e4.hidden<=1);
 // 5. phone
 const m=await (await b.newContext({viewport:{width:390,height:700},hasTouch:true,isMobile:true})).newPage();m.on('pageerror',e=>errs.push(e.message));await setup(m);
 await m.locator('.turn').nth(3).tap();await m.fill('#input','one\ntwo\nthree');await m.waitForTimeout(250);const ph=await st(m);check('phone: latest message stays in view as the composer grows',ph.gap<=2&&ph.hidden<=1);
 console.log(`${ok} passed, ${bad} failed | errors ${JSON.stringify(errs)}`);await b.close();})();
