const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const S='/tmp/inner-chat-shots/c-';
(async()=>{const b=await chromium.launch();const U=APP;
 const names=['Liam','Jealousy','Health Worries','Career Difficulties','Loneliness','Phone checking','Anger','Heartbreak','Hurt'];
 for(const scheme of ['light','dark']){
  const p=await (await b.newContext({viewport:{width:1000,height:760},colorScheme:scheme})).newPage();
  await p.goto(U);const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const n of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(n)}await p.click('#dlgOk');
  const rows=[];
  for(const t of ['Modern','Zen','Letters','MSN','AOL','SMS','IRC','Matrix']){
   await p.click('#styleBtn');await p.locator('.scard',{hasText:t}).first().click();await p.waitForTimeout(120);
   const mode=await p.evaluate(()=>document.querySelector('#turns').className);
   // force the initials look so every badge can be measured
   const r=await p.evaluate(()=>{
    const bar=document.querySelector('#turns');bar.classList.add('compact');
    const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d',{willReadFrequently:true});const parse=c=>{cx.clearRect(0,0,1,1);cx.fillStyle='#000';cx.fillStyle=c;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;return {r:d[0],g:d[1],b:d[2],a:d[3]/255}};
    const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
    const bgOf=e=>{for(let n=e;n;n=n.parentElement){const c=parse(getComputedStyle(n).backgroundColor);if(c.a>.5)return c}return {r:255,g:255,b:255,a:1}};
    const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
    return [...bar.querySelectorAll('.turn:not(.on)')].map(t=>{const av=t.querySelector('.av');const cs=getComputedStyle(av);const shown=cs.display!=='none';const el=shown?av:t;const fg=parse(getComputedStyle(el).color);const op=parseFloat(getComputedStyle(t).opacity);const own=parse(getComputedStyle(av).backgroundColor);const bg=shown&&own.a>.5?own:bgOf(t);
      const mix={r:fg.r*op+bg.r*(1-op),g:fg.g*op+bg.g*(1-op),b:fg.b*op+bg.b*(1-op),a:1};return +ratio(mix,bg).toFixed(1)});
   });
   rows.push(`${t.padEnd(7)} min contrast ${Math.min(...r)}:1  (${r.join(' ')})  [natural mode: ${mode||'full'}]`);
   if(t==='Matrix'||t==='Modern'){await p.screenshot({path:S+t+'-'+scheme+'.png'})}
   await p.evaluate(()=>document.querySelector('#turns').classList.remove('compact'));
  }
  console.log('--- '+scheme+' mode: contrast of initials badges (4.5 is good, 3 is the bare minimum for bold text)');console.log(rows.join('\n'));await p.close();}
 await b.close();})();
