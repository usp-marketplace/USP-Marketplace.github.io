/* USP Test-only: My Shop navigation, seller ownership and stats. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const cfg=window.USP_SUPABASE_CONFIG;
 if(!cfg?.url||!cfg?.anonKey||!window.supabase){console.error('USP My Shop: Supabase is not configured.');return;}
 // Reuse the primary signed-in client so every page reads the same auth session.
 const db=window.uspSupabaseClient||window.supabase.createClient(cfg.url,cfg.anonKey);
 let sequence=0;

 function ensureMenuItem(){
  const menu=$('uspAccountMenu');if(!menu)return;
  let item=menu.querySelector('[data-page="my-shop"]');
  if(!item){
   item=document.createElement('a');item.href='?page=my-shop';item.dataset.page='my-shop';
   item.className='usp-account-menu-link';
   item.style.cssText='display:block;width:100%;text-align:left;margin:4px 0;padding:11px;border:0;border-radius:10px;background:transparent;color:var(--text);font-weight:700;cursor:pointer;text-decoration:none';
   item.innerHTML='<span class="usp-account-icon">🏪</span><span class="usp-account-label">My Shop</span><span class="usp-account-arrow">›</span>';
   const orders=menu.querySelector('[data-page="orders"]');
   if(orders)orders.insertAdjacentElement('afterend',item);else menu.append(item);
  }
 }
 function ensurePage(){
  let page=$('uspMyShopPage');if(page)return page;
  page=document.createElement('section');page.id='uspMyShopPage';page.className='wrap section hidden';
  page.innerHTML='<p id="uspMyShopStatus" class="muted" role="status" style="margin-top:18px">Checking seller account…</p><div id="uspMyShopApprovedContent" hidden><div class="usp-my-shop-heading"><strong id="uspMyShopName">My Shop</strong></div><div class="usp-my-shop-stats"><article class="usp-my-shop-stat"><span>Total Earning</span><strong id="uspMyShopEarning">0.00 USDT</strong></article><article class="usp-my-shop-stat"><span>Total Listing</span><strong id="uspMyShopListings">0</strong></article><article class="usp-my-shop-stat"><span>Complete Order</span><strong id="uspMyShopComplete">0</strong></article><article class="usp-my-shop-stat"><span>Pending Order</span><strong id="uspMyShopPending">0</strong></article></div></div>';
  document.querySelector('main')?.append(page);return page;
 }
 function text(id,value){const el=$(id);if(el)el.textContent=value;}
 function formatMoney(value){const n=Number(value||0);return (Number.isFinite(n)?n:0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:6})+' USDT';}
 function isComplete(status){return ['complete','completed'].includes(String(status||'').trim().toLowerCase());}
 function isExcluded(status){return ['cancelled','canceled','refunded','rejected','failed'].includes(String(status||'').trim().toLowerCase());}
 function renderPage(){
  const page=ensurePage(),main=document.querySelector('main');if(!main||!page)return;
  // Hide every marketplace/home section explicitly, including nested category content.
  Array.from(main.children).forEach(node=>node.classList.toggle('hidden',node!==page));
  ['categories','services','join','how','uspCategoryPage','uspSellerApplicationPage'].forEach(id=>$(id)?.classList.add('hidden'));
  document.querySelector('.hero')?.classList.add('hidden');$('uspLaunchpad')?.classList.add('hidden');
  page.classList.remove('hidden');page.removeAttribute('hidden');page.style.removeProperty('display');
  const url=new URL(location.href);if(url.searchParams.get('page')!=='my-shop'){url.searchParams.set('page','my-shop');history.pushState({uspPage:'my-shop'},'',url);}
  document.title='USP Marketplace · My Shop';window.scrollTo({top:0,behavior:'instant'});
 }
 async function openMyShop(){
  const page=ensurePage();renderPage();$('uspMyShopApprovedContent')?.setAttribute('hidden','');text('uspMyShopStatus','Checking seller account…');
  const run=++sequence;
  try{
   const auth=await db.auth.getUser();if(auth.error)throw auth.error;
   const user=auth.data?.user;if(!user){text('uspMyShopStatus','Your login session is missing. Please log in again.');return;}
   const app=await db.from('seller_applications').select('shop_name,status').eq('user_id',user.id).maybeSingle();
   if(app.error)throw app.error;
   if(String(app.data?.status||'').toLowerCase()!=='approved'){
    const url=new URL(location.href);url.searchParams.set('page','sellerapply');history.pushState({uspPage:'sellerapply'},'',url);
    // The navigation-repair module owns the seller application view. Trigger its
    // existing URL router rather than calling uspNavigate with an unsupported page.
    window.dispatchEvent(new PopStateEvent('popstate'));
    text('uspMyShopStatus','A seller application approval is required before your shop can open.');
    return;
   }
   $('uspMyShopApprovedContent')?.removeAttribute('hidden');
   await loadStats(user,app.data,run);
  }catch(error){console.error('USP My Shop:',error);text('uspMyShopStatus','Could not open your shop: '+(error?.message||String(error)));}
 }
 async function loadStats(user,application,run){
  text('uspMyShopName',application?.shop_name?.trim()||'My Shop');
  text('uspMyShopEarning','0.00 USDT');text('uspMyShopListings','0');text('uspMyShopComplete','0');text('uspMyShopPending','0');
  text('uspMyShopStatus','Loading your shop data…');
  const [listings,orders]=await Promise.all([
   db.from('services').select('id',{count:'exact',head:true}).eq('seller_id',user.id),
   db.from('orders').select('status,final_price,amount').eq('seller_id',user.id)
  ]);
  if(listings.error)throw listings.error;if(orders.error)throw orders.error;if(run!==sequence)return;
  const all=orders.data||[],complete=all.filter(o=>isComplete(o.status)),pending=all.filter(o=>!isComplete(o.status)&&!isExcluded(o.status));
  // Seller receives 97% of each completed order's final price after the existing 3% seller fee.
  const earning=complete.reduce((sum,o)=>{const amount=Number(o.final_price??o.amount??0);return sum+(Number.isFinite(amount)?amount*.97:0);},0);
  text('uspMyShopListings',String(listings.count||0));text('uspMyShopComplete',String(complete.length));text('uspMyShopPending',String(pending.length));text('uspMyShopEarning',formatMoney(earning));
  text('uspMyShopStatus','Your shop statistics are up to date.');
 }
 // The earliest account-menu router calls this global entry point directly.
 window.uspOpenMyShop=openMyShop;
 // Navigation is intentionally a plain href link; no click interception here.
 const observer=new MutationObserver(ensureMenuItem);observer.observe(document.documentElement,{childList:true,subtree:true});ensureMenuItem();
 window.addEventListener('popstate',()=>{if(new URL(location.href).searchParams.get('page')==='my-shop')openMyShop();});
 if(new URL(location.href).searchParams.get('page')==='my-shop'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openMyShop,{once:true});else openMyShop();
 }
})();