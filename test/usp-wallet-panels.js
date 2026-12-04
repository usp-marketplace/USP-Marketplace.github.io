/* USP Test-only wallet accordion: Deposit, Cash Out and both histories are mutually exclusive. */
(()=>{'use strict';
 const page=document.getElementById('uspWalletPage'),cashForm=document.getElementById('uspCashoutForm'),depositForm=document.getElementById('uspDepositForm');
 if(!page||!cashForm||!depositForm||page.dataset.uspWalletPanelsReady==='1')return;
 const cashPanel=cashForm.closest('.step'),depositPanel=depositForm.closest('.step');if(!cashPanel||!depositPanel)return;
 page.dataset.uspWalletPanelsReady='1';
 const historySection=document.getElementById('uspDepositHistoryToggle')?.closest('.step');
 const depositHistoryButton=document.getElementById('uspDepositHistoryToggle'),withdrawHistoryButton=document.getElementById('uspWithdrawHistoryToggle');
 const depositHistoryPanel=document.getElementById('uspDepositHistoryPanel'),withdrawHistoryPanel=document.getElementById('uspWithdrawHistoryPanel');
 const controls=document.createElement('div');controls.id='uspWalletFormToggles';
 controls.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;margin:0 0 16px';
 const makeButton=(id,label)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.setAttribute('aria-expanded','false');b.style.cssText='min-width:0;min-height:46px;padding:12px 14px;border:1px solid #38bdf8;border-radius:12px;background:#0b1f3a;color:#7dd3fc;font-weight:800;cursor:pointer';return b;};
 const depositButton=makeButton('uspWalletDepositToggle','Deposit'),cashButton=makeButton('uspWalletCashoutToggle','Cash Out');
 controls.append(depositButton,cashButton);
 [depositHistoryButton,withdrawHistoryButton].forEach(button=>{if(button){button.style.cssText='min-width:0;min-height:46px;padding:12px 14px;border:1px solid #38bdf8;border-radius:12px;background:#0b1f3a;color:#7dd3fc;font-weight:800;cursor:pointer';controls.append(button);}});
 const balances=page.querySelector('.dashboard-grid');
 if(balances)balances.after(controls);else page.append(controls);
 let open='';
 const setOpen=next=>{
  open=next||'';const dep=open==='deposit',cash=open==='cashout',depHistory=open==='depositHistory',withHistory=open==='withdrawHistory';
  depositPanel.classList.toggle('hidden',!dep);depositPanel.style.display=dep?'block':'none';
  cashPanel.classList.toggle('hidden',!cash);cashPanel.style.display=cash?'block':'none';
  if(historySection){historySection.classList.toggle('hidden',!(depHistory||withHistory));historySection.style.display=(depHistory||withHistory)?'block':'none';}
  if(depositHistoryPanel)depositHistoryPanel.classList.toggle('hidden',!depHistory);
  if(withdrawHistoryPanel)withdrawHistoryPanel.classList.toggle('hidden',!withHistory);
  [[depositButton,dep],[cashButton,cash],[depositHistoryButton,depHistory],[withdrawHistoryButton,withHistory]].forEach(([button,active])=>{
   if(!button)return;button.setAttribute('aria-expanded',String(active));
   if(button===depositHistoryButton)button.textContent=(active?'− ':'＋ ')+'Deposit History';
   if(button===withdrawHistoryButton)button.textContent=(active?'− ':'＋ ')+'Withdraw History';
   button.style.background=active?'#38bdf8':'#0b1f3a';button.style.color=active?'#082f49':'#7dd3fc';
  });
  page.dataset.uspWalletOpenSection=open;
 };
 const toggle=section=>setOpen(open===section?'':section);
 depositButton.addEventListener('click',()=>toggle('deposit'));cashButton.addEventListener('click',()=>toggle('cashout'));
 // Guest preview uses clearly synthetic examples; private account history is never read here.
 const demoRows={
  deposit:[
   {title:'Deposit · 25.00 USDT',date:'Today · 10:42',status:'Pending',detail:'TRC20 · Demo transaction'},
   {title:'Deposit · 50.00 USDT',date:'Yesterday · 16:18',status:'Approved',detail:'BEP20 · Demo transaction'},
   {title:'Deposit · 10.00 USDT',date:'2 days ago · 09:05',status:'Rejected',detail:'ERC20 · Demo transaction'}
  ],
  withdraw:[
   {title:'Withdrawal · 20.00 USDT',date:'Today · 11:20',status:'Pending',detail:'TRC20 · Demo request'},
   {title:'Withdrawal · 15.00 USDT',date:'Yesterday · 14:35',status:'Approved',detail:'POLYGON · Demo request'},
   {title:'Withdrawal · 10.00 USDT',date:'3 days ago · 18:10',status:'Cancelled',detail:'BEP20 · Demo request'}
  ]
 };
 const showDemoHistory=(panel,kind)=>{
  if(!panel)return;panel.replaceChildren();
  demoRows[kind].forEach(row=>{
   const card=document.createElement('article');card.className='my-service-item';
   const title=document.createElement('strong');title.textContent=row.title;
   const date=document.createElement('small');date.textContent=row.date;
   const badge=document.createElement('span');badge.textContent=row.status;
   badge.style.cssText='display:inline-block;margin:6px 0;padding:4px 9px;border-radius:999px;font-size:12px;font-weight:800;';
   const status=row.status.toLowerCase();
   if(status==='pending')badge.style.cssText+='background:#fef3c7;color:#92400e;';
   else if(status==='approved')badge.style.cssText+='background:#dcfce7;color:#166534;';
   else badge.style.cssText+='background:#fee2e2;color:#991b1b;';
   const detail=document.createElement('p');detail.className='muted';detail.textContent=row.detail;
   card.append(title,date,badge,detail);panel.append(card);
  });
 };
 // Capture the history-button action before older page handlers. This prevents competing
 // accordion handlers from immediately re-hiding a panel after it has been opened.
 document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const button=target.closest('#uspDepositHistoryToggle,#uspWithdrawHistoryToggle');if(!button||!page.contains(button))return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const isDeposit=button===depositHistoryButton,section=isDeposit?'depositHistory':'withdrawHistory';
  const opening=open!==section;setOpen(opening?section:'');
  if(opening&&window.uspGuestDemoActive)showDemoHistory(isDeposit?depositHistoryPanel:withdrawHistoryPanel,isDeposit?'deposit':'withdraw');
 },true);
 window.uspSetWalletAccordion=setOpen;
 const applyRoute=()=>{const route=new URL(location.href).searchParams.get('page');if(route==='withdraw')setOpen('cashout');else if(route==='wallet')setOpen('');};
 window.addEventListener('popstate',applyRoute);
 setOpen(new URL(location.href).searchParams.get('page')==='withdraw'?'cashout':(page.dataset.uspWalletRequestedSection||''));
})();