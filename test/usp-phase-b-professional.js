/* USP Test Phase B — UI-only improvements. Does not enable authentication or write data. */
(()=>{'use strict';
if(window.uspPhaseBProfessionalLoaded)return;
window.uspPhaseBProfessionalLoaded=true;
const NS='http://www.w3.org/2000/svg';
const paths={
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 moon:'<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.6 8.6 0 1 0 20.5 14.2Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
 user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
 video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
 sparkles:'<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15ZM5 2l.7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8-1.8-.7 1.8-.7L5 2Z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
 chart:'<path d="M4 19V5m0 14h17"/><path d="m7 15 4-4 3 2 6-7"/>',
 bot:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12h.01M16 12h.01M9 16h6"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/>',
 camera:'<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3"/>',
 music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
 dollar:'<path d="M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6"/>',
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 x:'<path d="m18 6-12 12M6 6l12 12"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 eyeoff:'<path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7c1.2 0 2.3-.2 3.3-.6"/>',
 bag:'<path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 scissors:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.2 8.2 12 12M8.2 15.8 20 4"/>',
 phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
 palette:'<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 1.7-4.3 1.8 1.8 0 0 1 1.3-3.1H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z"/><path d="M7.5 10h.01M10 7h.01M15 7.5h.01M17 10h.01"/>',
 monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 pencil:'<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/><path d="m14 7 3 3"/>',
 shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
 card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20m-15 5h4"/>',
 zap:'<path d="m13 2-3 8h7l-6 12 2-9H6l7-11Z"/>',
 tag:'<path d="M20 13 13 20 3 10V3h7l10 10Z"/><circle cx="7.5" cy="7.5" r="1"/>',
 refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.5-3"/>',
 headphones:'<path d="M3 13v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="12" width="5" height="8" rx="2"/><rect x="17" y="12" width="5" height="8" rx="2"/>',
 cap:'<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c4 3 8 3 12 0v-5m4-2v6"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
 briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3m-13 5h18m-11 0v2h4v-2"/>',
 wallet:'<path d="M3 6a2 2 0 0 1 2-2h14v16H5a2 2 0 0 1-2-2V6Z"/><path d="M3 8h16m-4 5h.01"/>',
 message:'<path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.7A8.3 8.3 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z"/>',
 package:'<path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z"/><path d="m3 8 9 5 9-5m-9 5v8m-4-16 9 5"/>',
 clipboard:'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2m-6 6h6m-6 4h6m-6 4h4"/>',
 alert:'<path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>'
};
function icon(name){
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','usp-svg-icon');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.innerHTML=paths[name]||paths.sparkles;return svg;
}
function setIcon(el,name,label){
 if(!el)return;
 const svg=icon(name);el.replaceChildren(svg);
 if(label)el.append(document.createTextNode(label));
 el.dataset.uspIconized='true';
}
const categoryIcons={'AI TOOL':'sparkles','AI VIDEOS':'bot','FACEBOOK':'user','IMAGE EDITING TOOL':'image','INSTAGRAM':'camera','PANEL':'chart','TIKTOK':'music','Other':'plus','X (TWITTER)':'message','VIDEO EDITING TOOL':'video','VOICE GENERATION TOOL':'mic','VPN TOOLS':'lock','YOUTUBE':'video'};
const emojiIcons={'🎬':'video','✦':'sparkles','🔔':'bell','🏪':'briefcase','🌐':'globe','📈':'chart','✨':'sparkles','🤖':'bot','🖼':'image','📸':'camera','📊':'chart','♪':'music','➕':'plus','🎙':'mic','🔒':'lock','💰':'dollar','📍':'pin','✕':'x','✓':'check','📷':'camera','🤳':'user','☀':'sun','☾':'moon','★':'star','👁':'eye','🙈':'eyeoff','🛍':'bag','✉':'mail','✂':'scissors','▶':'video','📱':'phone','🎨':'palette','💻':'monitor','✍':'pencil','👤':'user','🛡':'shield','💳':'card','⚡':'zap','🏷':'tag','🔄':'refresh','🎧':'headphones','🎓':'cap','♟':'user'};
function leadingIcon(el,name){
 if(!el||el.dataset.uspIconized==='true')return;
 const text=(el.textContent||'').trim();const first=Array.from(text)[0];
 if(!emojiIcons[first])return;
 const label=text.slice(first.length).replace(/^[\uFE0F\uFE0E]\s*/,'');
 setIcon(el,emojiIcons[first]||name,label);
}
function refreshIcons(root=document){
 const hamburger=root.querySelector?.('#uspHamburger');if(hamburger&&hamburger.dataset.uspIconized!=='true')setIcon(hamburger,'menu');
 const theme=root.querySelector?.('#themeToggle');if(theme){const dark=document.documentElement.dataset.theme==='dark';if(theme.dataset.uspIconized!=='true'||!theme.querySelector('svg'))setIcon(theme,dark?'sun':'moon');}
 const profile=root.querySelector?.('.usp-profile-icon');if(profile&&profile.dataset.uspIconized!=='true')setIcon(profile,'user');
 const support=root.querySelector?.('#uspSupportFab');if(support&&support.dataset.uspIconized!=='true')setIcon(support,'mail',' USP Support');
 const notification=root.querySelector?.('#uspNotificationBell');if(notification&&notification.dataset.uspIconized!=='true'){Array.from(notification.childNodes).forEach(n=>{if(n.nodeType===3)n.remove();});notification.insertBefore(icon('bell'),notification.firstChild);notification.insertBefore(document.createTextNode(' Notifications '),notification.querySelector('#uspNotificationCount'));notification.dataset.uspIconized='true';}
 const map=root.querySelector?.('#uspOpenLocationMap');if(map&&map.dataset.uspIconized!=='true')setIcon(map,'pin',' Select Location on Map');
 const close=root.querySelector?.('#uspCloseLocationMap');if(close&&close.dataset.uspIconized!=='true')setIcon(close,'x');
 root.querySelectorAll?.('.caticon').forEach(el=>{if(el.dataset.uspIconized==='true')return;const cat=el.closest('[data-filter]')?.dataset.filter||'';setIcon(el,categoryIcons[cat]||'sparkles');});
 root.querySelectorAll?.('.hero-art .float').forEach(el=>leadingIcon(el));
 root.querySelectorAll?.('.usp-camera-btn').forEach(el=>leadingIcon(el,'camera'));
 root.querySelectorAll?.('.usp-eye').forEach(el=>{const name=/hide/i.test(el.getAttribute('aria-label')||'')?'eyeoff':'eye';if(el.dataset.uspIconized!=='true'||!el.querySelector('svg'))setIcon(el,name);});
 root.querySelectorAll?.('.usp-panel-feature-icon').forEach((el,i)=>{if(el.dataset.uspIconized==='true')return;setIcon(el,['zap','tag','refresh','headphones'][i%4]);});
 root.querySelectorAll?.('.usp-tick').forEach(el=>{if(el.dataset.uspIconized!=='true')setIcon(el,'check');});
 root.querySelectorAll?.('.servicevisual').forEach(el=>{if(el.querySelector('img')||el.dataset.uspIconized==='true')return;leadingIcon(el);});
 root.querySelectorAll?.('.usp-account-icon').forEach(el=>{if(el.dataset.uspIconized==='true')return;const first=Array.from((el.textContent||'').trim())[0];if(emojiIcons[first])leadingIcon(el);});
 root.querySelectorAll?.('.usp-course-preview strong,.usp-lesson strong,#uspTikTokActivation h2,#uspPanelLocked h2').forEach(el=>{if(el.dataset.uspIconized==='true')return;const t=(el.textContent||'').trim();if(t.startsWith('🔒'))leadingIcon(el,'lock');});
 root.querySelectorAll?.('[aria-label="Demo profile picture placeholder"]').forEach(el=>{if(el.dataset.uspIconized!=='true')setIcon(el,'user');});
 root.querySelectorAll?.('#uspAppIdentityStatus,#uspAuthenticatorStatus').forEach(el=>{if(el.dataset.uspIconized==='true')return;const t=(el.textContent||'').trim();if(t.startsWith('✓'))leadingIcon(el,'check');});
 root.querySelectorAll?.('[style*="background:#16a34a"]').forEach(el=>{if(el.dataset.uspIconized!=='true'&&(el.textContent||'').trim()==='✓')setIcon(el,'check');});
}
const tabPages=[['overview','Overview','dashboard'],['profile','Profile','profile'],['wallet','Wallet','wallet'],['orders','Orders','your-orders'],['messages','Messages','messages'],['seller','Seller','my-shop']];
let dashboardTabsActive=false,activeTab='overview',originalOpen=window.uspOpenGuestDemoPage;
function addDashboardTabs(){
 if(!dashboardTabsActive)return;
 const root=document.getElementById('uspGuestDemoPage');
 const wallet=document.getElementById('uspWalletPage');
 const hosts=activeTab==='wallet'&&wallet?[wallet,root]:[root,wallet];
 hosts.forEach(host=>{
  if(!host)return;
  let nav=host.querySelector('.usp-dashboard-tabs');
  if(!nav){
   nav=document.createElement('div');nav.className='usp-dashboard-tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Dashboard sections');
   const header=host.firstElementChild;if(header)header.after(nav);else host.prepend(nav);
  }
  if(!nav.children.length){
   tabPages.forEach(([key,label])=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.dataset.uspDashboardTab=key;b.textContent=label;nav.append(b);});
  }
  nav.querySelectorAll('[data-usp-dashboard-tab]').forEach(b=>b.setAttribute('aria-selected',String(activeTab===b.dataset.uspDashboardTab)));
  refreshIcons(host);
 });
}
if(typeof originalOpen==='function'){
 window.uspOpenGuestDemoPage=function(page){
  const p=String(page||'dashboard').toLowerCase();
  if(p==='dashboard'){dashboardTabsActive=true;activeTab='overview';}
  else if(dashboardTabsActive&&['profile','wallet','your-orders','messages','my-shop'].includes(p)){activeTab=p==='your-orders'?'orders':p==='my-shop'?'seller':p;}
  else dashboardTabsActive=false;
  const result=originalOpen.apply(this,arguments);
  if(dashboardTabsActive){
   addDashboardTabs();
   const u=new URL(location.href);u.searchParams.set('page','dashboard');history.replaceState(history.state,'',u);
  }
  return result;
 };
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-usp-dashboard-tab]');if(!b)return;
 e.preventDefault();e.stopPropagation();
 const key=b.dataset.uspDashboardTab;const row=tabPages.find(x=>x[0]===key);if(!row)return;
 window.uspOpenGuestDemoPage(row[2]);
});
const rootMain=document.querySelector('main')||document.body;
const loadingTimers=new WeakMap();
function scanLoading(root=document){
 root.querySelectorAll?.('main *').forEach(el=>{
  const value=(el.textContent||'').trim();
  if(!/\bloading\b/i.test(value)||value.length>180){
   if(el.classList.contains('usp-loading-message')){clearTimeout(loadingTimers.get(el));loadingTimers.delete(el);el.classList.remove('usp-loading-message');el.removeAttribute('aria-busy');}
   return;
  }
  if(el.children.length||loadingTimers.has(el))return;
  el.classList.add('usp-loading-message');el.setAttribute('aria-live','polite');el.setAttribute('aria-busy','true');
  const timer=setTimeout(()=>{
   if(!el.isConnected)return;
   const current=(el.textContent||'').trim();
   if(/\bloading\b/i.test(current)){
    el.classList.remove('usp-loading-message');el.removeAttribute('aria-busy');el.setAttribute('role','alert');
    el.textContent='This section could not be loaded. Please refresh the page and try again.';
   }else{el.classList.remove('usp-loading-message');el.removeAttribute('aria-busy');}
   loadingTimers.delete(el);
  },25000);
  loadingTimers.set(el,timer);
 });
}
function showGlobalError(){
 const active=Array.from(rootMain.children).find(el=>!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none')||rootMain;
 if(active.querySelector?.('.usp-phase-b-error'))return;
 const box=document.createElement('div');box.className='usp-phase-b-error';box.setAttribute('role','alert');
 const title=document.createElement('strong');title.textContent='This section encountered a problem.';
 const detail=document.createElement('span');detail.textContent='Some content may not have loaded. Refresh the page and try again.';
 const button=document.createElement('button');button.type='button';button.className='btn secondary';button.textContent='Refresh page';button.addEventListener('click',()=>location.reload());
 box.append(title,detail,button);active.prepend(box);
}
window.addEventListener('error',()=>showGlobalError());
window.addEventListener('unhandledrejection',()=>showGlobalError());
function ensureGuestTrustSection(){
 if(!window.uspGuestDemoActive)return;
 const page=new URL(location.href).searchParams.get('page');
 if(page&&page!=='marketplace')return;
 const categories=document.getElementById('categories');
 const section=document.getElementById('uspTrustSection');
 if(!categories||!section)return;
 const anchor=categories.closest('section')||categories;
 if(anchor.nextElementSibling!==section)anchor.after(section);
 section.classList.remove('hidden');
 section.removeAttribute('hidden');
 section.style.setProperty('display','block','important');
}
const observer=new MutationObserver(records=>{
 refreshIcons(document);
 scanLoading(document);
 addDashboardTabs();
 ensureGuestTrustSection();
});
observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
refreshIcons(document);scanLoading(document);addDashboardTabs();ensureGuestTrustSection();
if(new URL(location.href).searchParams.get('page')==='dashboard'&&typeof originalOpen==='function')window.uspOpenGuestDemoPage('dashboard');
console.info('USP Phase B professional UI enhancements active on Test only.');
})();