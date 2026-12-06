/* USP Marketplace in-app notifications, preferences and optional Web Push enrollment. */
(() => {
  'use strict';
  const cfg=window.USP_SUPABASE_CONFIG;
  if(!cfg?.url||!cfg?.anonKey||!window.supabase)return;
  const db=window.uspGetSupabaseClient?.();
  const $=id=>document.getElementById(id);
  const events=[
    ['new_message','New messages'],['new_order','New orders'],['order_update','Order updates'],
    ['payment_submitted','Payment submitted for review'],['payment_approved','Payment approvals'],['payment_rejected','Payment rejections'],['deposit_approved','Deposit approvals'],
    ['withdrawal_approved','Withdrawal updates'],['seller_application_decision','Seller application decisions'],
    ['listing_approved','Listing approvals'],['listing_rejected','Listing rejections'],
    ['dispute_report_update','Dispute and report updates']
  ];
  let userId=null,channel=null,loaded=false;
  const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function inject(){
    if($('uspNotificationRoot'))return;
    const style=document.createElement('style');
    style.textContent='#uspNotificationRoot{position:fixed;right:18px;top:88px;z-index:70;color:var(--text);font:14px/1.45 system-ui}#uspNotificationBell{border:1px solid var(--line);background:var(--surface);color:var(--text);border-radius:13px;padding:10px 13px;box-shadow:var(--shadow);cursor:pointer;font-weight:800}#uspNotificationCount{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:5px;border-radius:20px;background:#ea4335;color:white;font-size:11px}#uspNotificationPanel{position:absolute;right:0;top:48px;width:min(390px,calc(100vw - 28px));max-height:min(75vh,650px);overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:15px;box-shadow:var(--shadow)}#uspNotificationPanel[hidden]{display:none}#uspNotificationPanel h3{margin:0 0 10px}#uspNotificationPanel button,#uspNotificationPanel select{font:inherit}#uspNotificationRows{display:grid;gap:8px} .usp-notice{padding:10px;border:1px solid var(--line);border-radius:11px;background:var(--surface2)}.usp-notice.unread{border-left:3px solid var(--blue)}.usp-notice p{margin:4px 0}.usp-notice small{color:var(--muted)}#uspNotificationSettings{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}#uspNotificationSettings label{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:13px}#uspPushStatus{color:#fff!important;font-size:13px;font-weight:650;line-height:1.5;margin:10px 0 2px;padding:10px 12px;border:1px solid #647b9b;border-radius:10px;background:#14243a;opacity:1}#uspPushEnable{display:block!important;visibility:visible!important;opacity:1!important;width:100%;min-height:44px;margin-top:12px!important;padding:10px 14px;border:1px solid #b7c9e5!important;border-radius:10px;background:#eef4ff!important;color:#14233b!important;font-weight:800!important;cursor:pointer}#uspPushEnable:focus-visible{outline:3px solid #60a5fa;outline-offset:2px}#uspNotificationActions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}#uspNotificationActions button{border:1px solid var(--line);border-radius:9px;padding:7px 10px;background:var(--surface2);color:var(--text);cursor:pointer}';
    document.head.append(style);
    const root=document.createElement('div');root.id='uspNotificationRoot';
    root.innerHTML='<button id="uspNotificationBell" type="button" aria-label="Notifications" aria-expanded="false">🔔 <span id="uspNotificationCount" hidden>0</span></button><section id="uspNotificationPanel" hidden><h3>Notifications</h3><div id="uspNotificationActions"><button type="button" id="uspNotificationReadAll">Mark all read</button><button type="button" id="uspNotificationRefresh">Refresh</button></div><div id="uspNotificationRows">Loading…</div><div id="uspNotificationSettings"><strong>Notification settings</strong><p class="muted" style="margin:4px 0 8px">Choose which updates you receive.</p><div id="uspNotificationPrefs"></div><button type="button" id="uspPushEnable" style="margin-top:10px">Enable mobile push</button><p id="uspPushStatus">Mobile push is not active yet. USP still needs VAPID public/private keys and a secure server-side push sender. This control is shown for transparency; it cannot deliver push notifications until that infrastructure is configured. In-app notifications remain available while signed in.</p></div></section>';
    document.body.append(root);
    $('uspNotificationBell').addEventListener('click',()=>{const panel=$('uspNotificationPanel'),open=panel.hidden;panel.hidden=!open;$('uspNotificationBell').setAttribute('aria-expanded',String(open));if(open)refresh();});
    $('uspNotificationRefresh').addEventListener('click',refresh);
    $('uspNotificationReadAll').addEventListener('click',markAllRead);
    $('uspNotificationPrefs').addEventListener('change',savePrefs);
    $('uspPushEnable').addEventListener('click',enablePush);
    document.addEventListener('click',e=>{if(!root.contains(e.target)){$('uspNotificationPanel').hidden=true;$('uspNotificationBell').setAttribute('aria-expanded','false');}});
  }
  async function currentUser(){if(false)return null;const {data,error}=await db.auth.getUser();if(error)throw error;return data.user;}
  async function loadPrefs(){
    const {data,error}=await db.from('usp_notification_settings').select('event_preferences,push_enabled').eq('user_id',userId).maybeSingle();
    if(error)throw error;
    const prefs=data?.event_preferences||{};
    $('uspNotificationPrefs').replaceChildren();
    events.forEach(([key,label])=>{const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.event=key;input.checked=prefs[key]!==false;row.append(input,document.createTextNode(label));$('uspNotificationPrefs').append(row);});
    if(data?.push_enabled)$('uspPushStatus').textContent='This device has a push subscription registered, but mobile push delivery is not active until USP configures VAPID keys and a secure server-side push sender.';
  }
  async function savePrefs(){
    const event_preferences=Object.fromEntries(events.map(([key])=>[key,$('uspNotificationPrefs').querySelector('[data-event="'+key+'"]').checked]));
    const {error}=await db.from('usp_notification_settings').upsert({user_id:userId,event_preferences,updated_at:new Date().toISOString()},{onConflict:'user_id'});
    if(error){$('uspPushStatus').textContent='Could not save settings: '+error.message;return;}
    $('uspPushStatus').textContent='Notification preferences saved.';
  }
  function render(rows){
    const host=$('uspNotificationRows');host.replaceChildren();
    if(!rows.length){host.textContent='You have no notifications yet.';}
    rows.forEach(row=>{
      const item=document.createElement('article');item.className='usp-notice'+(row.read_at?'':' unread');
      const title=document.createElement('strong');title.textContent=row.title;
      const body=document.createElement('p');body.textContent=row.body;
      const date=document.createElement('small');date.textContent=new Date(row.created_at).toLocaleString();
      item.append(title,body,date);
      if(!row.read_at){const button=document.createElement('button');button.type='button';button.textContent='Mark read';button.style.cssText='float:right;border:0;background:transparent;color:var(--blue);cursor:pointer';button.addEventListener('click',async()=>{const {error}=await db.from('usp_notifications').update({read_at:new Date().toISOString()}).eq('id',row.id).eq('user_id',userId);if(!error)refresh();});item.append(button);}
      host.append(item);
    });
    const unread=rows.filter(r=>!r.read_at).length,count=$('uspNotificationCount');count.textContent=unread>99?'99+':String(unread);count.hidden=unread===0;
  }
  async function refresh(){
    if(!userId)return;
    const {data,error}=await db.from('usp_notifications').select('id,event_type,title,body,created_at,read_at,entity_type,entity_id').eq('user_id',userId).order('created_at',{ascending:false}).limit(100);
    if(error){$('uspNotificationRows').textContent='Could not load notifications: '+error.message;return;}
    render(data||[]);
  }
  async function markAllRead(){
    const {error}=await db.from('usp_notifications').update({read_at:new Date().toISOString()}).eq('user_id',userId).is('read_at',null);
    if(error)$('uspNotificationRows').textContent='Could not mark notifications read: '+error.message;else refresh();
  }
  async function subscribeRealtime(){
    if(channel)await db.removeChannel(channel);
    channel=db.channel('usp-notifications-'+userId).on('postgres_changes',{event:'INSERT',schema:'public',table:'usp_notifications',filter:'user_id=eq.'+userId},payload=>{
      const n=payload.new;
      if(document.visibilityState==='visible'&&'Notification'in window&&Notification.permission==='granted')new Notification(n.title,{body:n.body,icon:'/usp-logo.svg'});
      refresh();
    }).subscribe();
  }
  function b64ToBytes(value){const pad='='.repeat((4-value.length%4)%4),raw=atob((value+pad).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
  async function enablePush(){
    const publicKey=window.USP_WEB_PUSH_PUBLIC_KEY;
    if(!publicKey){$('uspPushStatus').textContent='Web Push sender is not configured yet. A VAPID public/private key pair and server-side sender secret are required before mobile push can be enabled.';return;}
    if(!('serviceWorker'in navigator)||!('PushManager'in window)){ $('uspPushStatus').textContent='This browser does not support Web Push. In-app notifications remain available.';return;}
    try{
      const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Notification permission was not granted.');
      const reg=await navigator.serviceWorker.register('/usp-notifications-sw.js',{scope:'/'});
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToBytes(publicKey)});
      const raw=sub.toJSON();
      const {error}=await db.from('usp_push_subscriptions').upsert({user_id:userId,endpoint:raw.endpoint,p256dh:raw.keys.p256dh,auth_secret:raw.keys.auth,device_label:navigator.userAgent.slice(0,180),updated_at:new Date().toISOString()},{onConflict:'endpoint'});
      if(error)throw error;
      const settings=await db.from('usp_notification_settings').upsert({user_id:userId,push_enabled:true},{onConflict:'user_id'});
      if(settings.error)throw settings.error;
      $('uspPushStatus').textContent='This device is subscribed. Push delivery will start when the secure server-side sender is configured.';
    }catch(error){$('uspPushStatus').textContent='Push setup failed: '+(error.message||String(error));}
  }
  async function start(){
    const user=await currentUser();
    if(!user){userId=null;if(channel){await db.removeChannel(channel);channel=null;}$('uspNotificationRoot')?.remove();return;}
    if(userId===user.id&&loaded)return;
    userId=user.id;inject();await loadPrefs();await refresh();await subscribeRealtime();loaded=true;
    if('serviceWorker'in navigator)navigator.serviceWorker.register('/usp-notifications-sw.js',{scope:'/'}).catch(e=>console.warn('USP notification worker',e));
  }
  db.auth.onAuthStateChange((_event,session)=>{if(!session?.user){userId=null;loaded=false;if(channel){db.removeChannel(channel);channel=null;}$('uspNotificationRoot')?.remove();}else{loaded=false;setTimeout(()=>start().catch(e=>console.error('USP notifications',e)),0);}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>start().catch(e=>console.error('USP notifications',e)),{once:true});else start().catch(e=>console.error('USP notifications',e));
  window.uspNotificationsRefresh=refresh;
})();