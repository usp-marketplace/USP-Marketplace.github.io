/* USP TEST CORE FIX — only loaded by /test/index.html */
(() => {
  'use strict';
  const cfg = window.USP_SUPABASE_CONFIG;
  if (!cfg?.url || !cfg?.anonKey || !window.supabase) {
    console.error('USP Test core fix: Supabase client configuration unavailable.');
    return;
  }
  const db = window.supabase.createClient(cfg.url, cfg.anonKey);
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const categories = [
    'AI TOOL','AI VIDEOS','FACEBOOK','IMAGE EDITING TOOL','INSTAGRAM','PANEL','SOMETHING ELSE',
    'TIKTOK','TWITTER','VIDEO EDITING TOOL','VOICE EDITING TOOL','VOICE OVER SERVICE','VPN TOOLS','YOUTUBE'
  ];
  const subcategories = {
    'AI TOOL':['AI Chatbot','AI Automation','AI Writing','AI Image'],
    'AI VIDEOS':['AI Video','AI Avatar','AI Ads','AI Shorts'],
    'IMAGE EDITING TOOL':['Logo Design','Photo Editing','Thumbnails','Banners'],
    'VIDEO EDITING TOOL':['Video Editing','Shorts / Reels','Thumbnails','Color Grading'],
    'VOICE OVER SERVICE':['Voice Over','Dubbing','Podcast Editing','Audio Cleanup'],
    'YOUTUBE':['Channel Growth','Video SEO','Monetization Help','Channel Setup']
  };
  const canonical = value => String(value || '').trim().toUpperCase().replace(/TWEETER/g,'TWITTER').replace(/PANNEL/g,'PANEL');
  const withTimeout = (promise, label, ms=12000) => Promise.race([
    promise, new Promise((_, reject) => setTimeout(() => reject(new Error(label+' timed out. Please try again.')), ms))
  ]);
  const fmt = value => Number(value || 0).toFixed(6)+' USDT';
  const setText = (node, value) => { if (node) node.textContent = value; };

  function setupListingSubcategory() {
    const category = $('serviceCategory'), form = $('serviceForm');
    if (!category || !form || $('serviceSubcategory')) return;
    const label = document.createElement('label');
    label.htmlFor = 'serviceSubcategory';
    label.textContent = 'Sub-category';
    const select = document.createElement('select');
    select.id = 'serviceSubcategory';
    select.className = 'auth-input';
    select.innerHTML = '<option value="">Select a sub-category</option>';
    category.insertAdjacentElement('afterend', label);
    label.insertAdjacentElement('afterend', select);
    const sync = () => {
      const options = subcategories[canonical(category.value)] || [];
      select.replaceChildren();
      const first = document.createElement('option');
      first.value = '';
      first.textContent = options.length ? 'Select a sub-category' : 'No sub-categories added yet';
      select.append(first);
      options.forEach(value => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.append(option);
      });
      select.disabled = options.length === 0;
      label.hidden = options.length === 0;
      select.hidden = options.length === 0;
    };
    category.addEventListener('change', sync);
    sync();
  }

  async function loadMessages() {
    const target = $('uspConversationList');
    if (!target) return;
    target.textContent = 'Loading conversations…';
    try {
      const auth = await withTimeout(db.auth.getUser(), 'Account session check');
      if (auth.error) throw auth.error;
      const user = auth.data?.user;
      if (!user) { target.textContent = 'Please log in to view your messages.'; return; }
      const result = await withTimeout(
        db.from('usp_conversations').select('id,kind,subject,updated_at,buyer_id,seller_id,service_id,order_id')
          .or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('updated_at',{ascending:false}).limit(200),
        'Conversations query'
      );
      if (result.error) throw result.error;
      const conversations = result.data || [];
      target.replaceChildren();
      if (!conversations.length) { target.textContent = 'No conversations yet. Start a conversation from an approved service.'; return; }
      const ids = conversations.map(row => row.id);
      const msgResult = await withTimeout(
        db.from('usp_messages').select('conversation_id,sender_id,body,created_at,read_at,attachment_path')
          .in('conversation_id',ids).order('created_at',{ascending:false}).limit(2000),
        'Messages query'
      );
      if (msgResult.error) throw msgResult.error;
      const latest = {};
      (msgResult.data || []).forEach(message => { if (!latest[message.conversation_id]) latest[message.conversation_id] = message; });
      const otherIds = [...new Set(conversations.map(row => row.buyer_id === user.id ? row.seller_id : row.buyer_id).filter(Boolean))];
      const profileResult = otherIds.length
        ? await withTimeout(db.from('profiles').select('id,full_name,username').in('id',otherIds),'Conversation profiles')
        : {data:[],error:null};
      if (profileResult.error) throw profileResult.error;
      const profiles = Object.fromEntries((profileResult.data || []).map(row => [row.id,row]));
      conversations.sort((a,b) => new Date(latest[b.id]?.created_at || b.updated_at || 0) - new Date(latest[a.id]?.created_at || a.updated_at || 0));
      conversations.forEach(row => {
        const otherId = row.buyer_id === user.id ? row.seller_id : row.buyer_id;
        const person = profiles[otherId];
        const title = row.kind === 'support' ? 'USP Support' : (person?.full_name || person?.username || 'USP Member');
        const last = latest[row.id];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'my-service-item';
        button.style.cssText = 'display:block;width:100%;text-align:left;color:var(--text);cursor:pointer';
        const heading = document.createElement('strong'); heading.textContent = title;
        const meta = document.createElement('small'); meta.textContent = (row.subject || (row.kind === 'support' ? 'Support chat' : 'Buyer / seller chat')) + (last?.created_at ? ' · '+new Date(last.created_at).toLocaleString() : '');
        const preview = document.createElement('p'); preview.textContent = last?.body || (last?.attachment_path ? '📷 Image attachment' : 'No messages yet');
        button.append(heading,meta,preview);
        button.addEventListener('click', () => {
          window.uspExistingConversationId = row.id;
          if (typeof window.uspOpenChat === 'function') window.uspOpenChat(row.kind,row.service_id,row.seller_id);
          else {
            const modal = $('uspChatModal');
            if (modal) { modal.classList.remove('hidden'); modal.style.display='block'; }
            else setText(target,'Chat window is not available yet. Please refresh and try again.');
          }
        });
        target.append(button);
      });
    } catch (error) {
      target.textContent = 'Messages unavailable: '+(error?.message || String(error));
      console.error('USP Test messages loader:',error);
    }
  }

  async function loadOrders() {
    const target = $('uspReceivedOrdersList');
    if (!target) return;
    target.textContent = 'Loading orders…';
    try {
      const auth = await withTimeout(db.auth.getUser(),'Account session check');
      if (auth.error) throw auth.error;
      const user = auth.data?.user;
      if (!user) { target.textContent = 'Please log in to view your orders.'; return; }
      const result = await withTimeout(
        db.from('orders').select('id,order_number,buyer_id,seller_id,service_id,amount,final_price,status,created_at,delivery_deadline,delivered_at,quantity,warranty_days')
          .or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('created_at',{ascending:false}).limit(200),
        'Orders query'
      );
      if (result.error) throw result.error;
      const orders = result.data || [];
      target.replaceChildren();
      if (!orders.length) { target.textContent = 'No buyer or seller orders yet.'; return; }
      const serviceIds = [...new Set(orders.map(row => row.service_id).filter(Boolean))];
      const serviceResult = serviceIds.length
        ? await withTimeout(db.from('services').select('id,title').in('id',serviceIds),'Order service names')
        : {data:[],error:null};
      if (serviceResult.error) throw serviceResult.error;
      const services = Object.fromEntries((serviceResult.data || []).map(row => [row.id,row.title]));
      orders.forEach(order => {
        const card = document.createElement('article');
        card.className = 'my-service-item';
        const title = document.createElement('strong'); title.textContent = services[order.service_id] || 'USP order';
        const meta = document.createElement('small');
        meta.textContent = (order.order_number || order.id) + ' · ' + (order.buyer_id === user.id ? 'Buyer order' : 'Seller order') + ' · ' + (order.status || 'unknown');
        const detail = document.createElement('p');
        detail.textContent = 'Amount: '+Number(order.final_price ?? order.amount ?? 0).toFixed(2)+' USDT · Quantity: '+Number(order.quantity || 1)+' · Warranty: '+Number(order.warranty_days || 0)+' days';
        const date = document.createElement('small'); date.textContent = order.created_at ? new Date(order.created_at).toLocaleString() : '';
        card.append(title,meta,detail,date);
        target.append(card);
      });
    } catch (error) {
      target.textContent = 'Orders unavailable: '+(error?.message || String(error));
      console.error('USP Test orders loader:',error);
    }
  }

  async function loadWallet() {
    const history = $('uspWalletHistory');
    setText(history,'Loading wallet history…');
    try {
      const auth = await withTimeout(db.auth.getUser(),'Account session check');
      if (auth.error) throw auth.error;
      const user = auth.data?.user;
      if (!user) { setText(history,'Please log in to view your wallet.'); return; }
      const [ledgerResult,withdrawalResult] = await Promise.all([
        withTimeout(db.from('usp_wallet_ledger').select('id,entry_type,amount,status,description,created_at,order_id,deposit_id,withdrawal_id').eq('user_id',user.id).order('created_at',{ascending:false}).limit(500),'Wallet ledger query'),
        withTimeout(db.from('usp_withdrawals').select('id,gross_amount,fee_amount,net_amount,status,requested_at,network,tx_hash').eq('user_id',user.id).order('requested_at',{ascending:false}).limit(100),'Withdrawals query')
      ]);
      if (ledgerResult.error) throw ledgerResult.error;
      if (withdrawalResult.error) throw withdrawalResult.error;
      const ledger = ledgerResult.data || [], withdrawals = withdrawalResult.data || [];
      const available = ledger.filter(row => row.status === 'available').reduce((sum,row) => sum + Number(row.amount || 0),0);
      const held = ledger.filter(row => row.status === 'held').reduce((sum,row) => sum + Number(row.amount || 0),0);
      setText($('uspAvailableBalance'),fmt(available));
      setText($('uspHeldBalance'),fmt(held));
      const rows = [
        ...ledger.map(row => ({date:row.created_at,type:row.entry_type,amount:row.amount,status:row.status,detail:row.description || row.order_id || row.deposit_id || ''})),
        ...withdrawals.map(row => ({date:row.requested_at,type:'Cash out · '+row.network,amount:-Number(row.gross_amount || 0),status:row.status,detail:'Fee '+row.fee_amount+' · Net '+row.net_amount+' · '+(row.tx_hash || 'TX hash pending')}))
      ].sort((a,b) => new Date(b.date || 0) - new Date(a.date || 0));
      if (history) {
        history.replaceChildren();
        if (!rows.length) history.textContent = 'No wallet transactions yet.';
        else rows.forEach(row => {
          const item = document.createElement('article'); item.className='my-service-item';
          const title=document.createElement('strong');title.textContent=(row.type || 'Transaction')+' · '+Number(row.amount || 0).toFixed(6)+' USDT';
          const meta=document.createElement('small');meta.textContent=(row.status || '')+' · '+(row.date ? new Date(row.date).toLocaleString() : '');
          const detail=document.createElement('p');detail.textContent=row.detail || '';
          item.append(title,meta,detail);history.append(item);
        });
      }
    } catch (error) {
      setText(history,'Wallet history unavailable: '+(error?.message || String(error)));
      console.error('USP Test wallet loader:',error);
    }
  }

  const nativeLoaders = {
    messages: typeof window.uspRouteLoadMessages === 'function',
    orders: typeof window.uspRouteLoadOrders === 'function',
    wallet: typeof window.uspRouteLoadWallet === 'function'
  };
  if (!nativeLoaders.messages) window.uspRouteLoadMessages = loadMessages;
  if (!nativeLoaders.orders) window.uspRouteLoadOrders = loadOrders;
  if (!nativeLoaders.wallet) window.uspRouteLoadWallet = loadWallet;
  window.uspTestCoreReady = true;
  const initialPage = new URLSearchParams(location.search).get('page');
  if (['profile','listing','messages','orders','wallet','sellerapply'].includes(initialPage)) {
    db.auth.getUser().then(({data,error}) => {
      if (error || !data?.user) {
        $('authOverlay')?.classList.remove('hidden');
        $('loginTab')?.click();
      }
    }).catch(() => {
      $('authOverlay')?.classList.remove('hidden');
      $('loginTab')?.click();
    });
  }
  // The main SPA router runs before this file is loaded. Re-run the initial
  // page loader here even when the native loader already exists, otherwise
  // direct ?page=messages / ?page=orders URLs remain on their initial spinner.
  if (initialPage === 'messages') (window.uspRouteLoadMessages || loadMessages)();
  else if (initialPage === 'orders') (window.uspRouteLoadOrders || loadOrders)();
  else if (initialPage === 'wallet') (window.uspRouteLoadWallet || loadWallet)();

  document.addEventListener('DOMContentLoaded',setupListingSubcategory,{once:true});
  if (document.readyState !== 'loading') setupListingSubcategory();

  // One capture-phase handler routes account controls and opens Login when needed.
  async function routeAccountPage(page) {
    const protectedPages = new Set(['profile','listing','messages','orders','wallet','sellerapply','admin','adminreports','adminwallet']);
    if (protectedPages.has(page)) {
      try {
        const auth = await db.auth.getUser();
        if (auth.error || !auth.data?.user) {
          $('authOverlay')?.classList.remove('hidden');
          $('loginTab')?.click();
          return;
        }
      } catch (_) {
        $('authOverlay')?.classList.remove('hidden');
        $('loginTab')?.click();
        return;
      }
    }
    if (page === 'adminreports') page = 'admin';
    if (page === 'adminwallet') page = 'wallet';
    let routed = false;
    try { if (typeof window.uspNavigate === 'function') routed = window.uspNavigate(page) !== false; } catch (error) { console.error('USP menu navigation failed:', page, error); }
    // Enforce the destination if an older menu listener or router left it hidden.
    const routeIds = {profile:'uspProfilePage',listing:'uspListingPage',messages:'uspMessagesPage',orders:'uspReceivedOrdersPage',wallet:'uspWalletPage',security:'uspSecurityPage'};
    const route = $(routeIds[page]);
    if (!routed || !route || route.classList.contains('hidden')) window.uspForceAccountRoute?.(page, true);
    if (page === 'profile') window.uspOpenProfile?.();
    if (page === 'listing') {
      const form = $('serviceForm'), card = form?.closest('.step'), listingRoute = $('uspListingPage');
      if (listingRoute && card && !listingRoute.contains(card)) listingRoute.append(card);
      [listingRoute,card,form].forEach(node => { if(node){node.classList.remove('hidden');node.removeAttribute('hidden');node.style.setProperty('display','block','important');} });
    } else if (page === 'messages') (window.uspRouteLoadMessages || loadMessages)();
    else if (page === 'orders') (window.uspRouteLoadOrders || loadOrders)();
    else if (page === 'wallet') (window.uspRouteLoadWallet || loadWallet)();
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.id !== 'uspTestChangePasswordForm') return;
    event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
    const current = $('uspTestCurrentPassword')?.value || '';
    const next = $('uspTestNewPassword')?.value || '';
    const confirm = $('uspTestConfirmPassword')?.value || '';
    const status = $('uspTestPasswordStatus');
    const button = $('uspTestPasswordSave');
    const say = message => { if (status) status.textContent = message; };
    if (current.length < 6) { say('Current password must contain at least 6 characters.'); return; }
    if (next.length < 6) { say('New password must contain at least 6 characters.'); return; }
    if (next !== confirm) { say('New password and confirmation do not match.'); return; }
    if (next === current) { say('New password must be different from your current password.'); return; }
    if (!db?.auth) { say('Authentication is unavailable. Please refresh and try again.'); return; }
    if (button) { button.disabled = true; button.textContent = 'Updating…'; }
    try {
      const {data,error:userError} = await db.auth.getUser();
      if (userError) throw userError;
      const email = data?.user?.email;
      if (!email) throw new Error('Could not identify your signed-in email. Please sign in again.');
      const {error:verifyError} = await db.auth.signInWithPassword({email,password:current});
      if (verifyError) throw new Error('Current password is incorrect.');
      const {error:updateError} = await db.auth.updateUser({password:next});
      if (updateError) throw updateError;
      form.reset();
      say('Password updated successfully.');
    } catch (error) {
      say(error?.message || 'Password could not be updated. Please try again.');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Update Password'; }
    }
  }, true);
  window.addEventListener('click', async event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const menuItem = target.closest('#uspAccountMenu [data-page]');
    if (menuItem) {
      const page = menuItem.dataset.page;
      if (page === 'logout') return;
      // Seller routing is owned by usp-navigation-repair.js. Do not swallow this click.
      if (page === 'sellerapply') return;
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      $('uspAccountMenu')?.classList.add('hidden');
      if (page === 'marketplace') { window.uspNavigate?.('marketplace'); return; }
      await routeAccountPage(page);
      return;
    }
    if (target.closest('#profileSecurityOpen')) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      const main = document.querySelector('main');
      if (!main) return;
      let securityPage = $('uspSecurityPage');
      if (!securityPage) {
        securityPage = document.createElement('section');
        securityPage.id = 'uspSecurityPage';
        securityPage.className = 'wrap section';
        main.appendChild(securityPage);
      } else if (securityPage.parentElement !== main) {
        main.appendChild(securityPage);
      }
      // Build the security view here, rather than relying on the legacy page initializer.
      securityPage.innerHTML = `<div class="sectionhead"><div><h2>Security &amp; Authentication</h2><p class="muted">Manage your account password securely.</p></div></div>
        <div class="step" style="max-width:680px;margin:0 auto">
          <button type="button" class="btn secondary" id="uspSecurityBack" style="margin-bottom:18px">← Back to Profile</button>
          <h3>Change Password</h3>
          <p class="muted">Enter your current password, then choose a new password with at least 6 characters.</p>
          <form id="uspTestChangePasswordForm" novalidate>
            <label for="uspTestCurrentPassword">Current Password</label>
            <input class="auth-input" id="uspTestCurrentPassword" type="password" autocomplete="current-password" minlength="6" required placeholder="Enter current password">
            <label for="uspTestNewPassword" style="display:block;margin-top:14px">New Password</label>
            <input class="auth-input" id="uspTestNewPassword" type="password" autocomplete="new-password" minlength="6" required placeholder="Enter new password">
            <label for="uspTestConfirmPassword" style="display:block;margin-top:14px">Confirm New Password</label>
            <input class="auth-input" id="uspTestConfirmPassword" type="password" autocomplete="new-password" minlength="6" required placeholder="Confirm new password">
            <p id="uspTestPasswordStatus" class="muted" role="status" aria-live="polite" style="margin:12px 0"></p>
            <button type="submit" class="btn auth-submit" id="uspTestPasswordSave">Update Password</button>
          </form>
        </div>`;
      Array.from(main.children).forEach(node => node.classList.toggle('hidden', node !== securityPage));
      securityPage.classList.remove('hidden'); securityPage.removeAttribute('hidden');
      securityPage.style.setProperty('display','block','important');
      document.querySelector('.hero')?.classList.add('hidden');
      ['how','join'].forEach(id => $(id)?.classList.add('hidden'));
      const url = new URL(location.href); url.searchParams.set('page','security');
      history.replaceState({uspPage:'security'},'',url);
      document.title = 'USP Marketplace · Security & Authentication · TEST';
      window.scrollTo({top:0,behavior:'instant'});
      return;
    }
    if (target.closest('#uspSecurityChangePassword')) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      const ok = window.uspForceAccountRoute?.('changepassword', true);
      const passwordPage = $('uspChangePasswordPage');
      if (ok && passwordPage) {
        passwordPage.classList.remove('hidden'); passwordPage.removeAttribute('hidden');
        passwordPage.style.setProperty('display','block','important');
      } else console.error('USP Change Password page route is unavailable.');
      return;
    }
    if (target.closest('#uspSecurityBack, #uspPasswordBack')) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      if (target.closest('#uspPasswordBack')) window.uspForceAccountRoute?.('security', true);
      else window.uspForceAccountRoute?.('profile', true);
      return;
    }
    if (target.closest('#uspProfileButton')) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      $('uspAccountMenu')?.classList.add('hidden');
      await routeAccountPage('profile');
      return;
    }
    if (target.closest('#uspBecomeSellerLink')) {
      // Let the dedicated route handler update the URL and show the seller page.
      return;
    }
    if (target.closest('#uspSellerHeaderButton')) {
      // Let usp-navigation-repair.js handle the seller route and preserve ?page=sellerapply.
      return;
    }
    const launch = target.closest('#uspLaunchpad [data-launch-page]');
    if (launch) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      const page = launch.dataset.launchPage === 'payments' ? 'wallet' : launch.dataset.launchPage;
      if (page === 'support') { $('uspSupportFab')?.click(); return; }
      await routeAccountPage(page);
      return;
    }
    const categoryLink = target.closest('#categoryGrid a.category[data-filter]');
    if (categoryLink) {
      // The dedicated route handler owns category navigation. Allow its window-capture
      // listener to receive this event instead of swallowing it with an undefined callback.
      return;
    }
    const back = target.closest('#uspCategoryBack');
    if (back) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      // Restore the marketplace landing view without relying on competing click routers.
      const main = document.querySelector('main');
      const visibleIds = new Set(['categories','services','how','join']);
      if (main) Array.from(main.children).forEach(node => node.classList.toggle('hidden', !visibleIds.has(node.id)));
      ['categories','services','how','join'].forEach(id => {
        const node = $(id);
        if (node) { node.classList.remove('hidden'); node.removeAttribute('hidden'); node.style.removeProperty('display'); }
      });
      const hero = document.querySelector('.hero');
      if (hero) { hero.classList.remove('hidden'); hero.removeAttribute('hidden'); }
      const categoryPage = $('uspCategoryPage');
      if (categoryPage) categoryPage.classList.add('hidden');
      const url = new URL(location.href);
      url.searchParams.set('page','marketplace');
      url.searchParams.delete('category');
      history.replaceState({uspPage:'marketplace'},'',url);
      document.title='USP Marketplace · TEST — UMMI SERVICE PROVIDER';
      window.scrollTo({top:0,behavior:'instant'});
      setTimeout(() => $('categories')?.scrollIntoView({behavior:'smooth',block:'start'}),80);
      return;
    }
  }, true);
  // Keep sub-category choices synchronized if the form is opened before DOMContentLoaded handlers run.
  document.addEventListener('change', event => {
    if (event.target?.id !== 'serviceCategory') return;
    const select = $('serviceSubcategory');
    if (!select) return;
    const options = subcategories[canonical(event.target.value)] || [];
    select.replaceChildren();
    const first = document.createElement('option'); first.value=''; first.textContent=options.length?'Select a sub-category':'No sub-categories added yet'; select.append(first);
    options.forEach(value => { const option=document.createElement('option'); option.value=value; option.textContent=value; select.append(option); });
    select.disabled = !options.length;
    const label = document.querySelector('label[for="serviceSubcategory"]');
    if (label) label.hidden = !options.length;
    select.hidden = !options.length;
  });
})();