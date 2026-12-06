/* USP wallet accordion: Deposit, Cash Out and both histories are mutually exclusive. */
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
 // Capture the history-button action before older page handlers. This prevents competing
 // accordion handlers from immediately re-hiding a panel after it has been opened.
 document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const button=target.closest('#uspDepositHistoryToggle,#uspWithdrawHistoryToggle');if(!button||!page.contains(button))return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const isDeposit=button===depositHistoryButton,section=isDeposit?'depositHistory':'withdrawHistory';
  const opening=open!==section;setOpen(opening?section:'');
  
 },true);
 ['uspCashoutQr','uspDepositProof'].forEach(id=>{const input=document.getElementById(id),status=document.getElementById(id+'Name');if(input&&status)input.addEventListener('change',()=>{status.textContent=input.files&&input.files[0]?input.files[0].name:'No file chosen';});});
 window.uspSetWalletAccordion=setOpen;
 const applyRoute=()=>{const route=new URL(location.href).searchParams.get('page');if(route==='withdraw')setOpen('cashout');else if(route==='wallet')setOpen('');};
 window.addEventListener('popstate',applyRoute);
 setOpen(new URL(location.href).searchParams.get('page')==='withdraw'?'cashout':(page.dataset.uspWalletRequestedSection||''));
})();