/* USP live fix round — production-root compatibility and UI-state repair. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const SUPPORT_EMAIL='urbanaurauk1@gmail.com';
function setVisible(node,on){if(!node)return;node.classList.toggle('hidden',!on);node.removeAttribute('hidden');node.style.setProperty('display',on?'block':'none','important');}
function ensureLanding(){
 const params=new URL(location.href).searchParams,page=params.get('page');
 if(page&&page!=='marketplace')return;
 const main=document.querySelector('main');if(!main)return;
 const ids=new Set(['categories','services','how','join','uspTrustSection']);
 [...main.children].forEach(n=>{if(ids.has(n.id))setVisible(n,true);});
 const hero=document.querySelector('.hero');if(hero){hero.classList.remove('hidden');hero.removeAttribute('hidden');hero.style.removeProperty('display');}
 ['categories','services','how','join','uspTrustSection'].forEach(id=>{const n=$(id);if(n){n.classList.remove('hidden');n.removeAttribute('hidden');n.style.removeProperty('display');}});
 const trust=$('uspTrustSection');
 if(trust&&!trust.querySelector('a[href^="mailto:"]')){
  const card=[...trust.querySelectorAll('.usp-trust-card')].find(x=>/USP Support/i.test(x.textContent||''));
  if(card){const p=card.querySelector('p');if(p&&!p.textContent.includes(SUPPORT_EMAIL)){const a=document.createElement('a');a.href='mailto:'+SUPPORT_EMAIL;a.textContent=SUPPORT_EMAIL;p.append(document.createTextNode(' Email: '),a);}}
 }
}
function enforceSelect(select,items){
 if(!select)return;
 const old=select.value;
 const existing=[...select.options];
 const wanted=items.map(x=>x.value);
 const needs=existing.length!==items.length||items.some((x,i)=>existing[i]?.value!==x.value);
 if(!needs)return;
 select.replaceChildren();
 items.forEach(x=>{const o=document.createElement('option');o.value=x.value;o.textContent=x.label;select.append(o);});
 if(wanted.includes(old))select.value=old;
}
function ensureWalletAndDateOptions(){
 enforceSelect($('uspReceivedOrdersPeriod'),[
  {value:'24h',label:'Last 24h'},{value:'7d',label:'Last 7 days'},{value:'1m',label:'Last Month'},{value:'6m',label:'Last 6 Months'},{value:'1y',label:'Last Year'}
 ]);
 enforceSelect($('uspYourOrdersPeriod'),[
  {value:'24h',label:'Last 24h'},{value:'7d',label:'Last 7 days'},{value:'1m',label:'Last Month'},{value:'6m',label:'Last 6 Months'},{value:'1y',label:'Last Year'}
 ]);
 enforceSelect($('uspCashoutNetwork'),[
  {value:'TRC20',label:'TRC20'},{value:'ERC20',label:'ERC20'},{value:'BEP20',label:'BEP20'},{value:'POLYGON',label:'POLYGON'}
 ]);
}
function bindMessageFilters(){
 const group=$('uspMessageFilters');if(!group||group.dataset.uspFixBound==='1')return;
 group.dataset.uspFixBound='1';
 const sync=value=>{
  const allowed=['all','unread','seller','buyer'];if(!allowed.includes(value))return;
  try{sessionStorage.setItem('uspMessageFilter',value);}catch(_){}
  group.querySelectorAll('[data-message-filter]').forEach(b=>{
   const active=b.dataset.messageFilter===value;
   b.classList.toggle('secondary',!active);b.setAttribute('aria-pressed',String(active));
  });
 };
 group.addEventListener('click',e=>{
  const button=e.target.closest('[data-message-filter]');if(!button)return;
  const value=button.dataset.messageFilter;
  sync(value);
  setTimeout(()=>sync(value),0);
  setTimeout(()=>sync(value),80);
 },true);
 try{const saved=sessionStorage.getItem('uspMessageFilter');if(saved)sync(saved);}catch(_){}
}
function bindAuthClose(){
 const overlay=$('authOverlay');if(!overlay||overlay.dataset.uspFixClose==='1')return;
 overlay.dataset.uspFixClose='1';
 const close=()=>{overlay.classList.add('hidden');overlay.setAttribute('aria-hidden','true');overlay.style.setProperty('display','none','important');};window.uspCloseAuthDialog=close;
 const x=$('authClose');if(x)x.addEventListener('click',e=>{e.preventDefault();close();},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.classList.contains('hidden'))close();},true);
 const client=window.uspSupabaseClient||window.uspGetSupabaseClient?.();
 client?.auth?.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_IN'&&session?.user){setTimeout(()=>{close();},0);}
 });
}
async function refreshMyTickets(){
 const mine=$('uspMyTickets'),client=window.uspSupabaseClient||window.uspGetSupabaseClient?.();
 if(!mine||!client)return;
 try{
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError)throw authError;
  if(!user){mine.textContent='Sign in to view your requests.';return;}
  mine.textContent='Loading your requests…';
  const {data,error}=await client.from('usp_support_tickets').select('id,category,subject,message,status,admin_reply,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(10);
  if(error)throw error;
  const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  mine.innerHTML=data?.length?data.map(t=>'<article style="padding:10px 0;border-top:1px solid var(--line)"><b>'+safe(t.subject)+'</b><div>'+safe(t.category)+' · '+safe(t.status)+'</div><p>'+safe(t.message)+'</p>'+(t.admin_reply?'<p><b>USP reply:</b> '+safe(t.admin_reply)+'</p>':'')+'</article>').join(''):'No support requests yet.';
 }catch(e){mine.textContent='Could not load requests: '+(e?.message||String(e));}
}
function bindSupportTickets(){
 const client=window.uspSupabaseClient||window.uspGetSupabaseClient?.();
 if(!client||document.documentElement.dataset.uspTicketRefresh==='1')return;
 document.documentElement.dataset.uspTicketRefresh='1';
 const fab=$('uspSupportFab');
 fab?.addEventListener('click',()=>setTimeout(refreshMyTickets,0),true);
 client.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_IN'&&session?.user)setTimeout(refreshMyTickets,150);
  if(event==='SIGNED_OUT'&&$('uspMyTickets'))$('uspMyTickets').textContent='Sign in to view your requests.';
 });
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-dashboard-route]');if(!button)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 const route=button.dataset.dashboardRoute||'marketplace';
 window.uspNavigate?.(route);
},true);
function ensureRoutes(){
 const params=new URL(location.href).searchParams,requested=params.get('page');
 if(!requested||requested==='marketplace'){ensureLanding();return;}
 if(['dashboard','help','faq','new-listing'].includes(requested)){
  const route=requested==='faq'?'help':requested;
  setTimeout(()=>window.uspNavigate?.(route),0);
 }
}
function boot(){
 ensureWalletAndDateOptions();bindMessageFilters();bindAuthClose();bindSupportTickets();ensureRoutes();
 const observer=new MutationObserver(()=>{
  ensureWalletAndDateOptions();bindMessageFilters();bindSupportTickets();
 });
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener('pageshow',()=>{ensureWalletAndDateOptions();bindMessageFilters();});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();