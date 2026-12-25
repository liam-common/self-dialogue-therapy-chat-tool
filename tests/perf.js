const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
// Performance profile per style: idle cost, cost per sent message, cost per keystroke, with 12 people and 300 messages.
const {chromium}=require('playwright');const FILE=process.argv[2]||APP;
const names=['Liam','Jealousy','Loneliness','Phone checking','Anger','Heartbreak','Hurt','Guilt','Joy','Fear','Shame','Over-eating'];
const long='she\'ll never get back to where she was after everything. I know it, and I think she knows it based on the last communication we\'ve had.';
(async()=>{const b=await chromium.launch();const rows=[];
 for(const theme of ['Modern','Zen','Letters','MSN','AOL','SMS','IRC','Matrix']){
  const ctx=await b.newContext({viewport:{width:1200,height:800},deviceScaleFactor:2});const p=await ctx.newPage();await p.goto(FILE);
  const i=p.locator('#peopleList input');await i.nth(0).fill(names[0]);await i.nth(1).fill(names[1]);for(const nm of names.slice(2)){await p.click('#addPerson');await p.locator('#peopleList input').last().fill(nm)}await p.click('#dlgOk');
  await p.click('#styleBtn');await p.locator('.scard',{hasText:theme}).first().click();await p.waitForTimeout(200);
  await p.evaluate(({long})=>{const inp=document.querySelector('#input');for(let k=0;k<300;k++){inp.value=(k%3?long:'short one')+' '+k;document.querySelector('#send').click()}},{long});await p.waitForTimeout(400);
  const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');
  const m=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  const d=(a,b2)=>({task:(b2.TaskDuration-a.TaskDuration)*1000,script:(b2.ScriptDuration-a.ScriptDuration)*1000,layout:(b2.LayoutDuration-a.LayoutDuration)*1000,style:(b2.RecalcStyleDuration-a.RecalcStyleDuration)*1000,layouts:b2.LayoutCount-a.LayoutCount,styles:b2.RecalcStyleCount-a.RecalcStyleCount});
  // idle for 4 seconds
  let a=await m();await p.waitForTimeout(4000);let z=await m();const idle=d(a,z);
  // 40 sends
  a=await m();for(let k=0;k<40;k++){await p.evaluate(({long,k})=>{const inp=document.querySelector('#input');inp.value=long+' '+k;inp.dispatchEvent(new Event('input'));document.querySelector('#send').click()},{long,k});}await p.waitForTimeout(150);z=await m();const send=d(a,z);
  // 120 keystrokes
  await p.click('#input');a=await m();await p.keyboard.type('the quick brown fox jumps over the lazy dog '.repeat(3),{delay:0});await p.waitForTimeout(100);z=await m();const key=d(a,z);
  // scrolling: 30 wheel ticks, count frames and slow frames
  const fr=await p.evaluate(()=>new Promise(res=>{const ts=[];let n=0;const f=t=>{ts.push(t);if(++n<90)requestAnimationFrame(f);else{const dt=ts.slice(1).map((x,i)=>x-ts[i]);res({avg:dt.reduce((a,b)=>a+b,0)/dt.length,slow:dt.filter(x=>x>24).length,max:Math.max(...dt)})}};requestAnimationFrame(f)}));
  await p.mouse.move(500,300);const scrollP=p.evaluate(()=>new Promise(res=>{const ts=[];let n=0;const f=t=>{ts.push(t);if(++n<60)requestAnimationFrame(f);else{const dt=ts.slice(1).map((x,i)=>x-ts[i]);res({avg:+(dt.reduce((a,b)=>a+b,0)/dt.length).toFixed(1),slow:dt.filter(x=>x>24).length,max:Math.round(Math.max(...dt))})}};requestAnimationFrame(f)}));
  for(let k=0;k<20;k++){await p.mouse.wheel(0,-150);await p.waitForTimeout(16)}const sc=await scrollP;
  const nodes=await p.evaluate(()=>document.getElementsByTagName('*').length);
  rows.push({theme,idleCPUmsPerSec:+(idle.task/4).toFixed(1),idleLayouts:idle.layouts,msPerSend:+(send.task/40).toFixed(2),layoutsPerSend:+(send.layouts/40).toFixed(1),msPerKey:+(key.task/132).toFixed(2),layoutsPerKey:+(key.layouts/132).toFixed(1),scrollAvgFrameMs:sc.avg,scrollSlowFrames:sc.slow,scrollMaxFrameMs:sc.max,nodes});
  await ctx.close();}
 console.table(rows);await b.close();})();
