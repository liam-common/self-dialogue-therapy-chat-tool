const APP=process.env.APP||'file://'+require('path').resolve(__dirname,'..','index.html');
const {chromium}=require('playwright');const FILE=APP;
const long='she\'ll never get back to where she was after everything. I know it, and I think she knows it based on the last communication we\'ve had.';
const variants={
 'A  current (#msgs flex:1 0 auto)':'',
 'B  #msgs flex:none; min-height:100%':'#msgs{flex:none;min-height:100%}',
 'C  B + content-visibility on messages':'#msgs{flex:none;min-height:100%}.msg{content-visibility:auto;contain-intrinsic-size:auto 60px}',
 'D  B + #msgs as plain block':'#msgs{flex:none;min-height:100%;display:block}.msg{content-visibility:auto;contain-intrinsic-size:auto 60px}',
};
(async()=>{const b=await chromium.launch();
 for(const theme of ['Modern','IRC']){for(const [name,css] of Object.entries(variants)){
  if(theme==='IRC'&&name.startsWith('D'))continue;
  const ctx=await b.newContext({viewport:{width:1200,height:800},deviceScaleFactor:2});const p=await ctx.newPage();await p.goto(FILE);
  const i=p.locator('#peopleList input');await i.nth(0).fill('Liam');await i.nth(1).fill('Anger');await p.click('#dlgOk');await p.click('#styleBtn');await p.locator('.scard',{hasText:theme}).first().click();
  if(css)await p.addStyleTag({content:css});
  await p.evaluate(({long})=>{const inp=document.querySelector('#input');for(let k=0;k<1200;k++){inp.value=(k%3?long:'short one')+' '+k;document.querySelector('#send').click()}},{long});await p.waitForTimeout(600);
  const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');const m=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  const a=await m();await p.evaluate(({long})=>{const inp=document.querySelector('#input');for(let k=0;k<100;k++){inp.value=long+' '+k;document.querySelector('#send').click()}},{long});await p.waitForTimeout(300);const z=await m();
  console.log(theme.padEnd(7),name.padEnd(40),'ms/send',((z.TaskDuration-a.TaskDuration)*10).toFixed(1),'| layout ms/send',((z.LayoutDuration-a.LayoutDuration)*10).toFixed(1),'| layouts/send',((z.LayoutCount-a.LayoutCount)/100).toFixed(1));
  await ctx.close();}}
 await b.close();})();
