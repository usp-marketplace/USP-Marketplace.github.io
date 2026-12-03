/* USP Test-only: seller's own shop and live seller stats. */
(() => {
  'use strict';
  const cfg = window.USP_SUPABASE_CONFIG;
  if (!cfg || !window.supabase) {
    console.error('USP My Shop: Supabase configuration is unavailable.');
    return;
  }
  const db = window.uspSupabaseClient || window.supabase.createClient(cfg.url, cfg.anonKey);
  const $ = id => document.getElementById(id);
  let requestNo = 0;

  function ensureMenuItem() {
    const menu = $('uspAccountMenu');
    if (!menu) return;
    if (menu.querySelector('[data-page="my-shop"]')) return;
    const item = document.createElement('button');
    item.type = 'button';
    item.dataset.page = 'my-shop';
    item.innerHTML = '<span class="usp-account-icon">🏪</span><span class="usp-account-label">My Shop</span><span class="usp-account-arrow">›</span>';
    const received = menu.querySelector('[data-page="orders"]');
    const buyerOrders = menu.querySelector('[data-page="your-orders"]');
    if (received) received.insertAdjacentElement('afterend', item);
    else if (buyerOrders) buyerOrders.insertAdjacentElement('beforebegin', item);
    else menu.append(item);
  }

  function ensurePage() {
    let page = $('uspMyShopPage');
    if (page) return page;
    page = document.createElement('section');
    page.id = 'uspMyShopPage';
    page.className = 'wrap section hidden';
    page.innerHTML = `
      <div class="usp-my-shop-heading"><strong id="uspMyShopName">My Shop</strong></div>
      <div class="usp-my-shop-stats">
        <article class="usp-my-shop-stat"><span>Total Earning</span><strong id="uspMyShopEarning">0.00 USDT</strong></article>
        <article class="usp-my-shop-stat"><span>Total Listing</span><strong id="uspMyShopListings">0</strong></article>
        <article class="usp-my-shop-stat"><span>Complete Order</span><strong id="uspMyShopComplete">0</strong></article>
        <article class="usp-my-shop-stat"><span>Pending Order</span><strong id="uspMyShopPending">0</strong></article>
      </div>
      <p id="uspMyShopStatus" class="muted" role="status" style="margin-top:18px">Loading your shop…</p>
    `;
    const main = document.querySelector('main');
    if (main) main.append(page);
    return page;
  }

  function showPage(writeUrl = true) {
    const page = ensurePage();
    const main = document.querySelector('main');
    if (!main || !page) return;
    Array.from(main.children).forEach(node => node.classList.toggle('hidden', node !== page));
    page.classList.remove('hidden');
    page.style.setProperty('display', 'block', 'important');
    document.querySelector('.hero')?.classList.add('hidden');
    ['how', 'join'].forEach(id => $(id)?.classList.add('hidden'));
    if (writeUrl) {
      const url = new URL(location.href);
      if (url.searchParams.get('page') !== 'my-shop') {
        url.searchParams.set('page', 'my-shop');
        history.pushState({ uspPage: 'my-shop' }, '', url);
      }
    }
    document.title = 'USP Marketplace · My Shop';
    window.scrollTo({ top: 0, behavior: 'instant' });
    loadStats();
  }

  async function openMyShop() {
    try {
      const auth = await db.auth.getUser();
      if (auth.error) throw auth.error;
      const user = auth.data?.user;
      if (!user) { window.location.href = '/test/?page=login'; return; }
      const app = await db.from('seller_applications').select('shop_name,status').eq('user_id', user.id).maybeSingle();
      if (app.error) throw app.error;
      if (String(app.data?.status || '').toLowerCase() !== 'approved') {
        if (typeof window.uspNavigate === 'function') window.uspNavigate('sellerapply');
        else window.uspForceAccountRoute?.('sellerapply', true);
        return;
      }
      showPage(true);
    } catch (error) {
      console.error('USP My Shop navigation:', error);
      const page = ensurePage();
      page.classList.remove('hidden');
      page.style.setProperty('display', 'block', 'important');
      setText('uspMyShopStatus', 'Could not open your shop: ' + (error?.message || String(error)));
    }
  }

  function money(value) {
    const amount = Number(value || 0);
    return (Number.isFinite(amount) ? amount : 0).toLocaleString(undefined, {
      minimumFractionDigits: 2, maximumFractionDigits: 6
    }) + ' USDT';
  }
  function setText(id, value) {
    const node = $(id);
    if (node) node.textContent = value;
  }
  function isComplete(status) {
    return ['complete', 'completed'].includes(String(status || '').trim().toLowerCase());
  }
  function isExcluded(status) {
    return ['cancelled', 'canceled', 'refunded', 'rejected', 'failed'].includes(String(status || '').trim().toLowerCase());
  }

  async function loadStats() {
    const run = ++requestNo;
    setText('uspMyShopStatus', 'Loading your shop data…');
    setText('uspMyShopEarning', '0.00 USDT');
    setText('uspMyShopListings', '0');
    setText('uspMyShopComplete', '0');
    setText('uspMyShopPending', '0');
    try {
      const auth = await db.auth.getUser();
      if (auth.error) throw auth.error;
      const user = auth.data?.user;
      if (!user) {
        setText('uspMyShopName', 'My Shop');
        setText('uspMyShopStatus', 'Please log in to view your shop.');
        return;
      }
      const [application, listings, orders] = await Promise.all([
        db.from('seller_applications').select('shop_name').eq('user_id', user.id).maybeSingle(),
        db.from('services').select('id', { count: 'exact', head: true }).eq('seller_id', user.id),
        db.from('orders').select('status,final_price,amount').eq('seller_id', user.id)
      ]);
      if (application.error) throw application.error;
      if (listings.error) throw listings.error;
      if (orders.error) throw orders.error;
      if (run !== requestNo) return;

      const shopName = application.data?.shop_name?.trim() || user.user_metadata?.shop_name || 'My Shop';
      const sellerOrders = orders.data || [];
      const completeOrders = sellerOrders.filter(order => isComplete(order.status));
      const pendingOrders = sellerOrders.filter(order => !isComplete(order.status) && !isExcluded(order.status));
      // Seller payout is 97% of the final order price under USP's existing 3% seller fee.
      const earnings = completeOrders.reduce((sum, order) => {
        const price = Number(order.final_price ?? order.amount ?? 0);
        return sum + (Number.isFinite(price) ? price * 0.97 : 0);
      }, 0);

      setText('uspMyShopName', shopName);
      setText('uspMyShopEarning', money(earnings));
      setText('uspMyShopListings', String(listings.count || 0));
      setText('uspMyShopComplete', String(completeOrders.length));
      setText('uspMyShopPending', String(pendingOrders.length));
      setText('uspMyShopStatus', 'Your shop statistics are up to date.');
    } catch (error) {
      if (run !== requestNo) return;
      setText('uspMyShopStatus', 'Shop data could not be loaded: ' + (error?.message || String(error)));
      console.error('USP My Shop loader:', error);
    }
  }

  // Capture the menu click before existing account-menu handlers can route it elsewhere.
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('#uspHamburger')) {
      setTimeout(ensureMenuItem, 0);
      return;
    }
    const item = target.closest('#uspAccountMenu [data-page="my-shop"]');
    if (!item) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    $('uspAccountMenu')?.classList.add('hidden');
    showPage(true);
  }, true);

  const observer = new MutationObserver(ensureMenuItem);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  ensureMenuItem();

  window.addEventListener('popstate', () => {
    if (new URL(location.href).searchParams.get('page') === 'my-shop') showPage(false);
  });
  if (new URL(location.href).searchParams.get('page') === 'my-shop') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => showPage(false), { once: true });
    else showPage(false);
  }
})();