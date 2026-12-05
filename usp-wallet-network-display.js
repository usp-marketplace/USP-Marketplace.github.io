/* USP Test-only: network-specific USDT deposit address + QR display. */
(() => {
  'use strict';
  const addresses = {
    BEP20: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354',
    TRC20: 'TRgwh36CZaLbRTtE3b2JoJhfcoA1bEeXCe',
    POLYGON: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354',
    ERC20: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354'
  };
  const selectId = 'uspDepositNetwork';
  const cardId = 'uspDepositNetworkAddressCard';
  function render() {
    const select=document.getElementById(selectId),target=document.getElementById(cardId);
    if(!select||!target)return false;
    const network=String(select.value||'').trim().toUpperCase(),address=addresses[network];
    target.replaceChildren();target.dataset.uspRenderedNetwork=network;
    if(!network){target.style.display='none';return true;}
    if(!address){target.textContent='Please select a supported USDT network.';return true;}
    target.style.display='flex';target.style.flexWrap='wrap';target.style.alignItems='center';
    target.style.gap='16px';target.style.minHeight='190px';target.style.visibility='visible';
    const qr=document.createElement('img');qr.alt=network+' USDT deposit QR code';
    qr.width=220;qr.height=220;qr.loading='eager';qr.decoding='async';
    qr.style.cssText='width:220px;height:220px;object-fit:contain;background:#fff;border-radius:12px;padding:6px;flex:0 0 220px';
    qr.src='https://api.qrserver.com/v1/create-qr-code/?size=320x320&format=png&data='+encodeURIComponent(address);
    qr.onerror=()=>{qr.alt='QR code could not load. Use the displayed matching address only.';qr.style.display='none';};
    const details=document.createElement('div');details.style.cssText='min-width:220px;flex:1;overflow-wrap:anywhere';
    const title=document.createElement('strong');title.textContent='USP '+network+' · USDT Deposit';
    const value=document.createElement('p');value.textContent=address;
    value.style.cssText='margin:9px 0;font-weight:800;overflow-wrap:anywhere;user-select:all';
    const copy=document.createElement('button');copy.type='button';copy.className='btn secondary';copy.textContent='Copy Address';
    copy.addEventListener('click',async()=>{
      try{
        if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(address);
        else{const field=document.createElement('textarea');field.value=address;field.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('Clipboard copy is unavailable.');}
        copy.textContent='Copied!';
      }catch(error){copy.textContent='Copy failed — select address';console.error('USP deposit address copy failed:',error);}
    });
    const warning=document.createElement('p');warning.textContent='Send USDT on '+network+' only. Do not use another network or token. Wrong-network transfers may be permanently lost.';
    warning.style.cssText='flex-basis:100%;margin:0;color:#b45309;font-weight:700;font-size:13px;line-height:1.5';
    details.append(title,value,copy);target.append(qr,details,warning);return true;
  }
  function init(){
    const select=document.getElementById(selectId),target=document.getElementById(cardId);
    if(!select||!target)return;
    if(!select.dataset.uspDepositAddressBound){select.dataset.uspDepositAddressBound='1';select.addEventListener('change',render);}
    if(target.dataset.uspRenderedNetwork!==String(select.value||'').trim().toUpperCase())render();
  }
  // The wallet markup is already present when this footer script runs. Do not
  // observe the entire document: render() mutates the address card, which used
  // to retrigger init() and create an endless MutationObserver/render loop.
  init();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  window.uspRenderDepositNetworkAddress=render;
})();