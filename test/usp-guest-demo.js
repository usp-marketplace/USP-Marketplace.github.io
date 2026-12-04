/* USP Test-only Guest Demo Mode: synthetic data, no private reads or database writes. */
(()=>{'use strict';
const $=id=>document.getElementById(id);window.uspGuestDemoActive=true;
const orders=[['USP-DEMO-1042','AI Video Editing Service','In Progress','25.00'],['USP-DEMO-1038','YouTube Thumbnail Design','Completed','8.00'],['USP-DEMO-1031','Voice Over Service','Pending','12.50']];
const chats=[['Creative Studio','Seller','Your sample video edit is ready for review.','10:42 AM',true],['USP Support Demo','Support','Welcome to the USP guest preview.','Yesterday',false],['Video Creator','Buyer','Thanks, I received the sample.','Monday',false]];
let filter='all',toastTimer;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categoryLabelAliases={'IMAGE EDITING':'IMAGE EDITING TOOL','VIDEO EDITING':'VIDEO EDITING TOOL','VOICE GEN':'VOICE GENERATION TOOL','VPN':'VPN TOOLS','X':'X (TWITTER)'};
function normalizeCategoryLabels(scope=document){
 const selector='#categoryGrid .category,#uspCategoryFilters .usp-filter-category,#serviceCategory option,#uspCategoryMenu a,#uspCategoryMenu button,.usp-category-menu a,.usp-category-menu button,[data-category-label],[data-category-name]';
 scope.querySelectorAll?.(selector).forEach(el=>{
  const raw=String(el.dataset.filter||el.dataset.catFilter||el.dataset.category||el.dataset.categoryName||'').trim().toUpperCase();
  const canonical=categoryLabelAliases[raw];
  if(canonical){
   if(el.hasAttribute('data-filter'))el.dataset.filter=canonical;
   if(el.hasAttribute('data-cat-filter'))el.dataset.catFilter=canonical;
   if(el.hasAttribute('data-category'))el.dataset.category=canonical;
   if(el.hasAttribute('data-category-name'))el.dataset.categoryName=canonical;
   if(el.matches('a.category')&&el.href){try{const u=new URL(el.href,location.href);u.searchParams.set('category',canonical);el.href=u.toString();}catch(_){}}
  }
  if(el.matches('option')){
   const label=categoryLabelAliases[el.textContent.trim().toUpperCase()];
   if(label){el.textContent=label;el.value=label;}
  }else{
   const labelNode=el.querySelector('strong,span,.usp-filter-category-label,.usp-guest-menu-label,[data-category-label]')||(el.matches('[data-category-label]')?el:null);
   if(labelNode){const label=categoryLabelAliases[labelNode.textContent.trim().toUpperCase()];if(label)labelNode.textContent=label;}
  }
 });
}
normalizeCategoryLabels();
if(document.body&&!window.uspCategoryLabelObserver){
 window.uspCategoryLabelObserver=new MutationObserver(()=>normalizeCategoryLabels());
 window.uspCategoryLabelObserver.observe(document.body,{childList:true,subtree:true,characterData:true});
}
const main=()=>document.querySelector('main')||document.body;
function hideAuthUi(){
 // Public Test pages expose no login dialog or login entry point.
 document.querySelectorAll('#authOverlay,#uspMfaChallengeOverlay,#uspTestSignIn,#uspLoginButton,#uspSignupButton,[data-auth]').forEach(n=>n.remove());
 document.querySelectorAll('.navactions a,.navactions button').forEach(n=>{
  const label=(n.textContent||'').trim().toLowerCase();
  if(['log in','login','join usp','create account','sign in'].includes(label))n.remove();
 });
 const menu=$('uspAccountMenu');
 if(menu)menu.querySelectorAll('[data-auth]').forEach(n=>n.remove());
 const style=document.createElement('style');style.id='uspGuestNoLoginCss';
 style.textContent='#authOverlay,#uspMfaChallengeOverlay,[data-auth],#uspTestSignIn,#uspLoginButton,#uspSignupButton{display:none!important;visibility:hidden!important;pointer-events:none!important}';
 document.head.append(style);
 const scrub=root=>{(root||document).querySelectorAll?.('a,button,[role="button"],[data-page],[data-guest-page]').forEach(n=>{const label=(n.textContent||n.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().toLowerCase();if(/^(log in|login|sign in|signin|create account|join|join usp|register|sign up|signup)$/.test(label)||n.matches('[data-auth],#uspLoginButton,#uspSignupButton,#uspTestSignIn'))n.remove();});};
 scrub();
 if(!window.uspGuestAuthScrubber){window.uspGuestAuthScrubber=true;new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches?.('a,button,[role="button"]')){const label=(n.textContent||n.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().toLowerCase();if(/^(log in|login|sign in|signin|create account|join|join usp|register|sign up|signup)$/.test(label)||n.matches('[data-auth],#uspLoginButton,#uspSignupButton,#uspTestSignIn'))n.remove();}scrub(n);}}))).observe(document.documentElement,{childList:true,subtree:true});}
}function toast(s){let n=$('uspGuestDemoToast');if(!n){n=document.createElement('div');n.id='uspGuestDemoToast';n.style.cssText='position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:99999;background:#172033;color:white;padding:12px 18px;border-radius:12px;box-shadow:0 8px 30px #0003';document.body.append(n)}n.textContent=s;n.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,2600)}
function root(){let r=$('uspGuestDemoPage');if(!r){r=document.createElement('section');r.id='uspGuestDemoPage';r.className='wrap section';r.style.cssText='min-height:65vh;padding:24px 0 64px';main().append(r)}return r}
const metric=(a,b,c)=>'<article class="step"><small class="muted">'+esc(a)+'</small><h3>'+esc(b)+'</h3><p class="muted">'+esc(c)+'</p></article>';
const act=(label,value)=>'<button type="button" class="btn secondary" data-demo-action="'+esc(value)+'">'+esc(label)+'</button>';
const warning='<div class="step" style="border:1px solid #d97706;background:color-mix(in srgb,#f59e0b 9%,var(--surface));margin:16px 0"><strong>Guest Demo Mode</strong><p>Sample information only. No real balance, payment, order, listing, profile or message is changed. All actions are simulated.</p></div>';
function show(title,desc,body){const r=root();r.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><p class="eyebrow">USP MARKETPLACE · TEST PREVIEW</p><h2 style="margin:8px 0 4px">'+esc(title)+'</h2><p class="muted">'+esc(desc)+'</p></div><button class="btn secondary" type="button" data-demo-back>← Marketplace</button></div>'+warning+body;Array.from(main().children).forEach(n=>{const active=n===r;n.classList.toggle('hidden',!active);n.style.setProperty('display',active?'block':'none','important');});r.classList.remove('hidden');r.style.setProperty('display','block','important');document.querySelector('.hero')?.classList.add('hidden');window.uspIsolateRouteView?.(r);document.title='USP Marketplace · '+title+' · TEST';window.scrollTo(0,0)}
function dashboard(){show('Guest Dashboard','Explore USP without signing in.','<div class="categories" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">'+metric('Demo wallet balance','—','No account balance shown')+metric('Active orders','0','No sample orders')+metric('Messages','0','No sample messages')+metric('Listings','0','No sample listings')+'</div><div class="step"><h3>Explore all areas</h3><div style="display:flex;gap:8px;flex-wrap:wrap">'+[['Marketplace','marketplace'],['University','university'],['Panel','panel'],['My Shop','my-shop'],['Your Orders','your-orders'],['Received Orders','orders'],['Wallet','wallet'],['Messages','messages'],['New Listing','listing'],['Profile','profile'],['Support','support']].map(x=>act(x[0],x[1])).join('')+'</div></div>')}
async function wallet(withdrawMode=false){
 const page=$('uspWalletPage');
 if(!page){generic('My Wallet','Wallet is loading.','<p>Please refresh the Test site.</p>');return;}
 // Public Test Wallet is deliberately session-independent; show only clearly labelled demo data.
 Array.from(main().children).forEach(n=>{const active=n===page;n.classList.toggle('hidden',!active);n.style.setProperty('display',active?'block':'none','important');});
 document.querySelector('.hero')?.classList.add('hidden');
 page.classList.remove('hidden');page.removeAttribute('hidden');page.style.setProperty('display','block','important');
 const available=$('uspAvailableBalance'),held=$('uspHeldBalance');
 if(available)available.textContent='—';
 if(held)held.textContent='—';
 const cashForm=$('uspCashoutForm'),cash=cashForm?.closest('.step');
 const dep=$('uspDepositForm'),deposit=dep?.closest('.step');
 if(cashForm){cashForm.querySelectorAll('input,select').forEach(n=>{n.disabled=false;n.removeAttribute('aria-disabled');});const submit=$('uspCashoutSubmit'),msg=$('uspCashoutMessage');if(submit){submit.disabled=true;submit.textContent='Withdrawal unavailable in Guest Preview';}if(msg)msg.textContent='Guest preview only — no withdrawal request can be submitted or sent to Supabase.';if(!cashForm.dataset.uspGuestGuard){cashForm.dataset.uspGuestGuard='1';cashForm.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();if(msg)msg.textContent='Guest preview only — no withdrawal request was submitted.';},true);}}
 if(dep){
  dep.querySelectorAll('label,input,button,p,select').forEach(n=>{n.style.removeProperty('display');n.removeAttribute('aria-hidden');});
  dep.querySelectorAll('input,button,select').forEach(n=>{n.disabled=false;n.removeAttribute('aria-disabled');});
  const network=$('uspDepositNetwork'),card=$('uspDepositNetworkAddressCard');
  if(network){network.disabled=false;if(!network.value)network.value='TRC20';window.uspRenderDepositNetworkAddress?.();}
  if(card){card.style.display='flex';card.style.visibility='visible';}
  const submit=dep.querySelector('button[type="submit"],input[type="submit"]');
  if(submit){submit.textContent='Preview Deposit Submission (Demo Only)';submit.disabled=false;}
  let note=$('uspGuestWalletNotice');if(!note){note=document.createElement('div');note.id='uspGuestWalletNotice';note.className='step';dep.before(note);}
  note.innerHTML='<strong>Guest Deposit Preview</strong><p>Network addresses, QR codes, required fields and form validation are available without login. This is a demo: submitting proof does not create a payment request, upload a file, or credit any wallet. Real deposits remain tied to an authenticated account and admin approval.</p>';
 }
 if(window.uspSetWalletAccordion)window.uspSetWalletAccordion(withdrawMode?'cashout':'');
 else if(withdrawMode)page.dataset.uspWalletRequestedSection='cashout';
 document.title='USP Marketplace · My Wallet · TEST';window.scrollTo(0,0);
 if(withdrawMode)setTimeout(()=>cash?.scrollIntoView({behavior:'smooth',block:'start'}),80);
}
function orderPage(buyer){const filterId=buyer?'uspGuestYourOrdersPeriod':'uspGuestReceivedOrdersPeriod';show(buyer?'Your Orders':'Received Orders',buyer?'Buyer-side order overview.':'Seller-side received order overview.','<label for="'+filterId+'" style="display:block;font-weight:750;margin:0 0 8px">Date filter</label><select id="'+filterId+'" class="auth-input" style="max-width:280px;margin:0 0 18px"><option value="24h" selected>Last 24h</option><option value="7d">Last 7 days</option><option value="1m">Last Month</option><option value="6m">Last 6 Months</option><option value="1y">Last Year</option></select><div class="categories" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">'+metric('All orders','0','No sample orders')+metric('Pending','0','No sample orders')+metric('Completed','0','No sample orders')+metric('Total value','—','No account data shown')+'</div><div class="step"><h3>Orders</h3><p class="muted">No order records are displayed in Guest Demo Mode. Private order records are not shown in this public preview.</p></div>');const select=$(filterId);if(select)select.value='24h';}
function messages(){const filtered=chats.filter(c=>filter==='all'||(filter==='unread'&&c[4])||(filter==='seller'&&c[1]==='Seller')||(filter==='buyer'&&c[1]==='Buyer'));show('Messages','All four conversation filters are available in read-only demo mode.','<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0">'+[['all','All Message'],['unread','Unread Message'],['seller','Seller Message'],['buyer','Buyer Message']].map(f=>'<button type="button" class="btn '+(filter===f[0]?'':'secondary')+'" data-demo-filter="'+f[0]+'">'+f[1]+'</button>').join('')+'</div><div class="step"><h3>Sample conversations</h3>'+(filtered.map(c=>'<article class="my-service-item"><strong>'+esc(c[0])+' · '+esc(c[1])+'</strong><p>'+esc(c[2])+'</p><small>'+esc(c[3])+(c[4]?' · UNREAD':'')+'</small>'+act('Open sample conversation','No real conversation opened.')+'</article>').join('')||'<p>No sample conversations for this filter.</p>')+'</div><div class="step"><h3>Send message</h3><textarea class="auth-input" rows="3" placeholder="Type a demo message…"></textarea>'+act('Simulate Send','Demo only: message was not sent.')+'</div>')}
function shop(){show('My Shop','Seller dashboard preview. Personal shop data is not displayed in Guest Demo Mode.','<div class="categories" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">'+metric('Total earnings','—','No account data shown')+metric('Total listings','0','No sample listings')+metric('Completed orders','0','No sample orders')+metric('Pending orders','0','No sample orders')+'</div><div class="step"><p class="muted">No personal shop statistics or listings are displayed in Guest Demo Mode.</p></div>')}
function listing(){const names=['AI TOOL','AI VIDEOS','FACEBOOK','IMAGE EDITING TOOL','INSTAGRAM','PANEL','TIKTOK','SOMETHING ELSE','X (TWITTER)','VIDEO EDITING TOOL','VOICE GENERATION TOOL','VPN TOOLS','YOUTUBE'];show('New Listing','Preview the listing form. Nothing will be published.','<div class="step"><label>Service title</label><input class="auth-input" placeholder="Enter sample title"><label>Category</label><select class="auth-input"><option value="" selected disabled>Choose a category</option>'+names.map(n=>'<option>'+esc(n)+'</option>').join('')+'</select><label>Price (USDT)</label><input class="auth-input" type="number" placeholder="0.00"><label>Description</label><textarea class="auth-input" rows="4"></textarea><p class="muted">Demo only — no listing or file is saved.</p>'+act('Preview listing','Local listing preview only')+'</div>')}
function helpFAQ(){show('Help & FAQ','Quick answers about using USP Marketplace in Guest Demo Mode.','<div class="step"><h3>How do I find a service?</h3><p>Open Categories, choose one of the 13 marketplace categories, and review any services listed there.</p><h3>How do I publish a service?</h3><p>Open New Listing and complete the service details, category, price, delivery time and required images. Guest preview does not publish or save listings.</p><h3>How do wallet deposits work?</h3><p>Choose a supported network in My Wallet, submit the TXID and payment screenshot, and wait for USP Admin approval. A submitted proof is not an approved deposit.</p><h3>When does a paid course or Panel unlock?</h3><p>Only after USP Admin approves the payment. Guest preview does not create purchases or unlock paid content.</p><h3>How can I contact USP?</h3><p>Open Support from the menu or use the floating USP Support button. Guest preview does not create a real support ticket.</p></div>')}
function profile(){
 show('Profile Settings','Guest profile preview. Country selector is a sample demonstration only; no account information is read or saved.','<div class="step"><div style="display:flex;align-items:center;gap:14px;margin-bottom:16px"><div aria-label="Demo profile picture placeholder" style="width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:var(--surface2);font-size:30px">👤</div><div><strong>Profile Picture</strong><p class="muted">Guest Preview image · demo only</p></div></div><div class="profile-fields" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px"><label>Full Name<input class="auth-input" value="Guest Preview" readonly></label><label>Username<input class="auth-input" value="guest_preview" readonly></label><div style="position:relative"><label for="uspGuestCountrySearch">Country <small>(sample selector)</small></label><input id="uspGuestCountrySearch" class="auth-input" type="search" autocomplete="off" placeholder="Select or search your country" aria-haspopup="listbox" aria-expanded="false"><div id="uspGuestCountryOptions" role="listbox" aria-label="Sample countries" style="display:none;position:absolute;top:100%;left:0;right:0;z-index:40;max-height:240px;overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:var(--shadow);padding:5px"></div><small id="uspGuestCountryHelp" class="muted">Search 200+ countries and territories. Sample only; selection is not saved.</small></div><label>Phone <input class="auth-input" value="Not connected · Demo" readonly></label><label>Email<input class="auth-input" value="guest@example.test" readonly></label><label>Date of Birth (DOB)<input class="auth-input" value="Not set · Demo" readonly></label><label>Gender<input class="auth-input" value="Not set · Demo" readonly></label><div><strong>Profile Health Score</strong><div style="height:10px;background:#facc15;border-radius:99px;overflow:hidden;margin:10px 0"><div style="height:100%;width:0%;background:#16a34a"></div></div><strong>0% · No account score</strong></div></div><p class="muted" style="margin-top:14px">Guest Demo Mode: these sample fields do not read, reveal, or modify any real account information.</p></div>');
 const input=document.getElementById('uspGuestCountrySearch'),list=document.getElementById('uspGuestCountryOptions'),help=document.getElementById('uspGuestCountryHelp');
 if(!input||!list)return;
 let countries=[],activeIndex=-1,countriesLoading=true,pendingArrow=0,pendingEnter=false;
 const close=()=>{list.style.setProperty('display','none','important');input.setAttribute('aria-expanded','false');activeIndex=-1;};
 const render=(query='')=>{
  const q=String(query||'').trim().toLowerCase();list.replaceChildren();activeIndex=-1;
  if(countriesLoading&&!countries.length){
   const loading=document.createElement('div');loading.textContent='Loading countries…';loading.style.padding='10px';list.append(loading);
   list.style.setProperty('display','block','important');input.setAttribute('aria-expanded','true');return;
  }
  const matches=countries.filter(c=>c.name.toLowerCase().includes(q)||c.iso2.toLowerCase().includes(q)||String(c.dialCode).includes(q)).slice(0,200);
  matches.forEach((c,index)=>{
   const button=document.createElement('button');button.type='button';button.setAttribute('role','option');button.setAttribute('aria-selected','false');
   button.style.cssText='display:flex;width:100%;justify-content:space-between;gap:10px;padding:9px;border:0;border-radius:7px;background:transparent;color:var(--text);text-align:left;cursor:pointer';
   const name=document.createElement('span');name.textContent=c.name;
   const dial=document.createElement('span');dial.textContent='+'+c.dialCode;dial.style.color='var(--muted)';
   button.append(name,dial);
   button.addEventListener('mouseenter',()=>{activeIndex=index;});
   button.addEventListener('click',()=>{input.value=c.name;help.textContent='Sample calling code: +'+c.dialCode+' · This demo selection is not saved.';close();});
   list.append(button);
  });
  if(!matches.length){const empty=document.createElement('div');empty.textContent='No country found.';empty.style.padding='10px';list.append(empty);}
  list.style.setProperty('display','block','important');input.setAttribute('aria-expanded','true');
 };
 const moveActive=delta=>{
  const options=Array.from(list.querySelectorAll('[role="option"]'));if(!options.length)return false;
  activeIndex=activeIndex<0?(delta>0?0:options.length-1):(activeIndex+delta+options.length)%options.length;
  options.forEach((option,index)=>{const active=index===activeIndex;option.setAttribute('aria-selected',String(active));option.style.background=active?'var(--surface2)':'transparent';});
  options[activeIndex].scrollIntoView({block:'nearest'});return true;
 };
 input.addEventListener('focus',()=>render(input.value));
 input.addEventListener('click',()=>render(input.value));
 input.addEventListener('pointerdown',()=>render(input.value));
 input.addEventListener('input',()=>render(input.value));
 input.addEventListener('keydown',e=>{
  const options=list.querySelectorAll('[role="option"]');
  if(e.key==='Escape'){close();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();const delta=e.key==='ArrowDown'?1:-1;
   if(!options.length&&countriesLoading){pendingArrow+=delta;return;}
   moveActive(delta);return;
  }
  if(e.key==='Enter'){e.preventDefault();const current=Array.from(list.querySelectorAll('[role="option"]'));if(current.length)(current[activeIndex]||current[0]).click();else if(countriesLoading)pendingEnter=true;}
 });
 document.addEventListener('click',e=>{if(!input.parentElement.contains(e.target))close();});
 // Run a render as soon as Profile is entered so early typing has a visible loading state.
 render(input.value);
 fetch('/test/country-calling-codes.json?selector=country-v2',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('Country list unavailable');return r.json();}).then(data=>{
  countries=Array.isArray(data)?data.filter(c=>c.name&&c.iso2&&c.dialCode):[];
  countriesLoading=false;
  help.textContent=countries.length+' countries and territories available · sample only; not saved.';
  // Only refresh the currently mounted Profile control; its latest typed query is retained.
  if(input.isConnected&&document.getElementById('uspGuestCountrySearch')===input)render(input.value);
  while(pendingArrow){const delta=pendingArrow>0?1:-1;moveActive(delta);pendingArrow-=delta;}
  if(pendingEnter){pendingEnter=false;const current=Array.from(list.querySelectorAll('[role="option"]'));(current[activeIndex]||current[0])?.click();}
 }).catch(()=>{
  countriesLoading=false;help.textContent='Sample country list could not load. Refresh to try again.';
  if(input.isConnected&&document.getElementById('uspGuestCountrySearch')===input)render(input.value);
 });
}
function generic(title,desc,body){show(title,desc,body)}
async function nicheMasterPrompts(){
 const container=main();
 const existing=$('uspNicheMasterPromptsPage');
 const page=existing||document.createElement('section');
 page.id='uspNicheMasterPromptsPage';page.className='wrap section';
 Array.from(container.children).forEach(n=>{const active=n===page;n.classList.toggle('hidden',!active);n.style.setProperty('display',active?'block':'none','important');});
 if(!existing){container.append(page);page.style.setProperty('display','block','important');}
 page.innerHTML='<div class="usp-niche-head"><div><p class="eyebrow">POWERED BY USP</p><h1>Niche Master Prompts</h1><p class="muted">Browse the complete prompt library. Select a name from the A–Z index or explore the newest prompts first.</p><strong id="uspNicheTotal">Total Prompts: 1,172</strong></div></div><div class="usp-niche-layout"><aside class="usp-niche-sidebar"><h2>A–Z Prompt Names</h2><input id="uspNicheNameSearch" type="search" class="auth-input" placeholder="Search prompt names"><nav id="uspNicheNameList" aria-label="A to Z prompt names"></nav></aside><div class="usp-niche-results"><p id="uspNicheStatus" class="muted">Loading prompt library…</p><div id="uspNicheCards" class="usp-niche-cards"></div></div></div>';
 const style=document.createElement('style');style.id='uspNicheMasterStyles';style.textContent='#uspNicheMasterPromptsPage .usp-niche-head{padding:22px 0}.usp-niche-head h1{font-size:clamp(28px,4vw,40px);margin:6px 0}.usp-niche-head strong{display:inline-block;margin-top:8px}.usp-niche-layout{display:grid;grid-template-columns:minmax(220px,290px) minmax(0,1fr);gap:20px;align-items:start}.usp-niche-sidebar{position:sticky;top:16px;max-height:calc(100vh - 32px);overflow:auto;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}.usp-niche-sidebar nav{display:grid;gap:4px;margin-top:12px}.usp-niche-sidebar nav button{text-align:left;border:0;background:transparent;color:var(--text);padding:8px;border-radius:8px;cursor:pointer;white-space:normal;overflow-wrap:anywhere;word-break:normal;line-height:1.4}.usp-niche-sidebar nav button:hover{background:var(--surface2)}.usp-niche-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.usp-niche-card{min-width:0;overflow:hidden;border:1px solid var(--line);border-radius:15px;background:var(--surface)}.usp-niche-card img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;background:var(--surface2)}.usp-niche-card-body{padding:13px}.usp-niche-card h3{font-size:15px;margin:0 0 9px}.usp-niche-prompt{white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.5}.usp-niche-prompt.expanded{display:block;-webkit-line-clamp:unset}.usp-niche-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.usp-niche-actions button{border:1px solid var(--line);border-radius:9px;padding:7px 11px;background:var(--surface2);color:var(--text);cursor:pointer}@media(max-width:760px){.usp-niche-layout{grid-template-columns:1fr}.usp-niche-sidebar{position:static;max-height:260px}.usp-niche-cards{grid-template-columns:1fr}}';
 if(!$('uspNicheMasterStyles'))document.head.append(style);
 window.uspIsolateRouteView?.(page);document.title='USP Marketplace · Niche Master Prompts · TEST';window.scrollTo(0,0);
 const status=$('uspNicheStatus'),cards=$('uspNicheCards'),list=$('uspNicheNameList'),search=$('uspNicheNameSearch');
 try{
  const [response,topicResponse,fridgeResponse,titleFixResponse]=await Promise.all([fetch('/test/niche-prompts-full.json',{cache:'force-cache'}),fetch('/test/niche-prompts-unexpected-luxury.json',{cache:'no-cache'}),fetch('/test/niche-prompts-fridge-restocking-asmr.json',{cache:'no-cache'}),fetch('/test/niche-prompt-title-overrides.json',{cache:'no-store'})]);if(!response.ok)throw new Error('Prompt library file could not be loaded ('+response.status+').');if(!topicResponse.ok)throw new Error('New niche topics could not be loaded ('+topicResponse.status+').');if(!fridgeResponse.ok)throw new Error('Fridge Restocking ASMR prompts could not be loaded ('+fridgeResponse.status+').');if(!titleFixResponse.ok)throw new Error('Prompt title corrections could not be loaded ('+titleFixResponse.status+').');
  const [book,topicBook,fridgeBook,titleFixBook]=await Promise.all([response.json(),topicResponse.json(),fridgeResponse.json(),titleFixResponse.json()]);const prompts=[...(Array.isArray(fridgeBook.prompts)?fridgeBook.prompts:[]),...(Array.isArray(topicBook.prompts)?topicBook.prompts:[]),...(Array.isArray(book.prompts)?book.prompts.slice().reverse():[])];const titleFixes=new Map((Array.isArray(titleFixBook.prompts)?titleFixBook.prompts:[]).map(x=>[String(x.id),String(x.title)]));prompts.forEach(item=>{const fixed=titleFixes.get(String(item.id));if(fixed)item.title=fixed;});
  if(!prompts.length)throw new Error('No prompts were found in the library.');
  const byId=new Map();
  prompts.forEach((item,index)=>{const id=String(item.id||'niche-'+index);byId.set(id,item);});
  const uniqueNames=new Map();prompts.forEach(item=>{const title=String(item.title||'Untitled prompt').trim();const key=title.toLocaleLowerCase();if(!uniqueNames.has(key))uniqueNames.set(key,item);});
  const sorted=Array.from(uniqueNames.values()).sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),undefined,{sensitivity:'base'}));
  // Match the total to the unique titles used by both the A–Z list and cards.
  $('uspNicheTotal').textContent='Total Prompts: '+sorted.length.toLocaleString();
  function renderNames(term=''){
   list.replaceChildren();const q=term.trim().toLowerCase();
   sorted.filter(x=>String(x.title||'').toLowerCase().includes(q)).forEach(item=>{const id=String(item.id||'');const b=document.createElement('button');b.type='button';b.textContent=String(item.title||'Untitled prompt');b.title=String(item.title||'Untitled prompt');b.setAttribute('aria-label',String(item.title||'Untitled prompt'));b.addEventListener('click',()=>document.getElementById('usp-niche-'+id)?.scrollIntoView({behavior:'smooth',block:'start'}));list.append(b);});
  }
  function renderCards(){
   cards.replaceChildren();const uniqueCards=new Map();prompts.forEach((item,index)=>{const key=String(item.title||'').trim().toLocaleLowerCase();if(!uniqueCards.has(key))uniqueCards.set(key,{item,index});});Array.from(uniqueCards.values()).forEach(({item,index})=>{
    const id=String(item.id||'niche-'+index),card=document.createElement('article');card.className='usp-niche-card';card.id='usp-niche-'+id;
    const image=document.createElement('img');const isLuxuryImage=id.startsWith('usp-ulm-');image.loading=(index<8||isLuxuryImage)?'eager':'lazy';image.decoding='async';image.referrerPolicy='no-referrer';if(isLuxuryImage)image.fetchPriority='high';image.alt=String(item.title||'Niche prompt image');const src=String(item.image_url||'');if(/^https?:\/\//i.test(src))image.src=src;else{image.classList.add('usp-niche-placeholder');image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><rect width="800" height="500" fill="#e9e9e9"/><path d="M0 390L190 210l125 115 125-150 210 215H0z" fill="#d5d5d5"/><circle cx="600" cy="140" r="48" fill="#d5d5d5"/><text x="400" y="455" text-anchor="middle" font-family="Arial,sans-serif" font-size="25" fill="#777">IMAGE COMING SOON</text></svg>');}
    const body=document.createElement('div');body.className='usp-niche-card-body';const title=document.createElement('h3');title.textContent=String(item.title||'Untitled prompt');
    const prompt=document.createElement('div');prompt.className='usp-niche-prompt';prompt.textContent=String(item.prompt||'');
    const actions=document.createElement('div');actions.className='usp-niche-actions';const more=document.createElement('button');more.type='button';more.textContent='See More';more.addEventListener('click',()=>{const expanded=prompt.classList.toggle('expanded');more.textContent=expanded?'See Less':'See More';});
    const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(String(item.prompt||''));copy.textContent='Copied!';}catch(_){const ta=document.createElement('textarea');ta.value=String(item.prompt||'');document.body.append(ta);ta.select();document.execCommand('copy');ta.remove();copy.textContent='Copied!';}});
    actions.append(more,copy);body.append(title,prompt,actions);card.append(image,body);cards.append(card);
   });
  }
  search.addEventListener('input',()=>renderNames(search.value));renderNames();renderCards();status.textContent='Showing '+sorted.length.toLocaleString()+' prompts · newest first.';
 }catch(error){status.textContent='Unable to load prompts: '+(error.message||String(error));}
}
function render(p){if(p==='help')return helpFAQ();if(p==='niche-master-prompts'||p==='prompts')return nicheMasterPrompts();if(p==='dashboard')return dashboard();if(p==='categories')return guestCategories();if(p==='wallet'||p==='withdraw')return wallet(p==='withdraw');if(p==='orders')return orderPage(false);if(p==='your-orders')return orderPage(true);if(p==='messages')return messages();if(p==='my-shop')return shop();if(p==='listing')return listing();if(p==='profile')return profile();if(p==='security')return generic('Security','Guest security preview. No account authentication or security settings are accessed.','<div class="step"><h3>Security overview</h3><p>Google Authenticator, password changes and session controls are account-bound features. This public preview displays no private security data and makes no changes.</p><p class="muted">No login is available anywhere on the Test website during this phase.</p></div>');if(p==='changepassword')return generic('Change Password','Guest preview only.','<div class="step"><p>Password changes are unavailable in guest preview. No account is checked or modified.</p></div>');if(['about','terms','privacy','contact'].includes(p))return generic(({about:'About USP Marketplace',terms:'Terms & Conditions',privacy:'Privacy Policy',contact:'Contact USP'}[p]),'Public information page preview.','<div class="step"><p>This information page is available in Guest Demo Mode. No account sign-in is required.</p></div>');if(['sellerapply','selleridentity'].includes(p))return generic('Become a Service Provider','Seller application preview.','<div class="step"><h3>Application checklist</h3><p>Shop details · Identity verification · Admin review</p><p>Identity uploads and submission are disabled in guest mode.</p>'+act('Preview application','Application preview only')+'</div>');if(['support','help'].includes(p))return generic('USP Support','Support page preview.','<div class="step"><h3>How can we help?</h3><p>No ticket is submitted in guest mode.</p>'+act('Create demo support ticket','No ticket was created.')+'</div>');if(['admin','adminreports','adminwallet'].includes(p))return generic('Admin Preview','Restricted demo area.','<div class="step"><p>Admin approvals, payment reviews and private records require an authorized admin account. No admin data is displayed.</p></div>');return dashboard()}
const guestMenuItems=[
 ['EXPLORE USP','Dashboard','dashboard','dashboard'],['EXPLORE USP','Marketplace','marketplace','store'],['EXPLORE USP','University','university','book'],['EXPLORE USP','Niche Master Prompts','niche-master-prompts','lightbulb'],['EXPLORE USP','My Shop','my-shop','shop'],['EXPLORE USP','Your Order','your-orders','shopping-bag'],['EXPLORE USP','Receive Order','orders','package'],['EXPLORE USP','Profile','profile','user'],['EXPLORE USP','Become a Seller','sellerapply','badge'],['EXPLORE USP','My Wallet','wallet','wallet'],['EXPLORE USP','Message','messages','message'],['EXPLORE USP','New Listing','listing','plus-square'],['EXPLORE USP','Admin Preview','admin','shield'],['EXPLORE USP','Panel','panel','panels'],['EXPLORE USP','Security','security','lock'],['EXPLORE USP','Support','support','life-buoy'],['EXPLORE USP','Help & FAQ','help','help-circle'],['EXPLORE USP','About USP','about','info'],['EXPLORE USP','Terms & Conditions','terms','file-text'],['EXPLORE USP','Privacy Policy','privacy','file-check'],['EXPLORE USP','Contact','contact','mail']
];
const guestMenuIconSvg={
 dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
 store:'<path d="M3 9h18l-1.5-5h-15L3 9Z"/><path d="M5 9v11h14V9M9 20v-6h6v6"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
 book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z"/><path d="M4 5.5V22M8 7h8M8 11h8"/>',
 lightbulb:'<path d="M9 18h6M10 22h4"/><path d="M8.2 14.5A7 7 0 1 1 15.8 14.5c-.9.7-1.3 1.6-1.3 2.5h-5c0-.9-.4-1.8-1.3-2.5Z"/><path d="M12 2v1M4.9 4.9l.7.7M2 12h1M20.3 5.6l-.7.7M21 12h1"/>',
 shop:'<path d="M3 9h18l-1.5-5h-15L3 9Z"/><path d="M5 9v11h14V9M9 20v-6h6v6"/><path d="M3 9c0 2 3 3 4.5 0C9 12 12 12 12 9c0 3 3 3 4.5 0C18 12 21 11 21 9"/>',
 'shopping-bag':'<path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
 package:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9M7.5 5.5l9 5"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 badge:'<circle cx="12" cy="9" r="6"/><path d="m8 14-1 8 5-3 5 3-1-8"/><path d="m9.5 9 1.7 1.7 3.5-3.5"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18M16 14h5"/><circle cx="16" cy="14" r=".7"/>',
 message:'<path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.4A8.3 8.3 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z"/><path d="M8 12h8M8 8.5h5"/>',
 'plus-square':'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
 shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
 panels:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12M15 9v12"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
 'life-buoy':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="m5.6 5.6 4.3 4.3m4.2 4.2 4.3 4.3m0-12.8-4.3 4.3m-4.2 4.2-4.3 4.3"/>',
 'help-circle':'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.4 1.6c-1.2 1.1-2 1.4-2 3M12 17.5h.01"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
 'file-text':'<path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 13h8M8 17h8"/>',
 'file-check':'<path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 14l2 2 5-5"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>'
};
function guestCategories(){
 const names=['AI TOOL','AI VIDEOS','FACEBOOK','IMAGE EDITING TOOL','INSTAGRAM','PANEL','TIKTOK','SOMETHING ELSE','X (TWITTER)','VIDEO EDITING TOOL','VOICE GENERATION TOOL','VPN TOOLS','YOUTUBE'];
 show('All Categories','Browse all 13 marketplace categories. Existing approved sub-category mappings remain unchanged.','<div class="categories" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">'+names.map(n=>'<button type="button" class="step" style="text-align:left;cursor:pointer" data-demo-category="'+esc(n)+'"><strong>'+esc(n)+'</strong><p class="muted">Browse category services →</p></button>').join('')+'</div>');
}
function guestMenuBuild(){
 const old=$('uspAccountMenu');if(old)old.remove();
 let toggle=$('uspHamburger');
 if(toggle){const fresh=toggle.cloneNode(true);toggle.replaceWith(fresh);toggle=fresh;toggle.classList.remove('hidden');fresh.removeAttribute('hidden');fresh.setAttribute('aria-label','Open full guest menu');fresh.setAttribute('aria-controls','uspAccountMenu');fresh.setAttribute('aria-expanded','false');fresh.style.setProperty('display','inline-flex','important');fresh.style.setProperty('visibility','visible','important');}
 const menu=document.createElement('nav');menu.id='uspAccountMenu';menu.setAttribute('aria-label','All USP pages');menu.setAttribute('aria-hidden','true');
 menu.style.cssText='display:none;position:fixed!important;top:76px!important;left:12px!important;right:auto!important;z-index:2147483000!important;width:min(360px,calc(100vw - 24px))!important;max-height:calc(100vh - 96px)!important;overflow-y:auto!important;overscroll-behavior:contain;padding:12px!important;background:var(--surface,#fff)!important;color:var(--text,#111)!important;border:1px solid var(--line,#ddd)!important;border-radius:16px!important;box-shadow:0 18px 60px rgba(0,0,0,.32)!important;pointer-events:auto!important';
 const css=document.createElement('style');css.id='uspGuestFullMenuCss';css.textContent='#uspAccountMenu .usp-menu-section-title{padding:10px 11px 4px;color:var(--muted);font-size:11px;font-weight:900;letter-spacing:.08em}#uspAccountMenu [data-guest-page]{display:flex!important;align-items:center!important;gap:12px!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;min-height:46px;text-align:left;margin:3px 0;padding:10px 12px!important;border:0;border-radius:10px;background:transparent;color:var(--text);font-weight:850!important;font-size:15px!important;line-height:1.3;white-space:normal!important;overflow-wrap:anywhere;cursor:pointer}#uspAccountMenu .usp-guest-menu-icon{display:grid;place-items:center;flex:0 0 24px;width:24px;height:24px;color:var(--blue)}#uspAccountMenu .usp-guest-menu-icon svg{display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#uspAccountMenu .usp-guest-menu-label{display:block;min-width:0;flex:1;font-weight:850!important}#uspAccountMenu [data-guest-page]:hover,#uspAccountMenu [data-guest-page]:focus-visible{background:var(--surface2)}#uspHamburger{display:inline-flex!important;visibility:visible!important}@media(max-width:520px){#uspAccountMenu [data-guest-page]{gap:10px!important;padding:9px 10px!important;font-size:14.5px!important;min-height:44px}#uspAccountMenu .usp-guest-menu-icon{flex-basis:22px;width:22px;height:22px}#uspAccountMenu .usp-guest-menu-icon svg{width:20px;height:20px}}';
 if(!$('uspGuestFullMenuCss'))document.head.append(css);
 const heading=document.createElement('div');heading.className='usp-menu-section-title';heading.textContent='EXPLORE USP';menu.append(heading);
 guestMenuItems.forEach(([,label,page,icon],index)=>{if(index===13){const separator=document.createElement('div');separator.setAttribute('aria-hidden','true');separator.style.cssText='height:1px;background:var(--line,#d1d5db);margin:10px 4px';menu.append(separator);}const b=document.createElement('button');b.type='button';b.dataset.guestPage=page;b.dataset.page=page;if(page==='panel')b.dataset.uspPaidPanelMenu='true';b.innerHTML='<span class="usp-guest-menu-icon" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true">'+(guestMenuIconSvg[icon]||guestMenuIconSvg.info)+'</svg></span><span class="usp-guest-menu-label"></span>';b.querySelector('.usp-guest-menu-label').textContent=label;menu.append(b);});
 // Public navigation has no guest-preview or sign-in footer.
 document.body.append(menu);
 const open=()=>{menu.style.setProperty('display','block','important');menu.setAttribute('aria-hidden','false');toggle?.setAttribute('aria-expanded','true');toggle?.setAttribute('aria-label','Close full guest menu');};
 const close=()=>{menu.style.setProperty('display','none','important');menu.setAttribute('aria-hidden','true');toggle?.setAttribute('aria-expanded','false');toggle?.setAttribute('aria-label','Open full guest menu');};
 window.uspGuestMenuClose=()=>{
  const current=document.getElementById('uspAccountMenu');
  if(current){current.style.setProperty('display','none','important');current.setAttribute('aria-hidden','true');}
  const currentToggle=document.getElementById('uspHamburger');
  currentToggle?.setAttribute('aria-expanded','false');currentToggle?.setAttribute('aria-label','Open full guest menu');
 };
 window.uspGuestMenuActivate=page=>{
  window.uspGuestMenuClose();
  if(page==='categories'){guestCategories();return;}
  // Load the canonical guest route for Your Orders so menu navigation uses
  // exactly the same five-option, Last 24h-default view as a direct page load.
  if(page==='your-orders'){
   location.assign('/test/?page=your-orders');return;
  }
  // Use the same canonical URL navigation as the working Marketplace menu
  // item. This avoids stale/competing SPA handlers swallowing these routes.
  if(['dashboard','support','help','about','terms','privacy','contact'].includes(page)){
   location.assign('/test/?page='+encodeURIComponent(page));return;
  }
  if(['marketplace','university','panel','listing','sellerapply'].includes(page)&&typeof window.uspNavigate==='function'){
   window.uspNavigate(page);return;
  }
  if(page==='marketplace'){location.href='/test/?page=marketplace';return;}
  window.uspOpenGuestDemoPage?.(page);
 };
 if(!window.uspGuestMenuClickGuard){
  window.uspGuestMenuClickGuard=true;
  window.addEventListener('click',e=>{
   const target=e.target instanceof Element?e.target:null;if(!target)return;
   const currentMenu=document.getElementById('uspAccountMenu');
   const currentToggle=document.getElementById('uspHamburger');
   if(target.closest('#uspHamburger')){
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    if(currentMenu&&currentMenu.style.display!=='none'&&currentMenu.getAttribute('aria-hidden')==='false')window.uspGuestMenuClose();
    else{currentMenu?.style.setProperty('display','block','important');currentMenu?.setAttribute('aria-hidden','false');currentToggle?.setAttribute('aria-expanded','true');currentToggle?.setAttribute('aria-label','Close full guest menu');currentMenu?.querySelector('[data-guest-page]')?.focus();}
    return;
   }
   const item=target.closest('#uspAccountMenu [data-guest-page]');
   if(item){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();window.uspGuestMenuActivate?.(item.dataset.guestPage);return;}
   if(!target.closest('#uspAccountMenu'))window.uspGuestMenuClose?.();
  },true);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('uspAccountMenu')?.style.display!=='none'){window.uspGuestMenuClose?.();document.getElementById('uspHamburger')?.focus();}});
 }

}
window.uspOpenGuestDemoPage=p=>{p=String(p||'dashboard').toLowerCase();if(p==='niche')p='niche-master-prompts';if(['listing','sellerapply','university','panel'].includes(p)&&typeof window.uspNavigate==='function'){window.uspNavigate(p);return}if(p==='logout'){location.href='/test/?page=marketplace';return}if(p==='logout-all'){generic('Session Security','Guest preview has no signed-in account sessions to revoke.','<div class="step"><p>No account session is active in Guest Demo Mode. Real session controls remain protected.</p></div>');return}if(p==='marketplace'){location.href='/test/?page=marketplace';return}if(p==='university'||p==='panel'){const r=$('uspGuestDemoPage');r?.classList.add('hidden');if(window.uspNavigate)window.uspNavigate(p);else location.href='/test/?page='+p;return}const u=new URL(location.href);u.searchParams.set('page',p);history.pushState({guestDemo:true},'',u);filter='all';render(p)};
document.addEventListener('click',e=>{const t=e.target instanceof Element?e.target:null;if(!t)return;if(t.closest('#authOverlay,[data-auth]')){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return}if(t.closest('[data-demo-back]')){location.href='/test/?page=marketplace';return}const a=t.closest('[data-demo-action]');if(a){const p=a.dataset.demoAction;if(['marketplace','university','panel','my-shop','your-orders','orders','wallet','withdraw','messages','listing','profile','support'].includes(p))window.uspOpenGuestDemoPage(p);else toast(p);return}const cat=t.closest('[data-demo-category]');if(cat){const u=new URL('/test/',location.origin);u.searchParams.set('page','category');u.searchParams.set('category',cat.dataset.demoCategory);location.href=u.toString();return}const f=t.closest('[data-demo-filter]');if(f){filter=f.dataset.demoFilter;messages()}},true);
window.addEventListener('popstate',()=>{const p=new URL(location.href).searchParams.get('page')||'marketplace';if(p==='marketplace'){$('uspGuestDemoPage')?.classList.add('hidden');return}render(p)});
// The header Profile shortcut must work in Guest Demo Mode even when older account scripts attach handlers.
function enableGuestProfileShortcut(){
 const button=$('uspProfileButton');if(!button)return;
 button.classList.remove('hidden');button.removeAttribute('hidden');button.style.setProperty('display','inline-flex','important');button.style.setProperty('visibility','visible','important');button.setAttribute('aria-label','Open Profile Settings');
}
enableGuestProfileShortcut();
document.addEventListener('click',e=>{
 const target=e.target instanceof Element?e.target:null;
 const button=target?.closest('#uspProfileButton');if(!button)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 enableGuestProfileShortcut();window.uspOpenGuestDemoPage('profile');
},true);
window.addEventListener('pageshow',enableGuestProfileShortcut);
hideAuthUi();
window.uspGuestMenuBuild=guestMenuBuild;window.uspRenderNicheMasterPrompts=nicheMasterPrompts;window.dispatchEvent(new Event('usp-niche-renderer-ready'));
guestMenuBuild();
// Re-run the public guest renderers after the page modules have finished booting.
if(new URL(location.href).searchParams.get('page')==='panel')setTimeout(()=>window.uspPanelRefresh?.(),0);
const initial=new URL(location.href).searchParams.get('page');if(['wallet','withdraw','orders','your-orders','messages','my-shop','profile','security','changepassword','selleridentity','support','help','admin','adminreports','adminwallet','dashboard','niche-master-prompts','prompts'].includes(initial))render(initial);
document.addEventListener('submit',e=>{if(e.target.matches('#uspDepositForm')){e.preventDefault();e.stopImmediatePropagation();if(!e.target.checkValidity()){e.target.reportValidity();const m=$('uspDepositMessage');if(m)m.textContent='Please complete every required deposit field. Minimum deposit is 1 USDT.';return;}const m=$('uspDepositMessage');if(m)m.textContent='Guest preview only: the form is valid, but no payment request or upload was created.';toast('Demo only — no deposit was submitted.');return;}if(e.target.closest('#uspWalletPage')){e.preventDefault();e.stopImmediatePropagation();toast('Guest demo: real wallet submissions are disabled.');return}if(e.target.closest('#uspGuestDemoPage')){e.preventDefault();toast('Demo mode: nothing was submitted or saved.')}},true);
console.info('USP Guest Demo Mode active: synthetic data only; no private reads or database writes.');
})();