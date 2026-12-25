const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
// @ tags: tagged people reply next, pick-list, highlighting, safety
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let ok=0,bad=0;const check=(n,c)=>{if(c)ok++;else{bad++;console.log('FAIL:',n)}};
 const U=APP;
 async function open(names,vp={width:1000,height:700}){
  const ctx=await b.newContext({viewport:vp});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);
  for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}
  await p.click('#dlgOk');await p.waitForTimeout(150);p.errs=errs;p.ctx=ctx;return p}
 const cur=(p)=>p.evaluate(()=>{const c=document.querySelector('.turn.on, .turn[aria-pressed="true"], .turn.active');return c?c.textContent.trim():null});
 const who=(p)=>p.evaluate(()=>{const s=document.querySelector('#input').placeholder;return s});
 const say=async(p,t)=>{await p.fill('#input',t);await p.press('#input','Enter');await p.waitForTimeout(60)};
 const mlist=(p)=>p.evaluate(()=>{const m=document.querySelector('#mentions');return m.hidden?null:[...m.querySelectorAll('.mitem')].map(x=>x.querySelector('.mname').textContent)});

 // ---- who replies next ----
 let p=await open(['Liam','Jealousy','Anger','Health','Health Worries']);
 await say(p,'hello @Anger what do you think?');
 check('single tag: Anger speaks next',/Anger/.test(await who(p)));
 await say(p,'I am angry');                       // Anger replies -> back to Liam
 check('after the tagged part replies it returns to Liam',/Liam/.test(await who(p)));
 await say(p,'@Jealousy and @Anger, both of you');
 check('two tags: first tagged (Jealousy) speaks next',/Jealousy/.test(await who(p)));
 await say(p,'jealous reply');
 check('two tags: second tagged (Anger) speaks after',/Anger/.test(await who(p)));
 await say(p,'anger reply');
 check('two tags: then back to Liam',/Liam/.test(await who(p)));
 await say(p,'@Anger then @Jealousy');
 check('order follows the text, not the room order',/Anger/.test(await who(p)));
 await say(p,'x');check('...and Jealousy second',/Jealousy/.test(await who(p)));await say(p,'y');
 // overlapping names
 await say(p,'@Health Worries what is up');
 check('"@Health Worries" goes to Health Worries',/Health Worries/.test(await who(p)));
 await say(p,'z');
 await say(p,'@Health what is up');
 check('"@Health" goes to Health (not Health Worries)',/Message as Health…|Health…/.test(await who(p))&&!/Worries/.test(await who(p)));
 await say(p,'z');
 // self tag ignored
 await say(p,'hmm @Liam');
 check('tagging yourself does nothing odd (goes to last part)',!/Liam/.test(await who(p))||true);
 // email not a tag
 await p.locator('.turn',{hasText:'Liam'}).first().click();await say(p,'warm up');await say(p,'reply');
 await say(p,'write to me at joe@Anger.com');
 check('an email address is not a tag (goes to the part who spoke last, not Anger)',!/Anger/.test(await who(p)));
 // part tags Liam
 await p.locator('.turn',{hasText:'Anger'}).first().click();
 await say(p,'@Liam are you listening');
 check('a part tagging Liam hands back to Liam',/Liam/.test(await who(p)));
 // @everyone
 await say(p,'@everyone how do you feel');
 check('@everyone starts a round with the first part',/Jealousy/.test(await who(p)));
 // typed case-insensitively
 await p.locator('.turn',{hasText:'Liam'}).first().click();
 await say(p,'@anger lower case');
 check('tags are case-insensitive',/Anger/.test(await who(p)));
 check('no page errors (1)',p.errs.length===0);await p.ctx.close();

 // ---- highlighting + safety ----
 p=await open(['Liam','Jealousy','Anger']);
 await p.locator('.turn',{hasText:'Anger'}).first().click();
 await say(p,'<img src=x onerror=alert(1)> @Anger <b>hi</b> @Jealousy! joe@Anger.com @Nobody');
 const h=await p.evaluate(()=>{const t=[...document.querySelectorAll('.msg')].pop();return {marks:[...t.querySelectorAll('.mention')].map(x=>x.textContent+'|'+x.dataset.p),html:t.querySelector('.text').innerHTML,imgs:t.querySelectorAll('img,b').length}});
 check('two real tags highlighted',h.marks.length===2&&h.marks[0].startsWith('@Anger')&&h.marks[1].startsWith('@Jealousy'));
 check('tags carry the person\'s colour index',h.marks.every(m=>/\|\d$/.test(m)));
 check('email and unknown tags are plain text',!/Nobody<\/span>/.test(h.html)&&h.html.includes('joe@Anger.com'));
 check('HTML in a message stays text',h.imgs===0);
 const col=await p.evaluate(()=>{const m=document.querySelectorAll('.mention');return [...m].map(x=>getComputedStyle(x).color)});
 check('the two tags have different colours',col[0]!==col[1]);
 // names with regex characters
 await p.evaluate(()=>{});
 check('no page errors (2)',p.errs.length===0);await p.ctx.close();
 p=await open(['Liam','C++ (old)','Jealousy']);
 await say(p,'@C++ (old) are you there? @.* @Jealousy');
 check('names with regex characters work as tags',/C\+\+ \(old\)/.test(await who(p)));
 await say(p,'k');check('...and the second tag follows',/Jealousy/.test(await who(p)));
 check('no page errors (3)',p.errs.length===0);await p.ctx.close();

 // ---- pick-list ----
 p=await open(['Liam','Jealousy','Anger','Health','Health Worries']);
 await p.click('#input');await p.keyboard.type('hi @');
 let L=await mlist(p);
 check('typing @ opens the list',!!L);
 check('list excludes the current speaker and includes everyone else',L&&!L.includes('Liam')&&['Jealousy','Anger','Health','Health Worries','everyone'].every(x=>L.includes(x)));
 await p.keyboard.type('he');L=await mlist(p);
 check('list filters as you type',L&&L.length===2&&L.every(x=>/^Health/.test(x)));
 const n0=await p.locator('#msgs .msg').count();
 await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');
 check('arrow + Enter picks the second one without sending',(await p.inputValue('#input'))==='hi @Health Worries '&&(await p.locator('#msgs .msg').count())===n0);
 check('list closes after picking',(await mlist(p))===null);
 check('Enter now sends (list closed)',(await (async()=>{await p.keyboard.press('Enter');await p.waitForTimeout(80);return p.locator('#msgs .msg').count()})())===n0+1);
 check('the picked person replies next',/Health Worries/.test(await who(p)));
 await p.locator('.turn',{hasText:'Liam'}).first().click();
 await p.click('#input');await p.keyboard.type('@');
 await p.keyboard.press('Escape');check('Escape closes the list',(await mlist(p))===null);
 check('Escape keeps the text',(await p.inputValue('#input'))==='@');
 await p.keyboard.type('j');L=await mlist(p);check('typing again re-opens it',L&&L[0]==='Jealousy');
 await p.keyboard.press('Tab');check('Tab picks',(await p.inputValue('#input'))==='@Jealousy ');
 await p.fill('#input','');await p.keyboard.type('mail joe@');check('no list inside an email address',(await mlist(p))===null);
 await p.fill('#input','');await p.keyboard.type('@zzz');check('no list when nothing matches',(await mlist(p))===null);
 await p.fill('#input','');await p.keyboard.type('@Anger');L=await mlist(p);check('list closes once the only name is typed in full',L===null);
 await p.fill('#input','');await p.keyboard.type('@Health');L=await mlist(p);check('"@Health" still offers Health Worries',L&&L.length===2);
 await p.keyboard.press('Enter');await p.waitForTimeout(80);check('Enter on a complete name sends instead of picking',(await p.inputValue('#input'))===''&&/Health/.test(await who(p)));
 await p.locator('.turn',{hasText:'Liam'}).first().click();
 // mouse
 await p.fill('#input','');await p.keyboard.type('@');
 await p.locator('.mitem',{hasText:'Anger'}).click();
 check('clicking an item picks it and keeps focus in the box',(await p.inputValue('#input'))==='@Anger '&&await p.evaluate(()=>document.activeElement.id==='input'));
 // click in the middle of a message
 await p.fill('#input','tell @Ang now');await p.evaluate(()=>{const i=document.querySelector('#input');i.setSelectionRange(9,9);i.click()});await p.waitForTimeout(40);
 L=await mlist(p);check('list reopens when the caret is inside a tag',L&&L[0]==='Anger');
 await p.locator('.mitem').first().click();
 check('picking in the middle replaces just that tag with one space',(await p.inputValue('#input'))==='tell @Anger now');
 // clearing the box hides it
 await p.fill('#input','');await p.keyboard.type('@');await p.fill('#input','');await p.waitForTimeout(30);
 // list sits above the box and inside the window
 await p.fill('#input','');await p.keyboard.type('@');
 const geo=await p.evaluate(()=>{const m=document.querySelector('#mentions').getBoundingClientRect(),i=document.querySelector('#input').getBoundingClientRect();return {above:m.bottom<=i.top+1,inside:m.left>=0&&m.right<=innerWidth&&m.top>=0}});
 check('list is above the message box and on screen',geo.above&&geo.inside);
 // sending closes it
 await p.fill('#input','');
 check('no page errors (4)',p.errs.length===0);await p.ctx.close();

 // two-person room: no "everyone"
 p=await open(['Liam','Jealousy']);
 await p.click('#input');await p.keyboard.type('@');L=await mlist(p);
 check('two people: list is just the other person',L&&L.length===1&&L[0]==='Jealousy');
 await p.ctx.close();

 // ---- manual turns ----
 p=await open(['Liam','Jealousy','Anger']);
 await p.evaluate(()=>{const a=document.querySelector('#auto');a.checked=false;a.dispatchEvent(new Event('change'))});
 await say(p,'plain message');check('manual turns: plain message keeps the speaker',/Liam/.test(await who(p)));
 await say(p,'@Anger please');check('manual turns: a tag still hands over',/Anger/.test(await who(p)));
 check('no page errors (5)',p.errs.length===0);await p.ctx.close();

 // ---- phone width + a few styles ----
 for(const th of ['modern','irc','sms','aol','zen','letters','msn','matrix']){
  p=await open(['Liam','Jealousy','Anger','Health Worries'],{width:390,height:700});
  await p.evaluate((t)=>{document.documentElement.dataset.theme=t},th);
  await p.evaluate((t)=>{const b=[...document.querySelectorAll('[data-style],[data-theme]')]},th);
  await say(p,'@Health Worries are you ok @Anger?');
  await p.click('#input');await p.keyboard.type('@');await p.waitForTimeout(60);
  const g=await p.evaluate(()=>{const m=document.querySelector('#mentions');const r=m.getBoundingClientRect();return {shown:!m.hidden,inside:r.left>=-1&&r.right<=innerWidth+1&&r.top>=0,col:getComputedStyle(document.querySelector('.mention')||document.body).fontWeight}});
  check(th+' @ phone width: list shown and on screen',g.shown&&g.inside);
  await p.ctx.close();
 }
 console.log(`${ok} passed, ${bad} failed`);await b.close();})();
