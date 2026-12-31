(()=>{
 const el=id=>document.getElementById(id);
 const standalone=matchMedia('(display-mode: standalone)');
 const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 const android=/Android/.test(navigator.userAgent);
 const installed=()=>standalone.matches||!!navigator.standalone;
 const panel=el('getApp'),install=el('install'),status=el('cacheState');
 let request=null,added=installed();
 const refresh=()=>{
  install.textContent=added?'App info':'Install app';
  el('installConfirm').hidden=added||!request;
  el('installGuide').textContent=added?'Launch Aura World from its app icon. Open it once online on this device to save the game for offline play.':
   request?'Choose Install to give Aura World its own icon and game window.':
   isIOS?'Open this link in Safari. Tap Share, then More if needed, and select Add to Home Screen. Turn on Open as Web App if shown, then tap Add. Launch the icon once while online.':
   android?'Open in Chrome. Tap the ⋮ menu and choose Install and create shortcut or Add to Home screen, then Install.':
   'In Chrome, choose ⋮, then Cast, save, and share, then Install page as app. In Edge, look for Install in the address bar or the Apps menu.';
 };
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();request=e;refresh()});
 window.addEventListener('appinstalled',()=>{added=true;request=null;refresh()});
 standalone.addEventListener?.('change',()=>{added=installed();refresh()});
 install.onclick=()=>{refresh();panel.showModal()};
 el('installConfirm').onclick=async()=>{
  let prompt=request;if(!prompt)return;
  try{await prompt.prompt();if((await prompt.userChoice).outcome==='accepted'){added=true;panel.close()}}catch{}
  request=null;refresh()
 };
 panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
 refresh();
 const report=(label,ok=false)=>{
  el('appSaved').textContent=label;status.textContent=label;status.classList.toggle('ready',ok);
  install.classList.toggle('saved',ok);install.title=label
 };
 if('serviceWorker'in navigator&&window.isSecureContext){
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(async reg=>{
   const check=async()=>{
    if(reg.installing&&!reg.active)report('Saving game files…');
    if(!reg.active&&reg.installing)reg.installing.addEventListener('statechange',e=>{
     if(e.target.state==='redundant'&&!reg.active)report('Offline save failed. Reconnect and reopen the game.')
    });
    await navigator.serviceWorker.ready;
    let ready=await Promise.all(['/','/coast.jpg','/ranges.bin','/pad36.js','/style36.css','/engine36.js'].map(path=>caches.match(path)));
    if(ready.every(Boolean))report('Ready for offline play',true);
    else report('Connect and reopen to save game files.')
   };
   await check()
  }).catch(()=>report('Offline storage unavailable in this browser.'))
 }else report('Offline storage unavailable in this browser.');
 const online=()=>{el('onlineButton').disabled=navigator.onLine===false;el('onlineButton').lastElementChild.textContent=navigator.onLine===false?'You are offline':'Invite your friends'};
 online();window.addEventListener('offline',online);window.addEventListener('online',online);

 // Low-end PCs: on the first start, read the graphics chip and pick lighter settings by itself.
 // 'lite' and 'light' = full look with Medium, Performance upscaling, no ray reflections.
 // A PC never opens in the simple phone graphics by itself: only the player turns Low-end mode on.
 // Settings the player already chose are never overwritten.
 const pcTier=(()=>{
  try{
   if(localStorage.rushPcTier)return localStorage.rushPcTier;
   const c=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'});
   let gpu='';
   if(c){const x=c.getExtension('WEBGL_debug_renderer_info');gpu=x?c.getParameter(x.UNMASKED_RENDERER_WEBGL):c.getParameter(c.RENDERER);c.getExtension('WEBGL_lose_context')?.loseContext()}
   const cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory||8;
   let tier='full';
   if(!c||/SwiftShader|llvmpipe|softpipe|Basic Render|Microsoft Basic|GMA|Mobile Intel|\bHD Graphics( \d{4})?\b(?! \d)/i.test(gpu)||cores<=2||mem<=2)tier='lite';
   else if(!/\bArc\b/.test(gpu)&&/Intel|UHD|Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega|Radeon R[2-7]|Mali|Adreno|Apple GPU|MX ?\d{3}|GT \d{3}|GTX (7|9)\d\d|GTX 10[35]0|Quadro [KMP]?\d{3,4}/i.test(gpu)||cores<=4||mem<=4)tier='light';
   localStorage.rushPcTier=tier;
   if(tier!=='full'){
    if(localStorage.rushVisual35==null)localStorage.rushVisual35=0;
    if(localStorage.rushUpscale==null)localStorage.rushUpscale=3;
    if(localStorage.rushRays==null)localStorage.rushRays=0;
   }
   return tier
  }catch{return 'full'}
 })();
 // Earlier versions turned Low-end mode on by themselves on weak PCs. Undo that once.
 try{if(!localStorage.rushLiteUndone){localStorage.rushLiteUndone='1';if(localStorage.rushPcTier==='lite'&&localStorage.rushLite==='1')localStorage.removeItem('rushLite')}}catch{}
 let liteChoice=null;try{liteChoice=localStorage.rushLite}catch{}
 const phone=isIOS||android;
 const compact=phone||location.search.includes('lite=1')||(!location.search.includes('full=1')&&liteChoice==='1');
 const stage=el('stage'),screen=el('launch'),play=el('driveNow'),how=el('installFirst'),bar=el('progress');
 const embedded=/FBAN|FBAV|Instagram|GSA\/|ChatGPT/i.test(navigator.userAgent);
 const readyLabel=()=>{stage.textContent=embedded?'For installation, open this page in Safari.':compact?(phone?'Mobile graphics':'Low-end mode')+'  ·  Pacific Islands':'Pacific Islands'};
 function installLabels(){
  how.hidden=added;el('appleSteps').hidden=added||!isIOS;
  how.textContent=isIOS?'How to install':'Install app'
 }
 const showFailure=(reason)=>{
  document.body.classList.remove('starting');screen.hidden=false;screen.classList.add('failed');
  stage.textContent=reason;
  bar.hidden=true;play.hidden=false;
  play.textContent=compact?'Retry launch':phone?'Try mobile graphics':'Try low-end mode';
  play.onclick=()=>{if(phone||compact)location.replace('/?retry='+Date.now());else{try{localStorage.rushLite='1'}catch{}location.replace('/?lite=1&retry='+Date.now())}};
  installLabels()
 };
 window.rushBoot={compact,
  website:true,leaveOut:[9,12], // publish/build-public.js changes this line: the public website leaves out some cars (by number)
  progress(label,percent){stage.textContent=label;bar.firstElementChild.style.width=percent+'%';return new Promise(done=>setTimeout(done,18))},
  fail:showFailure,
  ready(){if(!screen.classList.contains('failed'))screen.hidden=true}
 };
 how.onclick=()=>install.click();
 window.addEventListener('appinstalled',installLabels);
 const begin=()=>{
  bar.hidden=false;play.hidden=true;
  stage.textContent='Opening the garage…';
  const script=document.createElement('script');script.src='/engine36.js';
  script.onerror=()=>showFailure('The game files could not load. Connect to the internet and try again.');
  script.onload=()=>{if(!window.rushEngineStarted)showFailure('This browser could not start Aura World. Open this link in the latest version of Safari.')};
  document.body.appendChild(script)
 };
 readyLabel();installLabels();
 if(phone){play.hidden=false;play.onclick=begin}
 else begin();

 // Low-end mode switch in the pause menu (PCs only). It reloads the page; cars and money are saved already.
 const liteButton=el('gfxLite');
 const setLite=on=>{try{localStorage.rushLite=on?'1':'0'}catch{}location.replace('/'+(on?'?lite=1':'?full=1'))};
 if(liteButton){
  liteButton.hidden=phone;
  liteButton.textContent='Low-end mode · '+(compact?'On':'Off');
  liteButton.title=compact?'Back to the full graphics (reloads the game)':'Simpler graphics for weak laptops and PCs (reloads the game)';
  liteButton.onclick=()=>setLite(!compact)
 }
 // If the full graphics run slowly, offer lighter settings once, then Low-end mode.
 if(!phone&&!compact){
  let frames=0,since=0,slowRuns=0,asked=false;
  try{asked=sessionStorage.rushSlowAsked==='1'}catch{}
  const lowest=()=>{let q=0,u=1,r=2;try{q=+(localStorage.rushVisual35??2);u=+(localStorage.rushUpscale??1);r=+(localStorage.rushRays??2)}catch{}return q===0&&u===3&&r===0};
  const offer=()=>{
   asked=true;try{sessionStorage.rushSlowAsked='1'}catch{}
   const lighter=!lowest(),box=document.createElement('div');box.id='slowOffer';
   box.innerHTML='<b>The game is running slowly on this PC</b><span>'+(lighter?'Use lighter graphics settings? Nothing else changes.':'Switch to Low-end mode? Simpler graphics, same game. It reloads; your cars and money stay.')+'</span><button class="go">'+(lighter?'Lighter settings':'Low-end mode')+'</button><button>No thanks</button>';
   box.style.cssText='position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:9999;background:#111a24ee;color:#fff;border:2px solid #d4ff3a;border-radius:10px;padding:12px 16px;font:14px system-ui,sans-serif;display:flex;gap:10px;align-items:center;flex-wrap:wrap;max-width:92vw';
   const [yes,no]=box.querySelectorAll('button');
   for(const b of [yes,no])b.style.cssText='padding:7px 12px;border-radius:6px;border:1px solid #fff4;background:'+(b===yes?'#d4ff3a;color:#111':'#fff1;color:#fff')+';font-weight:700;cursor:pointer';
   no.onclick=()=>box.remove();
   yes.onclick=()=>{
    box.remove();
    if(!lighter){setLite(true);return}
    const r=window.rush;if(!r)return;
    let q=2,u=1,ra=2;try{q=+(localStorage.rushVisual35??2);u=+(localStorage.rushUpscale??1);ra=+(localStorage.rushRays??2)}catch{}
    r.quality(-q);r.upscaling(3-u);r.rays(-ra);let fog=2;try{fog=+(localStorage.rushFog??2)}catch{}r.volumetricFog?.(-fog);
    slowRuns=0;asked=false;try{sessionStorage.rushSlowAsked='0'}catch{}
   };
   document.body.appendChild(box);
   setTimeout(()=>box.isConnected&&box.remove(),30000)
  };
  const tick=t=>{
   requestAnimationFrame(tick);
   if(document.hidden||!window.rushEngineStarted||!screen.hidden){since=0;return}
   if(!since){since=t;frames=0;return}
   frames++;
   if(t-since>=8000){
    const fps=frames*1000/(t-since);since=t;frames=0;
    slowRuns=fps<26?slowRuns+1:0;
    if(slowRuns>=2&&!asked&&!document.getElementById('slowOffer'))offer()
   }
  };
  requestAnimationFrame(tick)
 }

 // Pointer capture keeps pedals held even if a thumb moves past the edge.
 const drive=el('drivePad'),strip=el('stripPad'),rail=el('rail'),knob=el('knob');
 const inputs=new Map(),held=Object.create(null);
 // Phone controls only for phones and tablets, or where a finger is the main pointer.
 // A laptop with a touchscreen also has a mouse or touchpad, so it keeps the PC screen.
 const touch=isIOS||android||matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;
 let state='',steerId=null;
 const pad=window.rushPadController={held,touch,axis:0,sync(next,air,city){
  if(next!==state){
   reset();state=next;
   drive.hidden=next!=='drive';strip.hidden=next!=='solo'&&next!=='local';
   strip.classList.toggle('dual',next==='local');
   el('resetCarBtn').hidden=true;
  }
  el('resetCarBtn').hidden=next!=='drive'||!city||!window.rushStuck;
  const stunt=el('trickBtn');
  if(stunt.dataset.air!==String(air)){
   stunt.dataset.air=String(air);stunt.textContent=air?'360°':'Drift';
   stunt.dataset.hold=air?'KeyX':'ShiftLeft'
  }
 }};
 function release(id){
  const entry=inputs.get(id);if(!entry)return;
  let {node,code}=entry;inputs.delete(id);
  if(id===steerId){steerId=null;pad.axis=0;knob.style.transform=''}
  if(!Array.from(inputs.values()).some(p=>p.code===code)){held[code]=0;node.classList.remove('pressed')}
 }
 function reset(){for(let id of inputs.keys())release(id)}
 function move(e){
  if(e.pointerId!==steerId)return;
  const rect=rail.getBoundingClientRect(),range=rect.width*.365;
  const tilt=Math.max(-1,Math.min(1,(e.clientX-rect.left-rect.width*.5)/range));
  pad.axis=Math.max(-1,Math.min(1,tilt));
  knob.style.transform='translateX('+tilt*range+'px)'
 }
 for(let node of document.querySelectorAll('[data-hold]')){
  node.addEventListener('contextmenu',e=>e.preventDefault());
  node.addEventListener('pointerdown',e=>{
   e.preventDefault();
   if(node===rail&&steerId!==null)return;
   node.setPointerCapture(e.pointerId);
   const code=node.dataset.hold;inputs.set(e.pointerId,{node,code});
   node.classList.add('pressed');held[code]=1;
   if(node===rail){steerId=e.pointerId;move(e)}
  });
  node.addEventListener('pointermove',move);
  for(let name of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(name,e=>release(e.pointerId));
 }
 document.body.classList.toggle('touch',touch);
 const root=document.documentElement;
 const nativeFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
 const bare=()=>installed()||matchMedia('(display-mode: fullscreen)').matches;
 const notice=el('screenHint');
 let hideTimer,clean=false;
 function showHint(){
  notice.textContent=isIOS?'In Safari, tap the Page Menu near the address bar, then More (…) → Hide Toolbar. Or open Aura World from your Home Screen.':'Open Aura World from your Home Screen for a view without the browser bar.';
  notice.hidden=false;clearTimeout(hideTimer);hideTimer=setTimeout(()=>notice.hidden=true,6800)
 }
 notice.onclick=()=>notice.hidden=true;
 function syncView(){
  for(const id of ['launchFull','garageFull']){
   let b=el(id);b.hidden=!nativeFull()&&bare();
   b.textContent=nativeFull()?'Exit fullscreen':'Full screen'
  }
  if(nativeFull()||bare())notice.hidden=true
 }
 async function full(toggle){
  try{
   if(nativeFull()){
    if(toggle)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
   }else if(!bare()){
    const request=root.requestFullscreen||root.webkitRequestFullscreen;
    if(!request)return toggle?showHint():undefined;
    await request.call(root,{navigationUI:'hide'})
   }
  }catch{if(toggle)showHint()}
  syncView()
 }
 function barMode(value){
  clean=value;document.body.classList.toggle('clearView',clean);
  for(const id of ['driveBar','dragBar']){
   const button=el(id);
   button.textContent=clean?'Show bar':'Hide bar';
   button.setAttribute('aria-pressed',String(clean))
  }
  if(clean)full(false)
 }
 for(const id of ['driveBar','dragBar'])el(id).onclick=()=>barMode(!clean);
 for(const id of ['launchFull','garageFull'])el(id).onclick=()=>full(true);
 document.addEventListener('fullscreenchange',syncView);
 document.addEventListener('webkitfullscreenchange',syncView);
 window.addEventListener('pageshow',syncView);
 syncView();

 window.addEventListener('blur',reset);window.addEventListener('pagehide',reset);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
})();
