(()=>{'use strict';const groups=[["EXPLORE USP",[["dashboard","Dashboard"],["marketplace","Marketplace"],["university","University"],["niche-master-prompts","Niche Master Prompts"]]],["MY ACCOUNT",[["my-shop","My Shop"],["your-orders","Your Order"],["orders","Receive Order"],["profile","Profile"],["wallet","My Wallet"],["messages","Message"]]],["SELLER & SECURITY",[["sellerapply","Become a Seller"],["listing","New Listing"],["panel","Panel"],["security","Security"]]],["HELP & LEGAL",[["support","Support"],["help","Help & FAQ"],["about","About USP"],["terms","Terms & Conditions"],["privacy","Privacy Policy"],["contact","Contact"]]]];const icons={dashboard:'⌂',marketplace:'▦',university:'🎓','niche-master-prompts':'✦','my-shop':'🏪','your-orders':'🛍',orders:'▤',profile:'♟',wallet:'▣',messages:'✉',sellerapply:'＋',listing:'＋',admin:'⚙',panel:'▤',security:'🔐',support:'✉',help:'?',about:'ⓘ',terms:'§',privacy:'◈',contact:'☎'};const html=groups.map(([heading,items])=>'<div class="usp-menu-section-title">'+heading+'</div>'+items.map(([page,label])=>'<button type="button" data-page="'+page+'"'+(page==='marketplace'?' data-section="categories"':'')+(page==='niche-master-prompts'?' data-niche-master="1"':'')+'><span class="usp-account-icon">'+(icons[page]||'•')+'</span><span class="usp-account-label">'+label+'</span><span class="usp-account-arrow">›</span></button>').join('')).join('');const render=()=>{const menu=document.getElementById('uspAccountMenu');if(!menu||menu.dataset.uspLiveMenu==='1')return;menu.innerHTML=html;menu.dataset.uspLiveMenu='1';};const observer=new MutationObserver(render);observer.observe(document.documentElement,{childList:true,subtree:true});render();
 let adminUserId=null,adminVerified=false,adminClient=null,adminCheckSequence=0;
 async function refreshAdminMenu(){
  const seq=++adminCheckSequence;adminVerified=false;adminUserId=null;
  const menu=document.getElementById('uspAccountMenu');
  menu?.querySelectorAll('[data-page="admin"]').forEach(node=>node.remove());
  try{
   const client=window.uspGetSupabaseClient?.();if(!client)return;
   adminClient=client;const {data:{session}}=await client.auth.getSession();
   if(seq!==adminCheckSequence||!session?.user?.id)return;
   const {data,error}=await client.from('usp_admins').select('user_id').eq('user_id',session.user.id).maybeSingle();
   if(seq!==adminCheckSequence||error||!data?.user_id)return;
   adminUserId=session.user.id;adminVerified=true;
   const target=document.getElementById('uspAccountMenu');if(!target)return;
   const section=Array.from(target.querySelectorAll('.usp-menu-section-title')).find(el=>el.textContent.trim()==='SELLER & SECURITY');
   if(!section)return;
   const item=document.createElement('button');item.type='button';item.dataset.page='admin';
   item.innerHTML='<span class="usp-account-icon">⚙</span><span class="usp-account-label">Admin</span><span class="usp-account-arrow">›</span>';
   const panel=target.querySelector('[data-page="panel"]');if(panel)panel.insertAdjacentElement('beforebegin',item);else section.insertAdjacentElement('afterend',item);
  }catch(_){adminVerified=false;adminUserId=null;}
 }
 refreshAdminMenu();
 const bindAuth=()=>{if(adminClient)adminClient.auth.onAuthStateChange(()=>{setTimeout(refreshAdminMenu,0);});};
 setTimeout(bindAuth,0);
})();