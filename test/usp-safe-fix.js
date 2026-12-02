/* USP TEST SAFE CORE PATCH — isolated to /test/ */
(() => {
 'use strict';
 const cfg=window.USP_SUPABASE_CONFIG;
 if(!cfg?.url||!cfg?.anonKey||!window.supabase){console.error('USP safe patch: Supabase client config missing');return;}
 const sb=window.supabase.createClient(cfg.url,cfg.anonKey);
 const $=id=>document.getElementById(id);
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const categories=['AI VIDEOS','FACEBOOK','TIKTOK','YOUTUBE','INSTAGRAM','VIDEO EDITING TOOL','VOICE EDITING TOOL','IMAGE EDITING TOOL','AI TOOL','VPN TOOLS','VOICE OVER SERVICE','TWITTER','PANEL','SOMETHING ELSE'];
 const subs={
  'AI VIDEOS':['AI video generation','AI video editing','AI avatars','AI reels & shorts','AI animation'],
  FACEBOOK:['Facebook accounts','Facebook pages','Facebook monetization','Facebook ads','Facebook followers & engagement'],
  TIKTOK:['TikTok accounts','TikTok monetization','TikTok followers & views','TikTok videos','TikTok shop'],
  YOUTUBE:['YouTube channels','YouTube monetized channels','YouTube subscribers','YouTube views & watch time','YouTube videos','YouTube thumbnails'],
  INSTAGRAM:['Instagram accounts','Instagram pages','Instagram followers','Instagram reels','Instagram engagement'],
  'VIDEO EDITING TOOL':['Editing software','Subscriptions & licenses','Templates & presets','Plugins & effects'],
  'VOICE EDITING TOOL':['Audio editing software','Voice changer tools','Noise removal','Subscriptions & licenses'],
  'IMAGE EDITING TOOL':['Photo editing software','AI image tools','Templates & presets','Subscriptions & licenses'],
  'AI TOOL':['AI subscriptions','AI writing tools','AI image tools','AI automation','AI assistants'],
  'VPN TOOLS':['VPN accounts','VPN subscriptions','Dedicated IP','VPN setup'],
  'VOICE OVER SERVICE':['English voice over','Urdu voice over','AI voice over','Commercial narration'],
  TWITTER:['Twitter/X accounts','Twitter/X followers','Twitter/X engagement','Twitter/X monetization'],
  PANEL:['SMM panel services','Panel API','Panel setup','Panel balance'],
  'SOMETHING ELSE':['Other digital services','Consulting','Setup & support']
 };
 let me=null, currentSupport=null, busy=false;
 const main=document.querySelector('main')||document.body;
 function ensurePage(id,title,subtitle=''){
  let p=$(id);if(!p){p=document.createElement('section');p.id=id;p.className='wrap section';p.innerHTML='<div class="sectionhead"><div><h2>'+safe(title)+'</h2><p>'+safe(subtitle)+'</p></div><button class="btn secondary" type="button" data-safe-back>← Back</button></div><div class="step" data-safe-content>Loading…</div>';main.append(p);}
  return p;
 }
 function showOnly(page){
  const ids=['accountDashboard','uspMessagesPage','uspReceivedOrdersPage','uspWalletPage','uspAdminReports','uspAdminChatInbox','uspSupportAdmin','uspProfilePage','uspCategoryPage','uspSellerApplicationPage','uspSellerIdentityPage','uspListingPage','uspSafePage'];
  ids.forEach(id=>$(id)?.classList.add('hidden'));
  document.querySelector('.hero')?.classList.add('hidden');
  ['how','join'].forEach(id=>$(id)?.classList.add('hidden'));
  page?.classList.remove('hidden');
  if(page){page.style.removeProperty('display');page.scrollIntoView({behavior:'instant',block:'start'});}
 }
 function authRequired(){if(!me){openAuth('login');return false;}return true;}
 function openAuth(mode='login'){
  const overlay=$('authOverlay');if(!overlay)return;
  overlay.classList.remove('hidden');
  const login=$('loginTab'),signup=$('signupTab');
  if(mode==='signup')signup?.click();else login?.click();
 }
 window.uspSafeOpenAuth=openAuth;
 async function getUser(){const {data,error}=await sb.auth.getUser();if(error)throw error;me=data.user||null;return me;}
 function status(el,msg){if(el)el.textContent=msg;}
 function setUrl(page,extra={}){const u=new URL(location.href);u.searchParams.set('page',page);Object.entries(extra).forEach(([k,v])=>u.searchParams.set(k,v));history.pushState({safePage:page},'',u);}
 async function navigate(page,opts={}){
  if(['profile','listing','messages','orders','wallet','sellerapply','support'].includes(page)&&!authRequired())return;
  const map={profile:'uspProfilePage',listing:'uspListingPage',messages:'uspMessagesPage',orders:'uspReceivedOrdersPage',wallet:'uspWalletPage',sellerapply:'uspSellerApplicationPage',support:'uspSafePage',category:'uspSafePage',about:'uspSafePage',terms:'uspSafePage',privacy:'uspSafePage'};
  if(!map[page])return;
  const p=$(map[page]);
  if(p)showOnly(p);else showOnly(ensurePage(map[page],page));
  if(!opts.noUrl)setUrl(page,opts.extra||{});
  if(page==='profile')await loadProfile();
  if(page==='messages')await loadMessages();
  if(page==='orders')await loadOrders();
  if(page==='wallet')await loadWallet();
  if(page==='sellerapply'){const a=$('uspSellerApplicationPage');if(a){a.classList.remove('hidden');a.style.removeProperty('display');}const st=$('uspSellerAppStatus');if(st)st.textContent='Complete your seller application. Your application remains pending until admin approval.';}
  if(page==='listing'){
   const p=$('uspListingPage');if(p){p.classList.remove('hidden');p.style.removeProperty('display');}
   const f=$('serviceForm');if(f){f.classList.remove('hidden');f.style.removeProperty('display');}
  }
  if(page==='category')await loadCategory(opts.category||new URLSearchParams(location.search).get('category')||'');
 }
 window.uspSafeNavigate=navigate;
 function buildProfilePage(){
  let page=$('uspProfilePage');
  if(!page){page=document.createElement('section');page.id='uspProfilePage';page.className='wrap section hidden';page.innerHTML='<div class="sectionhead"><div><h2>Profile Settings</h2><p>Manage your personal and account information.</p></div><button class="btn secondary" type="button" data-safe-back>← Back</button></div><div class="step" style="max-width:780px;margin:auto"><form id="uspSafeProfileForm" class="profile-form"><div class="profile-fields"><div class="profile-field"><label>Full name</label><input id="safeFullName" class="auth-input" required maxlength="100"></div><div class="profile-field"><label>Username</label><input id="safeUsername" class="auth-input" maxlength="40"></div><div class="profile-field"><label>Country</label><input id="safeCountry" class="auth-input" maxlength="80"></div><div class="profile-field"><label>Phone</label><input id="safePhone" class="auth-input" type="tel" maxlength="30"></div><div class="profile-field"><label>Email</label><input id="safeEmail" class="auth-input" type="email" readonly></div><div class="profile-field"><label>Date of birth</label><input id="safeDob" class="auth-input" type="date"></div><div class="profile-field profile-field-full"><label>Profile picture</label><input id="safeAvatar" class="auth-input" type="file" accept="image/png,image/jpeg,image/webp"><img id="safeAvatarPreview" alt="Profile picture preview" style="display:none;width:96px;height:96px;object-fit:cover;border-radius:50%;margin-top:10px"></div></div><button class="btn" type="submit">Save Profile</button><p id="safeProfileStatus" class="auth-message" role="status"></p></form><hr><button class="btn secondary" type="button" id="safeChangePassword">Change Password</button></div>';main.append(page);}
  return page;
 }
 async function loadProfile(){
  const page=buildProfilePage();showOnly(page);const form=$('uspSafeProfileForm');status($('safeProfileStatus'),'Loading profile…');
  try{
   const user=await getUser();if(!user)throw new Error('Please log in again.');
   const {data,error}=await sb.from('profiles').select('id,full_name,username,country,phone,date_of_birth,avatar_url,avatar_path,account_type,is_seller').eq('id',user.id).maybeSingle();if(error)throw error;
   const p=data||{};
   $('safeFullName').value=p.full_name||user.user_metadata?.full_name||'';
   $('safeUsername').value=p.username||'';
   $('safeCountry').value=p.country||'';
   $('safePhone').value=p.phone||user.user_metadata?.phone_number||'';
   $('safeEmail').value=user.email||'';
   $('safeDob').value=p.date_of_birth||'';
   const avatar=p.avatar_url||(p.avatar_path?sb.storage.from('usp-listing-images').getPublicUrl(p.avatar_path).data.publicUrl:'');
   if(avatar){$('safeAvatarPreview').src=avatar;$('safeAvatarPreview').style.display='block';}
   status($('safeProfileStatus'),'');
  }catch(e){status($('safeProfileStatus'),'Profile load failed: '+e.message);}
 }
 document.addEventListener('change',e=>{if(e.target.id==='safeAvatar'){const f=e.target.files?.[0];if(f){const u=URL.createObjectURL(f);$('safeAvatarPreview').src=u;$('safeAvatarPreview').style.display='block';}}});
 document.addEventListener('submit',async e=>{
  if(e.target.id!=='uspSafeProfileForm')return;e.preventDefault();e.stopImmediatePropagation();
  const msg=$('safeProfileStatus');status(msg,'Saving profile…');
  try{
   const user=await getUser();if(!user)throw new Error('Please log in again.');
   const row={id:user.id,full_name:$('safeFullName').value.trim(),username:$('safeUsername').value.trim()||null,country:$('safeCountry').value.trim()||null,phone:$('safePhone').value.trim()||null,date_of_birth:$('safeDob').value||null};
   const file=$('safeAvatar').files?.[0];
   if(file){
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>5242880)throw new Error('Profile image must be JPG, PNG or WEBP and up to 5 MB.');
    const path=user.id+'/avatar-'+Date.now()+'.'+(file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg');
    const {error:upErr}=await sb.storage.from('usp-listing-images').upload(path,file,{upsert:true,contentType:file.type});if(upErr)throw upErr;
    row.avatar_path=path;row.avatar_url=sb.storage.from('usp-listing-images').getPublicUrl(path).data.publicUrl;
   }
   const {error}=await sb.from('profiles').upsert(row,{onConflict:'id'});if(error)throw error;
   status(msg,'Profile saved successfully.');
  }catch(err){status(msg,'Save failed: '+err.message);}
 },true);
 document.addEventListener('click',e=>{if(e.target.closest('#safeChangePassword')){const u=new URL(location.href);u.searchParams.set('page','changepassword');history.pushState({},'',u);if(window.uspForceAccountRoute)window.uspForceAccountRoute('changepassword',false);else{const p=$('uspChangePasswordPage');if(p){showOnly(p);p.classList.remove('hidden');}}}});
 function renderList(target,items,empty){target.replaceChildren();if(!items.length){target.textContent=empty;return;}items.forEach(item=>target.append(item));}
 async function loadMessages(){
  const target=$('uspConversationList');if(!target)return;target.textContent='Loading messages…';
  try{
   const user=await getUser();if(!user)throw new Error('Please log in again.');
   const timeout=p=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('Database request timed out. Please retry.')),9000))]);
   const {data,error}=await timeout(sb.from('usp_conversations').select('id,kind,subject,updated_at,buyer_id,seller_id,service_id,order_id').or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('updated_at',{ascending:false}).limit(100));if(error)throw error;
   if(!data?.length){target.textContent='No conversations yet. Your messages will appear here.';return;}
   target.replaceChildren();
   const ids=data.map(c=>c.id);
   const mr=await timeout(sb.from('usp_messages').select('conversation_id,body,sender_id,created_at,attachment_path').in('conversation_id',ids).order('created_at',{ascending:false}).limit(500));if(mr.error)throw mr.error;
   const latest={};(mr.data||[]).forEach(m=>{if(!latest[m.conversation_id])latest[m.conversation_id]=m;});
   for(const c of data){
    const other=c.buyer_id===user.id?c.seller_id:c.buyer_id;
    let name=c.kind==='support'?'USP Support':'Conversation';
    if(other){const pr=await sb.from('profiles').select('full_name,username').eq('id',other).maybeSingle();name=pr.data?.full_name||pr.data?.username||name;}
    const b=document.createElement('button');b.type='button';b.className='my-service-item';b.style.cssText='display:block;width:100%;text-align:left;color:var(--text);cursor:pointer';
    b.innerHTML='<strong>'+safe(name)+'</strong><small>'+safe(c.kind==='support'?'Support chat':(c.subject||'Buyer / Seller chat'))+'</small><p>'+safe(latest[c.id]?.body||'No messages yet')+'</p>';
    b.addEventListener('click',()=>openConversation(c));target.append(b);
   }
  }catch(e){target.textContent='Messages unavailable: '+e.message;}
 }
 async function openConversation(c){
  const page=ensurePage('uspSafePage','Conversation','Messages');showOnly(page);
  const body=page.querySelector('[data-safe-content]');body.innerHTML='<div id="safeThread" class="my-service-list">Loading conversation…</div><form id="safeThreadForm" class="profile-form"><textarea id="safeThreadText" class="auth-input" required maxlength="4000" placeholder="Write a message"></textarea><button class="btn" type="submit">Send Message</button><p id="safeThreadStatus" class="auth-message"></p></form>';
  currentSupport=c.id;await loadThread(c.id);
 }
 async function loadThread(id){
  const target=$('safeThread');if(!target)return;target.textContent='Loading messages…';
  try{const {data,error}=await sb.from('usp_messages').select('id,sender_id,body,created_at,attachment_path').eq('conversation_id',id).order('created_at',{ascending:true}).limit(500);if(error)throw error;const user=await getUser();target.replaceChildren();if(!data?.length){target.textContent='No messages yet. Send the first message.';return;}data.forEach(m=>{const d=document.createElement('div');d.className='my-service-item';d.innerHTML='<strong>'+(m.sender_id===user.id?'You':'USP Support')+'</strong><p>'+safe(m.body||'📎 Attachment')+'</p><small>'+safe(new Date(m.created_at).toLocaleString())+'</small>';target.append(d);});}catch(e){target.textContent='Could not load conversation: '+e.message;}
 }
 document.addEventListener('submit',async e=>{if(e.target.id!=='safeThreadForm')return;e.preventDefault();const msg=$('safeThreadStatus'),text=$('safeThreadText').value.trim();if(!text)return;try{const user=await getUser();const {error}=await sb.from('usp_messages').insert({conversation_id:currentSupport,sender_id:user.id,body:text});if(error)throw error;$('safeThreadText').value='';status(msg,'Sent');await loadThread(currentSupport);}catch(err){status(msg,'Message failed: '+err.message);}});
 async function loadOrders(){
  const target=$('uspReceivedOrdersList');if(!target)return;target.textContent='Loading orders…';
  try{const user=await getUser();if(!user)throw new Error('Please log in again.');
   const {data,error}=await Promise.race([sb.from('orders').select('id,order_number,buyer_id,seller_id,amount,final_price,status,created_at,delivery_deadline,delivered_at,quantity,warranty_days,services(title)').or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('created_at',{ascending:false}).limit(200),new Promise((_,rej)=>setTimeout(()=>rej(new Error('Orders request timed out.')),9000))]);if(error)throw error;
   target.replaceChildren();if(!data?.length){target.textContent='No buyer or seller orders yet.';return;}
   data.forEach(o=>{const d=document.createElement('div');d.className='my-service-item';d.innerHTML='<strong>'+safe(o.services?.title||'USP order')+'</strong><small>'+safe(o.order_number||o.id)+' · '+safe(o.status)+'</small><p>Amount: '+Number(o.final_price??o.amount??0).toFixed(2)+' USDT · Quantity: '+safe(o.quantity||1)+'</p><small>'+safe(new Date(o.created_at).toLocaleString())+'</small>';target.append(d);});
  }catch(e){target.textContent='Orders unavailable: '+e.message;}
 }
 async function loadWallet(){
  const history=$('uspWalletHistory');if(history)history.textContent='Loading wallet history…';
  try{const user=await getUser();if(!user)throw new Error('Please log in again.');
   const [l,w]=await Promise.all([
    sb.from('usp_wallet_ledger').select('id,entry_type,amount,status,description,created_at,order_id,deposit_id').eq('user_id',user.id).order('created_at',{ascending:false}).limit(500),
    sb.from('usp_withdrawals').select('id,gross_amount,fee_amount,net_amount,status,requested_at,network').eq('user_id',user.id).order('requested_at',{ascending:false}).limit(100)
   ]);
   if(l.error)throw l.error;if(w.error)throw w.error;
   const ledger=l.data||[],available=ledger.filter(x=>x.status==='available').reduce((a,x)=>a+Number(x.amount||0),0),held=ledger.filter(x=>x.status==='held').reduce((a,x)=>a+Number(x.amount||0),0);
   if($('uspAvailableBalance'))$('uspAvailableBalance').textContent=available.toFixed(6)+' USDT';
   if($('uspHeldBalance'))$('uspHeldBalance').textContent=held.toFixed(6)+' USDT';
   const rows=[...ledger.map(x=>({date:x.created_at,type:x.entry_type,amount:x.amount,status:x.status,desc:x.description||x.order_id||x.deposit_id})),...(w.data||[]).map(x=>({date:x.requested_at,type:'Cash out '+x.network,amount:-Number(x.gross_amount),status:x.status,desc:'Fee '+x.fee_amount+' · Net '+x.net_amount}))].sort((a,b)=>new Date(b.date)-new Date(a.date));
   if(history){history.replaceChildren();if(!rows.length)history.textContent='No wallet transactions yet.';else rows.forEach(x=>{const d=document.createElement('div');d.className='my-service-item';d.innerHTML='<strong>'+safe(x.type)+' · '+Number(x.amount||0).toFixed(6)+' USDT</strong><small>'+safe(x.status)+' · '+safe(new Date(x.date).toLocaleString())+'</small><p>'+safe(x.desc||'')+'</p>';history.append(d);});}
  }catch(e){if(history)history.textContent='Wallet history unavailable: '+e.message;}
 }
 async function loadCategory(category){
  const p=ensurePage('uspSafePage','Category','Browse approved services');showOnly(p);
  const body=p.querySelector('[data-safe-content]');const cat=String(category||'').replace(/PANNEL/g,'PANEL').replace(/TWEETER/g,'TWITTER').toUpperCase();
  const list=subs[cat]||[];body.innerHTML='<h3>'+safe(cat||'All categories')+'</h3><div id="safeSubcats" class="usp-subcategory-options"></div><div id="safeCategoryResults" class="services" style="margin-top:20px">Loading approved listings…</div>';
  const subBox=$('safeSubcats');list.forEach(sub=>{const b=document.createElement('button');b.type='button';b.className='btn secondary';b.style.margin='4px';b.textContent=sub;b.onclick=()=>loadCategoryResults(cat,sub);subBox.append(b);});
  await loadCategoryResults(cat,'');
 }
 async function loadCategoryResults(cat,sub){
  const target=$('safeCategoryResults');if(!target)return;target.textContent='Loading approved listings…';
  try{let q=sb.from('services').select('id,title,description,category,subcategory,price,currency,delivery_days,image_paths,seller_id').eq('status','approved').order('created_at',{ascending:false}).limit(200);if(cat)q=q.eq('category',cat);if(sub)q=q.eq('subcategory',sub);const {data,error}=await q;if(error)throw error;
   target.replaceChildren();if(!data?.length){target.textContent='No approved services in this category yet.';return;}
   data.forEach(x=>{const d=document.createElement('article');d.className='service';d.innerHTML='<h3>'+safe(x.title)+'</h3><p>'+safe(x.description||'')+'</p><small>'+safe(x.subcategory||x.category||'')+'</small><strong style="display:block;margin-top:8px">'+Number(x.price||0).toFixed(2)+' '+safe(x.currency||'USDT')+'</strong>';target.append(d);});
  }catch(e){target.textContent='Category listings unavailable: '+e.message;}
 }
 async function openSupport(){
  if(!authRequired())return;const p=ensurePage('uspSafePage','USP Support','Chat directly with the USP admin team.');showOnly(p);const body=p.querySelector('[data-safe-content]');body.innerHTML='<p id="safeSupportStatus">Connecting to USP Support…</p><div id="safeSupportThread" class="my-service-list"></div><form id="safeSupportForm" class="profile-form"><textarea id="safeSupportText" class="auth-input" required maxlength="4000" placeholder="How can USP Support help?"></textarea><button class="btn" type="submit">Send to USP Support</button></form>';
  try{const user=await getUser();let {data,error}=await sb.from('usp_conversations').select('id,kind,buyer_id,seller_id,updated_at').eq('kind','support').eq('buyer_id',user.id).order('updated_at',{ascending:false}).limit(1);
   if(error)throw error;let c=data?.[0];
   if(!c){const created=await sb.from('usp_conversations').insert({kind:'support',buyer_id:user.id,seller_id:null,subject:'USP Support'}).select('id,kind,buyer_id,seller_id,updated_at').single();if(created.error)throw created.error;c=created.data;}
   currentSupport=c.id;await loadSupportThread();
  }catch(e){status($('safeSupportStatus'),'Support chat unavailable: '+e.message);}
 }
 async function loadSupportThread(){const t=$('safeSupportThread');if(!t)return;t.textContent='Loading support messages…';try{const {data,error}=await sb.from('usp_messages').select('id,sender_id,body,created_at').eq('conversation_id',currentSupport).order('created_at',{ascending:true}).limit(300);if(error)throw error;const user=await getUser();t.replaceChildren();if(!data?.length){t.textContent='This is your private USP Support conversation. Send a message to start.';return;}data.forEach(m=>{const d=document.createElement('div');d.className='my-service-item';d.innerHTML='<strong>'+safe(m.sender_id===user.id?'You':'USP Support')+'</strong><p>'+safe(m.body)+'</p><small>'+safe(new Date(m.created_at).toLocaleString())+'</small>';t.append(d);});}catch(e){t.textContent='Support messages unavailable: '+e.message;}}
 document.addEventListener('submit',async e=>{if(e.target.id!=='safeSupportForm')return;e.preventDefault();try{const user=await getUser(),text=$('safeSupportText').value.trim();if(!text)return;const {error}=await sb.from('usp_messages').insert({conversation_id:currentSupport,sender_id:user.id,body:text});if(error)throw error;$('safeSupportText').value='';await loadSupportThread();}catch(err){status($('safeSupportStatus'),'Send failed: '+err.message);}});
 async function search(q){
  const target=$('uspSearchSuggestions');if(!target)return;const query=String(q||'').trim();if(!query){target.classList.add('hidden');return;}target.classList.remove('hidden');target.textContent='Searching approved listings…';
  try{const pattern='%'+query.replace(/[%_]/g,'\\$&')+'%';const {data,error}=await sb.from('services').select('id,title,description,category,subcategory,price,currency').eq('status','approved').or('title.ilike.'+pattern+',description.ilike.'+pattern+',category.ilike.'+pattern+',subcategory.ilike.'+pattern).limit(30);if(error)throw error;target.replaceChildren();if(!data?.length){target.textContent='No matching approved services.';return;}data.forEach(x=>{const b=document.createElement('button');b.type='button';b.className='my-service-item';b.style.cssText='display:block;width:100%;text-align:left';b.innerHTML='<strong>'+safe(x.title)+'</strong><p>'+safe(x.description||'')+'</p><small>'+safe(x.category||'')+' · '+Number(x.price||0).toFixed(2)+' '+safe(x.currency||'USDT')+'</small>';b.onclick=()=>navigate('category',{category:x.category||''});target.append(b);});}catch(e){target.textContent='Search error: '+e.message;}
 }
 function fixCategoryOptions(){
  const sel=$('serviceCategory');if(sel){const old=sel.value;sel.innerHTML='<option value="">Select category</option>'+categories.map(x=>'<option value="'+safe(x)+'">'+safe(x)+'</option>').join('');sel.value=old.replace('PANNEL','PANEL').replace('TWEETER','TWITTER');}
  document.querySelectorAll('a[href*="page=category"]').forEach(a=>{a.href='#category';});
  document.querySelectorAll('#categoryGrid a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();navigate('category',{category:(a.textContent.match(/AI VIDEOS|FACEBOOK|TIKTOK|YOUTUBE|INSTAGRAM|VIDEO EDITING TOOL|VOICE EDITING TOOL|IMAGE EDITING TOOL|AI TOOL|VPN TOOLS|VOICE OVER SERVICE|TWITTER|TWEETER|PANNEL|PANEL|SOMETHING ELSE/i)||[''])[0].replace('TWEETER','TWITTER').replace('PANNEL','PANEL')});}));
 }
 function addSubcategoryField(){
  const form=$('serviceForm'),cat=$('serviceCategory');if(!form||!cat||$('serviceSubcategory'))return;
  const wrap=document.createElement('label');wrap.textContent='Sub-category';const select=document.createElement('select');select.id='serviceSubcategory';select.className='auth-input';select.innerHTML='<option value="">Select sub-category</option>';wrap.append(select);cat.insertAdjacentElement('afterend',wrap);
  cat.addEventListener('change',()=>{const arr=subs[cat.value]||[];select.innerHTML='<option value="">Select sub-category</option>'+arr.map(x=>'<option>'+safe(x)+'</option>').join('');});
 }
 function fixFooter(){
  const footer=document.querySelector('footer');if(!footer)return;const box=document.createElement('div');box.className='usp-safe-footer-links';box.innerHTML='<a href="#about" data-safe-page="about">About USP</a><a href="#terms" data-safe-page="terms">Terms</a><a href="#privacy" data-safe-page="privacy">Privacy</a>';footer.querySelector('.foot')?.append(box);
 }
 function ensurePublicMenu(){
  const top=document.querySelector('.topbar');if(!top)return;
  if(!$('uspSafeMenu')){const b=document.createElement('button');b.id='uspSafeMenu';b.className='btn secondary';b.type='button';b.textContent='☰ Menu';top.append(b);const menu=document.createElement('div');menu.id='uspSafeMenuPanel';menu.className='hidden';menu.innerHTML=['Categories','Become a Seller','New Listing','Messages','Orders','Wallet','Profile Settings','Support'].map((t,i)=>'<button type="button" data-safe-action="'+['categories','sellerapply','listing','messages','orders','wallet','profile','support'][i]+'">'+t+'</button>').join('');top.append(menu);b.onclick=()=>menu.classList.toggle('hidden');menu.addEventListener('click',e=>{const a=e.target.closest('[data-safe-action]');if(!a)return;menu.classList.add('hidden');if(a.dataset.safeAction==='categories'){showOnly($('categories'));$('categories')?.scrollIntoView({behavior:'smooth'});}else navigate(a.dataset.safeAction);});}
 }
 document.addEventListener('click',async e=>{
  const a=e.target.closest('a[href="#login"],a[href="#signup"],[data-auth="login"],[data-auth="signup"]');
  if(a){e.preventDefault();openAuth(a.matches('a[href="#signup"],[data-auth="signup"]')?'signup':'login');return;}
  const profile=e.target.closest('#uspProfileButton,[data-page="profile"],#profileLogout');if(profile&&profile.id!=='profileLogout'){e.preventDefault();e.stopImmediatePropagation();navigate('profile');return;}
  const item=e.target.closest('[data-page]');if(item&&['wallet','messages','orders','listing','sellerapply'].includes(item.dataset.page)){e.preventDefault();e.stopImmediatePropagation();navigate(item.dataset.page);return;}
  const catLink=e.target.closest('a[href*="page=category"],#categoryGrid a');if(catLink){e.preventDefault();e.stopImmediatePropagation();const raw=new URL(catLink.href,location.href).searchParams.get('category')||catLink.textContent;const c=categories.find(x=>raw.toUpperCase().includes(x))||raw.toUpperCase().replace('TWEETER','TWITTER').replace('PANNEL','PANEL');navigate('category',{category:c});return;}
  const seller=e.target.closest('#uspBecomeSellerLink,a[href="#seller-application"]');if(seller){e.preventDefault();e.stopImmediatePropagation();navigate('sellerapply');return;}
  const support=e.target.closest('#uspSupportFab,#uspSupportSend,[data-safe-support]');if(support&&support.id==='uspSupportFab'){e.preventDefault();e.stopImmediatePropagation();openSupport();return;}
  const back=e.target.closest('[data-safe-back]');if(back){e.preventDefault();history.back();return;}
  const footer=e.target.closest('[data-safe-page]');if(footer){e.preventDefault();const pg=footer.dataset.safePage;const p=ensurePage('uspSafePage',pg==='about'?'About USP':pg==='terms'?'Terms of Service':'Privacy Policy');const body=p.querySelector('[data-safe-content]');body.innerHTML=pg==='about'?'<h3>About USP Marketplace</h3><p>USP Marketplace connects buyers and service providers for digital services.</p>':pg==='terms'?'<h3>Terms of Service</h3><p>Use USP lawfully and respectfully. Listings and payments are subject to USP review and marketplace rules.</p>':'<h3>Privacy Policy</h3><p>USP protects account information. Private profile details are visible only to the account owner and authorized administrators.</p>';showOnly(p);}
 });
 document.addEventListener('click',e=>{if(e.target.closest('#forgotPassword')){e.preventDefault();const email=prompt('Enter your registered email address:');if(!email)return;sb.auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin+location.pathname}).then(({error})=>status($('authMessage'),error?error.message:'Password reset email sent. Check your inbox.'));}});
 document.addEventListener('input',e=>{if(e.target.id==='searchInput'){clearTimeout(window.uspSafeSearchTimer);window.uspSafeSearchTimer=setTimeout(()=>search(e.target.value),280);}});
 document.addEventListener('DOMContentLoaded',()=>{});
 const init=async()=>{
  fixCategoryOptions();addSubcategoryField();fixFooter();ensurePublicMenu();
  const recovery=$('recoveryNewPassword');if(recovery){recovery.minLength=6;recovery.placeholder='At least 6 characters';}
  const pass=$('authPassword');if(pass)pass.minLength=6;
  const profileBtn=$('uspProfileButton');if(profileBtn)profileBtn.classList.remove('hidden');
  const oldMenu=$('uspAccountMenu');if(oldMenu){oldMenu.addEventListener('click',e=>{const b=e.target.closest('[data-page="profile"]');if(b){e.preventDefault();e.stopImmediatePropagation();navigate('profile');}},true);}
  const {data}=await sb.auth.getUser().catch(()=>({data:{user:null}}));me=data?.user||null;
  sb.auth.onAuthStateChange((_event,session)=>{me=session?.user||null;});
  const requested=new URLSearchParams(location.search).get('page');
  if(requested==='category')navigate('category',{category:new URLSearchParams(location.search).get('category'),noUrl:true});
  else if(requested&&['profile','listing','messages','orders','wallet','sellerapply'].includes(requested))navigate(requested,{noUrl:true});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
 window.addEventListener('popstate',()=>{const p=new URLSearchParams(location.search).get('page');if(p==='category')navigate('category',{category:new URLSearchParams(location.search).get('category'),noUrl:true});else if(p&&['profile','listing','messages','orders','wallet','sellerapply'].includes(p))navigate(p,{noUrl:true});else{document.querySelector('.hero')?.classList.remove('hidden');document.querySelectorAll('main>section').forEach(x=>x.classList.remove('hidden'));}});
})();
