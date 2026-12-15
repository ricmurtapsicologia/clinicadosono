const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const assert = require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const [width,height] of [[320,568],[390,844],[768,1024],[1366,768],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:8000/',{waitUntil:'domcontentloaded'});
  await page.locator('.toc-card').first().waitFor({timeout:30000});
  assert.equal(await page.locator('.toc-card').count(),28);
  await page.locator('a[href="#pacientes"]').first().click();
  await page.waitForURL('**/#pacientes');
  assert(await page.locator('#patientTitle').isVisible());
  assert(await page.locator('#homeView').isVisible());
  await page.locator('a[href="#sumario"]').last().click();
  await page.waitForURL('**/#sumario');
  assert(await page.locator('#homeView').isVisible());
  await page.locator('#homeSearch').fill('insônia');
  await page.locator('.home-result').first().waitFor();
  assert(await page.locator('.home-result').count()>0);
  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  assert.equal(await overflow(),false,'home horizontal overflow '+width);
  const chapters=await page.locator('.toc-card').evaluateAll(els=>els.map(a=>a.hash));
  await page.locator('.toc-card').first().focus();
  await page.keyboard.press('Enter');
  await page.locator('#readerView.active').waitFor();
  assert(await page.locator('#article').innerText());
  assert.equal(await overflow(),false,'reader horizontal overflow '+width);
  await page.locator('#menuBtn').click();
  assert(await page.locator('#menuSearch').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#drawer').isVisible(),false);
  assert.equal(await page.locator('#menuBtn').getAttribute('aria-expanded'),'false');
  if(width===390){
   for(const hash of chapters){
    await page.evaluate(hash=>location.hash=hash,hash);
    await page.waitForFunction(hash=>localStorage.getItem('tcci.current')===decodeURIComponent(hash.slice(1)),hash);
    assert(await page.locator('#article').innerText());
    assert(await page.locator('#audioPlay').isVisible());
    assert.equal(await overflow(),false,'chapter overflow '+hash);
   }
   await page.reload();await page.locator('#readerView.active').waitFor();
   const audio=await page.request.get('http://localhost:8000/audio/n3/chapter-01.mp3',{headers:{Range:'bytes=0-1023'}});
   assert(audio.ok(),'chapter audio missing');
   const accessibility=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
   console.log('Accessibility findings:',JSON.stringify(accessibility.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));
   assert.equal(accessibility.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,'critical/serious accessibility violations');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height);
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
