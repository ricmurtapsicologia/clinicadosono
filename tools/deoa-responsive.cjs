const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
fs.mkdirSync('reports/visual',{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const [width,height] of [[320,568],[360,800],[390,844],[412,915],[430,932],[768,1024],[1280,720],[1366,768],[1920,1080],[2560,1440],[844,390]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'}); const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:8000/',{waitUntil:'domcontentloaded'});
  await page.locator('.toc-card').first().waitFor({state:'attached',timeout:30000});
  assert.equal(await page.locator('.toc-card').count(),28); assert.equal(await page.locator('.toc-group').count(),7); for(const [name,meta] of Object.entries(JSON.parse(fs.readFileSync('assets/mobile/manifest.json','utf8')))){const res=await page.request.head('http://localhost:8000/assets/mobile/'+name);assert(res.ok(),'missing photo '+name);const digest=require('node:crypto').createHash('sha256').update(fs.readFileSync('assets/mobile/'+name)).digest('hex');assert.equal(digest,meta.sha256);}
  await page.waitForFunction(()=>document.querySelector('.cover-photo')?.naturalWidth>0);
  await page.waitForFunction(()=>{const link=document.querySelector('link[rel="stylesheet"][href="assets/design/fonts.css"]');return link?.media==='all'&&!!link.sheet});
  await page.evaluate(async()=>{await Promise.all([document.fonts.load('600 32px "Cormorant Garamond"'),document.fonts.load('400 16px Inter')]);await document.fonts.ready;});
  const system=await page.evaluate(()=>{const root=getComputedStyle(document.documentElement), hero=getComputedStyle(document.querySelector('.hero')), title=getComputedStyle(document.querySelector('#heroTitle')), cta=getComputedStyle(document.querySelector('.hero .btn.primary')),footer=getComputedStyle(document.querySelector('#homeView .footer'));return {palette:['--midnight','--deep-slate','--champagne','--lavender','--ivory'].map(n=>root.getPropertyValue(n).trim().toUpperCase()),spacing:['--s1','--s2','--s3','--s4','--s5','--s6','--s8'].map(n=>root.getPropertyValue(n).trim()),hero:hero.backgroundColor,footer:footer.backgroundColor,cta:cta.backgroundColor,body:getComputedStyle(document.body).backgroundColor,heading:title.fontFamily,text:getComputedStyle(document.body).fontFamily,fonts:[...document.fonts].map(f=>({family:f.family,status:f.status}))}});
  assert.deepEqual(system.palette,['#141C30','#34445D','#D5B88E','#E4DFEB','#F8F3E9']);
  assert.deepEqual(system.spacing,['8px','16px','24px','32px','40px','48px','64px']);
  assert.equal(system.hero,'rgb(20, 28, 48)');assert.equal(system.footer,system.hero);assert.equal(system.cta,'rgb(213, 184, 142)');assert.equal(system.body,'rgb(248, 243, 233)');
  assert(system.heading.includes('Cormorant Garamond'));assert(system.text.includes('Inter'));assert(system.fonts.some(f=>f.family.includes('Cormorant Garamond')&&f.status==='loaded'));assert(system.fonts.some(f=>f.family.includes('Inter')&&f.status==='loaded'));
  console.log('Design system PASS',width,height);

  assert.equal(await page.locator('.hero').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(20, 28, 48)');
  const copy=await page.locator('.hero-copy').boundingBox(), cover=await page.locator('.cover').boundingBox();
  assert(copy&&cover);
  if(width>=760) assert(copy.x+copy.width<=cover.x+1,'desktop: copy must be left of photo');
  else assert(cover.y+cover.height<=copy.y+1,'mobile: photo must precede copy');
  for(const photo of await page.locator('#homeView .editorial-picture img').all()){await photo.scrollIntoViewIfNeeded();await photo.evaluate(img=>img.decode());assert(await photo.evaluate(img=>img.naturalWidth>0));}
  assert.equal(await page.locator('#homeView svg.cover-art,#homeView svg.patient-art').count(),0);
  assert.equal(await page.locator('.hero .actions a,.hero .actions button').count(),1);
  const outlines=await page.locator('#homeView a,#homeView button,#homeView input').evaluateAll(els=>els.filter(e=>e.getClientRects().length&&!e.matches(':focus-visible')&&getComputedStyle(e).outlineStyle!=='none'&&parseFloat(getComputedStyle(e).outlineWidth)>0).map(e=>e.id||e.textContent.trim().slice(0,45)));assert.deepEqual(outlines,[],'nonfocused controls must not display focus outline');
  await page.keyboard.press('Tab');await page.keyboard.press('Tab');const focused=await page.evaluate(()=>document.activeElement.matches(':focus-visible')&&getComputedStyle(document.activeElement).outlineStyle!=='none');assert(focused,'keyboard focus must remain visible');await page.evaluate(()=>document.activeElement.blur());
  assert.equal(await page.locator('.toc-group[open]').count(),0);
  const photoIds=await page.locator('#homeView .editorial-picture img').evaluateAll(els=>els.map(x=>new URL(x.currentSrc).pathname.split('/').pop()));
  assert.deepEqual(photoIds,[width<=640?'night-640.webp':'night-1280.webp',width<=759?'morning-r2-640.webp':'morning-r2-960.webp',width<=759?'study-r2-640.webp':'study-r2-960.webp',width<=640?'care-640.webp':'care-960.webp']);
  const frames=await page.locator('.journey-card .editorial-picture img').evaluateAll(els=>els.map(e=>({natural:e.naturalWidth/e.naturalHeight,display:e.clientWidth/e.clientHeight,fit:getComputedStyle(e).objectFit})));
  for(const frame of frames){assert(Math.abs(frame.natural-(width<=759?4/3:16/9))<.01,'source aspect ratio');assert(Math.abs(frame.display-frame.natural)<.025,'secondary cropping');assert.equal(frame.fit,'contain');}
  if(width===390){await page.locator('.journey-grid').screenshot({path:'reports/visual/journeys-390.png',animations:'disabled'});}

  await page.evaluate(()=>scrollTo(0,0));
  const header=await page.locator('.home-header').boundingBox(),brand=await page.locator('.home-header .brand').boundingBox();
  assert(brand.x>=0&&brand.x+brand.width<=width+1&&brand.y>=header.y&&brand.y+brand.height<=header.y+header.height+1,'brand clipped');
  if(width<760){const b=await page.locator('#homeMenuBtn').boundingBox();assert(b.x>=brand.x+brand.width&&b.x+b.width<=width+1,'mobile menu overlaps');await page.locator('#homeMenuBtn').click();assert(await page.locator('#homeNav').isVisible());await page.keyboard.press('Escape');assert(!(await page.locator('#homeNav').isVisible()));}
  const clipped=await page.locator('#homeView .hero-copy,#heroTitle,.hero .actions,.home-stats,.journey-card').evaluateAll(els=>els.filter(e=>{const r=e.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2}).map(e=>e.className||e.id));
  assert.deepEqual(clipped,[],'clipped mobile elements');
  await page.screenshot({path:'reports/visual/fold-'+width+'x'+height+'.png',fullPage:false,animations:'disabled'});
  await page.screenshot({path:'reports/visual/home-'+width+'x'+height+'.png',fullPage:true,animations:'disabled'});
  if(width===390||width===1366){const home=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();console.log('Home accessibility:',JSON.stringify(home.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));assert.equal(home.violations.filter(v=>['critical','serious'].includes(v.impact)).length,0,'home accessibility violations');}
  await page.locator('.hero .actions a[href="#jornadas"]').click();await page.waitForURL('**/#jornadas');await page.locator('.journey-card[href="#pacientes"]').click();
  await page.waitForURL('**/#pacientes');
  assert(await page.locator('#patientTitle').isVisible());
  assert(await page.locator('#homeView').isVisible());
  if(width<760)await page.locator('#homeMenuBtn').click();await page.locator('.home-nav a[href="#sumario"]').click();
  await page.waitForURL('**/#sumario');
  assert(await page.locator('#homeView').isVisible());
  await page.locator('#homeSearch').fill('insônia');
  await page.locator('.home-result').first().waitFor();
  assert(await page.locator('.home-result').count()>0);
  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  assert.equal(await overflow(),false,'home horizontal overflow '+width);
  const chapters=await page.locator('.toc-card').evaluateAll(els=>els.map(a=>a.hash));
  await page.locator('.toc-group summary').first().click();assert.equal(await page.locator('.toc-group[open]').count(),1);await page.locator('.toc-card').first().focus();
  await page.keyboard.press('Enter');
  await page.locator('#readerView.active').waitFor();
  assert(await page.locator('#article').innerText());
  const reading=await page.locator('#article').evaluate(el=>{const c=getComputedStyle(el),r=document.createElement('span');r.style.cssText='position:absolute;visibility:hidden;width:72ch;font:inherit';el.append(r);const measure=r.getBoundingClientRect().width;r.remove();return {content:el.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight),measure,font:c.fontFamily}});
  assert(reading.font.includes('Inter'));assert(reading.content<=reading.measure+3,'reading measure exceeds 72ch');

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
