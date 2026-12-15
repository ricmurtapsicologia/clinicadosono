const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
fs.mkdirSync('reports/visual',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const [width,height] of [[320,568],[390,844],[430,932],[768,1024],[1280,720],[1366,768],[1920,1080],[2560,1440],[844,390]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}); const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:8000/',{waitUntil:'domcontentloaded'});
  await page.locator('.toc-card').first().waitFor({timeout:30000});
  assert.equal(await page.locator('.toc-card').count(),28); assert.equal(await page.locator('.toc-group').count(),7); for(const path of ['night-640','night-1280','morning-640','book-640']){const res=await page.request.head('http://localhost:8000/assets/premium/'+path+'.webp');assert(res.ok(),'missing photo '+path)}
  await page.waitForFunction(()=>document.querySelector('.cover-photo')?.naturalWidth>0);
  assert.equal(await page.locator('svg.cover-art,svg.patient-art').count(),0,'editorial illustrations must not compete with photographs');
  const photoPaths = await page.locator('.cover-photo,.journey-card img').evaluateAll(nodes=>nodes.map(n=>new URL(n.currentSrc||n.src,location.href).pathname.split('/').pop()));
  assert.deepEqual(photoPaths,[width<=600?'night-640.webp':'night-1280.webp','morning-640.webp','book-640.webp'],'photographic inventory changed');
  const crypto=require('node:crypto');
  for(const [name,expected] of Object.entries({'night-640.webp':'0374423ebf0501769dc7f5434039cbb94916ee94','night-1280.webp':'891452378a727cd9402694a68c1df2c0ae4f6431','morning-640.webp':'0acc6b5067137cb1667229f22ea811d505a7f9d7','book-640.webp':'d0d2d3163a7fbd5dc9015ae4bfa3e67ca365d366'})){const b=fs.readFileSync('assets/premium/'+name);const hash=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');assert.equal(hash,expected,'unreviewed photograph replacement '+name)}

  assert.equal(await page.locator('.hero').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(16, 24, 40)');
  const copy=await page.locator('.hero-copy').boundingBox(), cover=await page.locator('.cover').boundingBox();
  assert(copy&&cover);
  if(width>=760) assert(copy.x+copy.width<=cover.x+1,'desktop: copy must be left of photo');
  else assert(copy.y+copy.height<=cover.y+1,'mobile: copy must precede photo');
  for(const photo of await page.locator('.journey-card img').all()){await photo.scrollIntoViewIfNeeded();await photo.evaluate(img=>img.decode());assert(await photo.evaluate(img=>img.naturalWidth>0));}
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:'reports/visual/home-'+width+'x'+height+'.png',fullPage:true,animations:'disabled'});
  if(width===390||width===1366){const home=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();console.log('Home accessibility:',JSON.stringify(home.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));assert.equal(home.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,'home accessibility violations');}
  await page.locator('.hero-copy a[href="#pacientes"]').click();
  await page.waitForURL('**/#pacientes');
  assert(await page.locator('#patientTitle').isVisible());
  assert(await page.locator('#homeView').isVisible());
  await page.locator('.home-nav a[href="#sumario"]').click();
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
  await page.locator('#fontUp').click(); assert.equal(await page.evaluate(()=>localStorage.getItem('tcci.font')),'1.1'); await page.locator('#themeToggle').click(); assert(await page.locator('body').evaluate(el=>el.classList.contains('dark-reader'))); await page.locator('#themeToggle').click(); await page.locator('#favoriteToggle').click(); assert.equal(await page.locator('#favoriteToggle').getAttribute('aria-pressed'),'true'); await page.locator('#favoriteToggle').click(); await page.locator('#menuBtn').click();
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
   for(let i=1;i<=28;i++){const audio=await page.request.head('http://localhost:8000/audio/n3/chapter-'+String(i).padStart(2,'0')+'.mp3');assert(audio.ok(),'chapter audio missing '+i)}
   const accessibility=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
   console.log('Accessibility findings:',JSON.stringify(accessibility.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));
   assert.equal(accessibility.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,'critical/serious accessibility violations');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height);
  await context.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
