/* USP route repair: data-driven category cards and filters. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const cfg=window.USP_SUPABASE_CONFIG;
 const db=cfg?.url&&cfg?.anonKey?window.uspGetSupabaseClient?.():null;
 const subcats={
  'AI TOOL':['Google Flow AI','Poe AI','OpenAI','Gemini','ChatGPT','Claude','Muse AI','Anti Gravity','Grok AI','DeepSeek','Microsoft Copilot','Perplexity AI','Midjourney','Runway','Sora','Character AI','Suno','NotebookLM','Meta AI'],
  'AI VIDEOS':[],
  'FACEBOOK':['Facebook ID','Facebook Page','Facebook Criteria Page','Facebook Services','Facebook Monetize Account','Facebook Monetize ID'],
  'IMAGE EDITING TOOL':['Adobe Express','Adobe Firefly','Adobe Fresco','Adobe Illustrator','Adobe Lightroom','Adobe Photoshop','Canva','Clipchamp','Figma','Freepik','GIMP','Krita','Leonardo AI','Midjourney','PicWish','Picsart','Pixlr','Procreate','Remove.bg'],
  'INSTAGRAM':['Instagram Account','Instagram Services','Instagram Monetize Account'],
  'PANEL':['SMM Panel'],
  'TIKTOK':['TikTok Account','TikTok Monetize Account','TikTok Services','TikTok Shop'],
  'X (TWITTER)':['X Account','X Monetize Account','X Services'],
  'VIDEO EDITING TOOL':['Adobe After Effects','Adobe Premiere Pro','CapCut','DaVinci Resolve','Final Cut Pro','Filmora','InShot','Kinemaster','Runway','Veed.io'],
  'VOICE GENERATION TOOL':['ElevenLabs','Murf AI','Speechify Studio','WellSaid Labs','Fliki','PlayHT','TTSMaker','Fish Audio','Hume Octave','NaturalReader'],
  'VPN TOOLS':['Surfshark','NordVPN','Proton VPN','ExpressVPN','CyberGhost','Private Internet Access','IPVanish','Windscribe','Mullvad VPN','PrivadoVPN'],
  'YOUTUBE':['YouTube Channel','YouTube Monetize Channel','YouTube Services']
 };
 const norm=v=>String(v||'').trim().toUpperCase().replace(/TWEETER/g,'TWITTER').replace(/PANNEL/g,'PANEL');
 let pending=null, activeSub='';
 function setRoute(page,category){
  const u=new URL(location.href);u.searchParams.set('page',page);
  if(category)u.searchParams.set('category',category);else u.searchParams.delete('category');
  history.pushState({uspPage:page,category},'',u);
 }
 function hideMarketplace(){
  const main=document.querySelector('main');
  if(main)Array.from(main.children).forEach(n=>n.classList.add('hidden'));
  document.querySelector('.hero')?.classList.add('hidden');
 }
 function categoryRoute(value,write=true){
  const cat=norm(value||new URL(location.href).searchParams.get('category'));
  if(!cat)return;
  const page=$('uspCategoryPage'),title=$('uspCategoryTitle'),subtitle=$('uspCategorySubtitle'),opts=$('uspSubcategoryOptions'),grid=$('uspCategoryServiceGrid');
  const sourceGrid=$('serviceGrid');
  if(!page||!grid||!sourceGrid){console.error('USP category page or catalogue markup missing');return;}
  window.uspSelectedCategory=cat;activeSub='';
  // Price filters are category-local: every newly opened category starts unfiltered.
  const minInput=$('uspCategoryMin'),maxInput=$('uspCategoryMax');
  if(minInput)minInput.value='';
  if(maxInput)maxInput.value='';
  if(title)title.textContent=cat;
  if(subtitle)subtitle.textContent='Browse approved '+cat+' services on USP Marketplace.';
  const sourceCards=()=>Array.from(sourceGrid.querySelectorAll('[data-live-service="true"]'));
  // The catalogue query is asynchronous. Do not show a false empty state before it completes.
  if(!window.uspPublicServicesLoaded){
   if(opts){opts.replaceChildren();const loading=document.createElement('p');loading.className='muted';loading.textContent='Loading sub-categories…';opts.append(loading);}
   grid.replaceChildren();const loading=document.createElement('div');loading.className='muted';loading.style.cssText='grid-column:1/-1;padding:28px;text-align:center';loading.textContent='Loading approved services…';grid.append(loading);
   const count=$('uspCategoryResultCount');if(count)count.textContent='Loading services…';
   hideMarketplace();page.classList.remove('hidden');page.removeAttribute('hidden');page.style.setProperty('display','block','important');
   if(write)setRoute('category',cat);
   document.title='USP Marketplace · '+cat;window.scrollTo(0,0);
   return;
  }
  const categoryCards=()=>sourceCards().filter(card=>{
   const sourceCategory=norm(card.dataset.category||card.querySelector('[data-category]')?.dataset.category||'');
   return sourceCategory===cat;
  });
  // Build filters from the approved rows actually loaded from Supabase.
  // This prevents stale/static category maps from inventing phantom buttons.
  const availableSubcategories=[...new Set(categoryCards().map(card=>String(card.dataset.subcategory||'').trim()).filter(Boolean))]
   .sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'}));
  if(opts){
   opts.replaceChildren();
   if(availableSubcategories.length){
    const all=document.createElement('button');all.type='button';all.className='usp-subcategory-option active';all.dataset.subcategory='';all.textContent='All sub-categories';opts.append(all);
    availableSubcategories.forEach(value=>{const b=document.createElement('button');b.type='button';b.className='usp-subcategory-option';b.dataset.subcategory=value;b.textContent=value;opts.append(b);});
   }else{
    const note=document.createElement('p');note.className='muted';note.textContent='Sub-categories will be added later.';opts.append(note);
   }
  }
  let activePriceFilter=null;
  function render(){
   grid.replaceChildren();
   grid.style.setProperty('display','grid','important');
   grid.style.setProperty('visibility','visible','important');
   grid.style.setProperty('opacity','1','important');
   const found=categoryCards().filter(card=>{
    if(activeSub&&norm(card.dataset.subcategory||'')!==norm(activeSub))return false;
    if(!activePriceFilter)return true;
    const price=Number(card.dataset.price||0);
    return Number.isFinite(price)&&
     (activePriceFilter.min===null||price>=activePriceFilter.min)&&
     (activePriceFilter.max===null||price<=activePriceFilter.max);
   });
   found.forEach(card=>{
    const clone=card.cloneNode(true);
    // Marketplace filter state belongs to the source grid, not the category copy.
    clone.className='service';
    clone.removeAttribute('hidden');clone.removeAttribute('aria-hidden');
    clone.style.cssText='display:block!important;visibility:visible!important;opacity:1!important;width:100%;min-width:0';
    clone.querySelectorAll('[hidden]').forEach(node=>node.removeAttribute('hidden'));
    clone.querySelectorAll('.hidden').forEach(node=>node.classList.remove('hidden'));
    clone.querySelectorAll('*').forEach(node=>{
     node.style.removeProperty('display');node.style.removeProperty('visibility');node.style.removeProperty('opacity');
    });
    grid.append(clone);
   });
   const count=$('uspCategoryResultCount');if(count)count.textContent=found.length+' service'+(found.length===1?'':'s');
   if(!found.length){
    const empty=document.createElement('div');empty.className='empty';empty.style.cssText='display:block!important;grid-column:1/-1;padding:28px;text-align:center;border:1px dashed var(--line);border-radius:14px;color:var(--muted)';empty.textContent=activePriceFilter?'No services match this price range.':'No services yet in this category. Approved listings will appear here when available.';grid.append(empty);
   }
  }
  if(opts)opts.onclick=e=>{const b=e.target.closest('[data-subcategory]');if(!b)return;activeSub=b.dataset.subcategory;opts.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render();};
  const apply=()=>{
   const rawMin=String(minInput?.value??'').trim(),rawMax=String(maxInput?.value??'').trim();
   const min=rawMin===''?null:Number(rawMin),max=rawMax===''?null:Number(rawMax);
   activePriceFilter={min:Number.isFinite(min)?min:null,max:Number.isFinite(max)?max:null};
   render();
  };
  if($('uspCategoryPriceApply'))$('uspCategoryPriceApply').onclick=apply;
  if($('uspCategoryReset'))$('uspCategoryReset').onclick=()=>{
   if(minInput)minInput.value='';
   if(maxInput)maxInput.value='';
   activePriceFilter=null;activeSub='';
   opts?.querySelectorAll('button').forEach((x,i)=>x.classList.toggle('active',i===0));render();
  };
  hideMarketplace();page.classList.remove('hidden');page.removeAttribute('hidden');page.style.setProperty('display','block','important');
  render();if(write)setRoute('category',cat);
  document.title='USP Marketplace · '+cat;window.scrollTo(0,0);
 }
 window.uspRenderCategoryRoute=categoryRoute;
 function loginPrompt(message){
  let notice=$('uspGuestAccessNotice');
  if(!notice){notice=document.createElement('div');notice.id='uspGuestAccessNotice';notice.setAttribute('role','status');notice.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:80;width:min(560px,calc(100vw - 28px));padding:14px 18px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--text);box-shadow:var(--shadow);font-weight:650;text-align:center';document.body.append(notice);}
  notice.textContent=message+' Use Log in or Join USP in the header when you are ready.';
 }
 async function currentUser(){
  if(false||!db)return null;
  const {data,error}=await db.auth.getUser();if(error)throw error;return data?.user||null;
 }
 async function sellerRoute(write=true){
  if(false){undefined?.('sellerapply');return;}
  if(write)setRoute('sellerapply');
  let user=null;try{user=await currentUser();}catch(e){console.error(e);}
  if(!user){pending='sellerapply';loginPrompt('Log in to continue. After login, USP will open your Seller Application form.');return;}
  hideMarketplace();
  const page=$('uspSellerApplicationPage');
  if(!page){loginPrompt('Seller application form is temporarily unavailable. Please refresh the USP Marketplace.');return;}
  page.classList.remove('hidden');page.removeAttribute('hidden');page.style.setProperty('display','block','important');
  if(typeof window.uspForceAccountRoute==='function')window.uspForceAccountRoute('sellerapply',false);
  if(typeof window.uspLoadSellerApplication==='function')window.uspLoadSellerApplication();
  document.title='USP Marketplace · Become a Seller';window.scrollTo(0,0);
 }
 async function supportChat(){
  if(false){undefined?.('support');return;}
  let user=null;try{user=await currentUser();}catch(e){console.error(e);}
  if(!user){pending='support';loginPrompt('Log in to open USP Support Chat. After login, the support chat will open automatically.');return;}
  const modal=$('uspChatModal');
  if(!modal){if($('uspSupportBox')){$('uspSupportBox').classList.remove('hidden');return;}alert('USP Support Chat is unavailable. Please refresh.');return;}
  modal.classList.remove('hidden');modal.style.display='flex';
  if(typeof window.uspOpenChat==='function'){
   try{await window.uspOpenChat('support',null,null);}
   catch(e){const msg=$('uspChatMessages');if(msg)msg.textContent='Support chat error: '+e.message;}
  }else{const msg=$('uspChatMessages');if(msg)msg.textContent='Support chat is loading. Please try again in a moment.';}
 }
 function openFooterInfo(label){/* footer is already handled by the earlier patch */}
 function routeFromUrl(){
  const u=new URL(location.href),p=u.searchParams.get('page');
  if(p==='security'){
   if(typeof window.uspNavigate==='function')window.uspNavigate('security');
   else console.error('USP Security route requested before the central router is ready.');
  }
  else if(p==='category')categoryRoute(u.searchParams.get('category'),false);
  else if(p==='sellerapply')sellerRoute(false);
  else if(p==='marketplace'||!p){
   $('uspCategoryPage')?.classList.add('hidden');
   if(typeof window.uspNavigate==='function'&&p==='marketplace')window.uspNavigate('marketplace');
   else{document.querySelector('.hero')?.classList.remove('hidden');$('categories')?.classList.remove('hidden');$('services')?.classList.remove('hidden');$('how')?.classList.remove('hidden');$('join')?.classList.remove('hidden');}
  }
 }
 // Window capture phase runs before legacy document-level capture handlers.
 window.addEventListener('click',e=>{
  const target=e.target instanceof Element?e.target:null;if(!target)return;
  if(target.closest('#profileSecurityOpen')){
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   if(typeof window.uspNavigate==='function')window.uspNavigate('security');
   return;
  }
  const catLink=target.closest('#categoryGrid a.category');
  if(catLink){e.preventDefault();e.stopImmediatePropagation();categoryRoute(catLink.dataset.filter||catLink.querySelector('strong')?.textContent||catLink.textContent);return;}
  if(target.closest('#uspCategoryBack')){
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   if(typeof window.uspNavigate==='function')window.uspNavigate('marketplace');
   const main=document.querySelector('main');
   if(main)Array.from(main.children).forEach(node=>node.classList.toggle('hidden',!['categories','services','join','uspTrustSection'].includes(node.id)));
   ['categories','services','join','uspTrustSection'].forEach(id=>$(id)?.classList.remove('hidden'));
   $('uspCategoryPage')?.classList.add('hidden');
   document.querySelector('.hero')?.classList.remove('hidden');
   const u=new URL(location.href);u.searchParams.set('page','marketplace');u.searchParams.delete('category');history.replaceState({uspPage:'marketplace'},'',u);
   window.scrollTo({top:0,behavior:'instant'});
   setTimeout(()=>$('categories')?.scrollIntoView({behavior:'smooth',block:'start'}),80);
   return;
  }
  const seller=target.closest('#uspSellerHeaderButton,#uspBecomeSellerLink,a[href="#seller-application"],a[href="#join"],[data-page="sellerapply"],[data-launch-page="sellerapply"]');
  if(seller){e.preventDefault();e.stopImmediatePropagation();sellerRoute(true);return;}
  const supportButton=target.closest('#uspOpenSupportChat,#uspSupportOpenChat,[data-open-support-chat],button');
  if(supportButton&&(/open support chat/i.test(supportButton.textContent||''))){e.preventDefault();e.stopImmediatePropagation();supportChat();return;}
 },true);
 window.addEventListener('popstate',routeFromUrl);
 if(db)db.auth.onAuthStateChange((event,session)=>{
  if(!session?.user||!pending)return;
  const next=pending;pending=null;
  setTimeout(()=>{if(next==='sellerapply')sellerRoute(false);else if(next==='support')supportChat();},250);
 });
 window.addEventListener('usp-public-services-loaded',()=>{
  const u=new URL(location.href);
  if(u.searchParams.get('page')==='category')categoryRoute(u.searchParams.get('category'),false);
 });
 function boot(){
  const u=new URL(location.href),page=u.searchParams.get('page');
  if(page==='security'){
   if(typeof window.uspNavigate==='function')window.uspNavigate('security');
   else console.error('USP Security route requested before the central router is ready.');
  }
  else if(page==='category')categoryRoute(u.searchParams.get('category'),false);
  else if(page==='sellerapply')sellerRoute(false);
  // Normalize legacy seller links so their destination is explicit and inspectable.
  document.querySelectorAll('#uspSellerHeaderButton,#uspBecomeSellerLink,a[href="#seller-application"],a[href="#join"]').forEach(a=>a.setAttribute('href','?page=sellerapply'));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();