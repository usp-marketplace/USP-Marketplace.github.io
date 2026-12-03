/* USP Test-only: buyer's Your Orders summary and date filters. */
(() => {
  'use strict';
  const cfg = window.USP_SUPABASE_CONFIG;
  if (!cfg || !window.supabase) {
    console.error('USP Your Orders: Supabase configuration is unavailable.');
    return;
  }
  const db = window.uspSupabaseClient || window.supabase.createClient(cfg.url, cfg.anonKey);
  const $ = id => document.getElementById(id);
  let requestNo = 0;

  function periodStart(value) {
    const now = new Date();
    const start = new Date(now);
    if (value === '24h') start.setHours(start.getHours() - 24);
    else if (value === '7d') start.setDate(start.getDate() - 7);
    else if (value === '1m') start.setMonth(start.getMonth() - 1);
    else if (value === '6m') start.setMonth(start.getMonth() - 6);
    else if (value === '1y') start.setFullYear(start.getFullYear() - 1);
    return start;
  }

  function isComplete(status) {
    return ['complete', 'completed'].includes(String(status || '').trim().toLowerCase());
  }
  function isCancelledOrRefunded(status) {
    return ['cancelled', 'canceled', 'refunded', 'rejected', 'failed'].includes(String(status || '').trim().toLowerCase());
  }
  function money(value) {
    const n = Number(value || 0);
    return (Number.isFinite(n) ? n : 0).toLocaleString(undefined, {
      minimumFractionDigits: 2, maximumFractionDigits: 6
    }) + ' USDT';
  }
  function setText(id, value) {
    const node = $(id);
    if (node) node.textContent = value;
  }
  function setStats(orders) {
    const complete = orders.filter(row => isComplete(row.status)).length;
    const pending = orders.filter(row => !isComplete(row.status) && !isCancelledOrRefunded(row.status)).length;
    const spent = orders.reduce((sum, row) => {
      const amount = Number(row.final_price ?? row.amount ?? 0);
      return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0);
    setText('uspYourOrdersAll', String(orders.length));
    setText('uspYourOrdersPending', String(pending));
    setText('uspYourOrdersComplete', String(complete));
    setText('uspYourOrdersSpent', money(spent));
  }

  async function loadYourOrders() {
    if(window.uspGuestDemoActive){return;}
    const page = $('uspYourOrdersPage');
    if (!page) return;
    const run = ++requestNo;
    const period = $('uspYourOrdersPeriod')?.value || '24h';
    setStats([]);
    const initialLabel = $('uspYourOrdersPeriod')?.selectedOptions?.[0]?.textContent || 'selected period';
    setText('uspYourOrdersStatus', 'No orders found for ' + initialLabel + '. All four boxes show 0.');
    try {
      const auth = await db.auth.getUser();
      if (auth.error) throw auth.error;
      const user = auth.data?.user;
      if (!user) {
        setText('uspYourOrdersStatus', 'Please log in to view your orders.');
        return;
      }
      const since = periodStart(period).toISOString();
      const pageSize = 500;
      const all = [];
      for (let offset = 0; ; offset += pageSize) {
        const result = await db.from('orders')
          .select('id,status,created_at,final_price,amount')
          .eq('buyer_id', user.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (result.error) throw result.error;
        const batch = result.data || [];
        all.push(...batch);
        if (batch.length < pageSize) break;
      }
      if (run !== requestNo) return;
      setStats(all);
      const label = $('uspYourOrdersPeriod')?.selectedOptions?.[0]?.textContent || 'selected period';
      setText('uspYourOrdersStatus', all.length
        ? all.length + ' order' + (all.length === 1 ? '' : 's') + ' found for ' + label + '.'
        : 'No orders found for ' + label + '. All four boxes show 0.');
    } catch (error) {
      if (run !== requestNo) return;
      setStats([]);
      setText('uspYourOrdersStatus', 'Your orders could not be loaded: ' + (error?.message || String(error)));
      console.error('USP Your Orders loader:', error);
    }
  }

  window.uspRouteLoadYourOrders = loadYourOrders;
  const period = $('uspYourOrdersPeriod');
  if (period) period.addEventListener('change', loadYourOrders);

  // Also support direct links such as /test/?page=your-orders.
  const initialPage = new URLSearchParams(location.search).get('page');
  if (initialPage === 'your-orders') loadYourOrders();
})();