/* USP TEST navigation and public actions repair. Loaded only by /test/. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.USP_SUPABASE_CONFIG;
  const db = cfg?.url && cfg?.anonKey && window.supabase
    ? window.supabase.createClient(cfg.url, cfg.anonKey) : null;
  const subcats = {
    'AI TOOL':['AI Chatbot','AI Automation','AI Writing','AI Image'],
    'AI VIDEOS':['AI Video','AI Avatar','AI Ads','AI Shorts'],
    'IMAGE EDITING TOOL':['Logo Design','Photo Editing','Thumbnails','Banners'],
    'VIDEO EDITING TOOL':['Video Editing','Shorts / Reels','Thumbnails','Color Grading'],
    'VOICE OVER SERVICE':['Voice Over','Dubbing','Podcast Editing','Audio Cleanup'],
    'YOUTUBE':['Channel Growth','Video SEO','Monetization Help','Channel Setup']
  };
  const norm = v => String(v || '').trim().toUpperCase().replace(/TWEETER/g,'TWITTER').replace(/PANNEL/g,'PANEL');
  let pendingRoute = null;

  function showOnly(id) {
    const main = document.querySelector('main');
    if (!main) return;
    [...main.children].forEach(node => node.classList.toggle('hidden', node.id !== id));
    const node = $(id);
    if (node) {
      node.classList.remove('hidden');
      node.removeAttribute('hidden');
      node.style.setProperty('display','block','important');
    }
    document.querySelector('.hero')?.classList.add('hidden');
    ['how','join','categories','services'].forEach(x => $(x)?.classList.add('hidden'));
    window.scrollTo({top:0,behavior:'instant'});
  }
  function categoryRoute(category, writeUrl=true) {
    const selected = norm(category || new URL(location.href).searchParams.get('category'));
    if (!selected) return;
    window.uspSelectedCategory = selected;
    const page = $('uspCategoryPage');
    if (!page) return;
    const title = $('uspCategoryTitle'), subtitle = $('uspCategorySubtitle');
    const options = $('uspSubcategoryOptions'), target = $('uspCategoryServiceGrid');
    if (title) title.textContent = selected;
    if (subtitle) subtitle.textContent = 'Browse approved '+selected+' services on USP Marketplace.';
    if (options) {
      options.replaceChildren();
      const list = subcats[selected] || [];
      if (!list.length) {
        const note=document.createElement('p'); note.className='muted';
        note.textContent='Sub-categories will be added later.'; options.append(note);
      } else {
        const all=document.createElement('button'); all.type='button'; all.className='usp-subcategory-option active';
        all.dataset.subcategory=''; all.textContent='All subcategories'; options.append(all);
        list.forEach(name=>{const b=document.createElement('button');b.type='button';b.className='usp-subcategory-option';b.dataset.subcategory=name;b.textContent=name;options.append(b);});
      }
    }
    let activeSub='';
    const render=()=>{
      if(!target)return;
      target.replaceChildren();
      const cards=[...document.querySelectorAll('#serviceGrid .service[data-live-service="true"]')];
      const matches=cards.filter(card=>{
        const cat=norm(card.dataset.category || '');
        const same=cat===selected || cat.includes(selected) || selected.includes(cat);
        const sub=norm(card.dataset.subcategory || '');
        return same && (!activeSub || sub===norm(activeSub) || (card.textContent||'').toUpperCase().includes(norm(activeSub)));
      });
      matches.forEach(card=>target.append(card.cloneNode(true)));
      const count=$('uspCategoryResultCount');
      if(count)count.textContent=matches.length+' service'+(matches.length===1?'':'s');
      if(!matches.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='No products found in this category yet.';target.append(empty);}
    };
    if(options) options.onclick=e=>{
      const b=e.target.closest('[data-subcategory]'); if(!b)return;
      activeSub=b.dataset.subcategory;
      options.querySelectorAll('.usp-subcategory-option').forEach(x=>x.classList.toggle('active',x===b));
      render();
    };
    const min=$('uspCategoryMin'),max=$('uspCategoryMax');
    const apply=()=>{
      render();
      if(target){
        const low=Number(min?.value||0),high=Number(max?.value||0);
        [...target.querySelectorAll('.service')].forEach(card=>{
          const price=Number(card.dataset.price||0);
          card.classList.toggle('hidden',!!((low&&price<low)||(high&&price>high)));
        });
        const visible=[...target.querySelectorAll('.service')].filter(x=>!x.classList.contains('hidden')).length;
        const empty=target.querySelector('.empty'); if(empty)empty.classList.toggle('hidden',visible>0);
        if($('uspCategoryResultCount'))$('uspCategoryResultCount').textContent=visible+' service'+(visible===1?'':'s');
      }
    };
    if($('uspCategoryPriceApply'))$('uspCategoryPriceApply').onclick=apply;
    if($('uspCategoryReset'))$('uspCategoryReset').onclick=()=>{if(min)min.value='';if(max)max.value='';activeSub='';options?.querySelectorAll('.usp-subcategory-option').forEach((x,i)=>x.classList.toggle('active',i===0));render();};
    render();
    showOnly('uspCategoryPage');
    if(writeUrl){const u=new URL(location.href);u.searchParams.set('page','category');u.searchParams.set('category',selected);history.pushState({uspPage:'category'},'',u);}
    document.title='USP Marketplace · '+selected;
  }
  function authDialog(message) {
    const overlay=$('authOverlay');
    if(overlay)overlay.classList.remove('hidden');
    $('loginTab')?.click();
    if(message && $('authMessage'))$('authMessage').textContent=message;
  }
  function sellerRoute(writeUrl=true) {
    const overlay=$('authOverlay');
    if(!db){authDialog('Please log in to continue with your seller application.');return;}
    db.auth.getUser().then(({data,error})=>{
      if(error || !data?.user){pendingRoute='sellerapply';authDialog('Log in or create your account to complete the seller application.');return;}
      const page=$('uspSellerApplicationPage');
      if(!page){authDialog('Seller application form is unavailable. Please refresh the Test site.');return;}
      showOnly('uspSellerApplicationPage');
      page.classList.remove('hidden'); page.style.setProperty('display','block','important');
      if(writeUrl){const u=new URL(location.href);u.searchParams.set('page','sellerapply');history.pushState({uspPage:'sellerapply'},'',u);}
      window.uspLoadSellerApplication?.();
    }).catch(()=>authDialog('Please log in to continue.'));
  }
  window.uspTestCategoryRoute = categoryRoute;
  window.uspTestSellerRoute = () => sellerRoute(true);
  function openSupportChat() {
    if(typeof window.uspOpenChat==='function'){
      db?.auth.getUser().then(({data})=>{
        if(!data?.user){authDialog('Log in to open USP Support Chat.');return;}
        window.uspOpenChat('support',null,null);
      }).catch(()=>authDialog('Log in to open USP Support Chat.'));
    } else {
      const support=$('uspSupportBox');
      if(support){support.classList.remove('hidden');support.style.display='block';}
      else if($('uspSupportFab'))$('uspSupportFab').click();
    }
  }
  function showFooterInfo(label) {
    let modal=$('uspFooterInfoModal');
    if(!modal){
      modal=document.createElement('div');modal.id='uspFooterInfoModal';
      modal.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:18px';
      modal.innerHTML='<section style="max-width:620px;width:100%;max-height:80vh;overflow:auto;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:18px;padding:24px"><div style="display:flex;justify-content:space-between;align-items:center;gap:16px"><h2 id="uspFooterInfoTitle"></h2><button type="button" id="uspFooterInfoClose" class="btn secondary">Close</button></div><div id="uspFooterInfoBody" class="muted"></div></section>';
      document.body.append(modal);
      $('uspFooterInfoClose').onclick=()=>modal.remove();
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
    }
    $('uspFooterInfoTitle').textContent=label;
    const content={
      About:'USP Marketplace connects buyers with independent service providers. Browse approved listings, compare offers and communicate through USP.',
      Terms:'Use USP respectfully and provide accurate account and listing information. Listings are subject to review. Payments, deposits, orders and disputes are governed by the USP Marketplace rules shown in your account.',
      Privacy:'USP uses account and transaction information to operate the marketplace, protect accounts and support orders. Do not share passwords, verification codes or private payment credentials.'
    };
    $('uspFooterInfoBody').textContent=content[label]||'Information coming soon.';
  }

  // Capture-phase routing prevents legacy listeners from swallowing category and seller clicks.
  document.addEventListener('click',e=>{
    const el=e.target instanceof Element?e.target:null;if(!el)return;
    const category=el.closest('#categoryGrid a.category[data-filter]');
    if(category){e.preventDefault();e.stopImmediatePropagation();categoryRoute(category.dataset.filter);return;}
    if(el.closest('#uspCategoryBack')){e.preventDefault();e.stopImmediatePropagation();const u=new URL(location.href);u.searchParams.set('page','marketplace');u.searchParams.delete('category');history.pushState({uspPage:'marketplace'},'',u);['uspCategoryPage'].forEach(id=>$(id)?.classList.add('hidden'));$('categories')?.classList.remove('hidden');$('categories')?.scrollIntoView({behavior:'smooth'});return;}
    const forgot=el.closest('#forgotPassword');
    if(forgot){e.preventDefault();e.stopImmediatePropagation();if(!db){if($('authMessage'))$('authMessage').textContent='Password reset is temporarily unavailable. Please refresh.';return;}const email=$('authEmail')?.value.trim();if(!email){if($('authMessage'))$('authMessage').textContent='Enter your email address first.';$('authEmail')?.focus();return;}forgot.disabled=true;if($('authMessage'))$('authMessage').textContent='Sending password reset email…';db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname}).then(({error})=>{if($('authMessage'))$('authMessage').textContent=error?'Could not send reset email: '+error.message:'Password reset email sent. Check your inbox and spam folder.';}).catch(err=>{if($('authMessage'))$('authMessage').textContent=err.message||'Password reset failed.';}).finally(()=>{forgot.disabled=false;});return;}
    if(el.closest('#uspBecomeSellerLink,#uspSellerHeaderButton,[data-page="sellerapply"],[data-launch-page="sellerapply"]')){e.preventDefault();e.stopImmediatePropagation();$('uspAccountMenu')?.classList.add('hidden');sellerRoute();return;}
    const support=el.closest('#uspSupportOpenChat,#uspOpenSupportChat,[data-open-support-chat]');
    if(support || (el.tagName==='BUTTON' && /open support chat/i.test(el.textContent||''))){e.preventDefault();e.stopImmediatePropagation();openSupportChat();return;}
  },true);

  // Add footer navigation links without replacing existing footer content.
  const footer=document.querySelector('footer .foot');
  if(footer&&!footer.querySelector('.usp-safe-footer-links')){
    const links=document.createElement('nav');links.className='usp-safe-footer-links';links.setAttribute('aria-label','Footer information');
    ['About','Terms','Privacy'].forEach(label=>{const a=document.createElement('a');a.href='#'+label.toLowerCase();a.textContent=label;a.addEventListener('click',e=>{e.preventDefault();showFooterInfo(label);});links.append(a);});
    footer.append(links);
  }
  window.addEventListener('popstate',()=>{
    const u=new URL(location.href),page=u.searchParams.get('page');
    if(page==='category')categoryRoute(u.searchParams.get('category'),false);
    else if(page==='sellerapply')sellerRoute(false);
    else if(page==='marketplace'||!page){$('uspCategoryPage')?.classList.add('hidden');$('categories')?.classList.remove('hidden');$('services')?.classList.remove('hidden');$('how')?.classList.remove('hidden');$('join')?.classList.remove('hidden');document.querySelector('.hero')?.classList.remove('hidden');}
  });
  window.addEventListener('DOMContentLoaded',()=>{
    const u=new URL(location.href);
    if(u.searchParams.get('page')==='category')categoryRoute(u.searchParams.get('category'),false);
    if(!document.querySelector('footer .usp-safe-footer-links'))setTimeout(()=>{const f=document.querySelector('footer .foot');if(f){const n=document.createElement('nav');n.className='usp-safe-footer-links';['About','Terms','Privacy'].forEach(label=>{const a=document.createElement('a');a.href='#';a.textContent=label;a.onclick=e=>{e.preventDefault();showFooterInfo(label);};n.append(a);});f.append(n);}},0);
  });
  // Resume the intended seller form after a successful login.
  if(db){db.auth.onAuthStateChange((event,session)=>{if(session?.user&&pendingRoute==='sellerapply'){pendingRoute=null;setTimeout(()=>sellerRoute(),250);}});}
})();