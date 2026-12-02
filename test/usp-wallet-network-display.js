/* USP Test-only: robust Deposit network address + QR display. Cash Out intentionally excluded. */
(() => {
  'use strict';
  const addresses = {
    TRC20: 'TRgwh36CZaLbRTtE3b2JoJhfcoA1bEeXCe',
    ERC20: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354',
    BEP20: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354',
    POLYGON: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354'
  };
  const selectId = 'uspDepositNetwork';
  const cardId = 'uspDepositNetworkAddressCard';

  function render() {
    const select = document.getElementById(selectId);
    const target = document.getElementById(cardId);
    if (!select || !target) return false;
    const network = String(select.value || 'TRC20').trim().toUpperCase();
    const address = addresses[network];
    if (!address) {
      target.textContent = 'Please select a supported USDT network.';
      target.dataset.uspRenderedNetwork = '';
      return true;
    }
    if (target.dataset.uspRenderedNetwork === network && target.childElementCount > 0) return true;

    target.replaceChildren();
    target.style.display = 'flex';
    target.style.minHeight = '190px';
    target.style.visibility = 'visible';

    const qr = document.createElement('img');
    qr.alt = network + ' USDT deposit QR code';
    qr.width = 180;
    qr.height = 180;
    qr.loading = 'eager';
    qr.decoding = 'async';
    qr.style.cssText = 'width:180px;height:180px;object-fit:contain;background:#fff;border-radius:10px;padding:6px;flex:0 0 180px';
    qr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&format=png&data=' + encodeURIComponent(address);

    const details = document.createElement('div');
    details.style.cssText = 'min-width:220px;flex:1;overflow-wrap:anywhere';
    const title = document.createElement('strong');
    title.textContent = 'USP ' + network + ' Deposit Address';
    const value = document.createElement('p');
    value.textContent = address;
    value.style.cssText = 'margin:9px 0;font-weight:800;overflow-wrap:anywhere;user-select:all';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn secondary';
    copy.textContent = 'Copy Address';
    copy.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(address);
        else {
          const field = document.createElement('textarea');
          field.value = address;
          field.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.append(field);
          field.select();
          const ok = document.execCommand('copy');
          field.remove();
          if (!ok) throw new Error('Clipboard copy is unavailable.');
        }
        copy.textContent = 'Copied!';
      } catch (error) {
        copy.textContent = 'Copy failed — select address';
        console.error('USP deposit address copy failed:', error);
      }
    });
    const warning = document.createElement('p');
    warning.textContent = 'IMPORTANT: Send USDT on ' + network + ' only. Do not send USDT through another blockchain or send a different token. Wrong-network transfers may be permanently lost.';
    warning.style.cssText = 'flex-basis:100%;margin:0;color:#b45309;font-weight:700;font-size:13px;line-height:1.5';
    details.append(title, value, copy);
    target.append(qr, details, warning);
    target.dataset.uspRenderedNetwork = network;
    return true;
  }

  function init() {
    const select = document.getElementById(selectId);
    if (select && !select.dataset.uspDepositAddressBound) {
      select.dataset.uspDepositAddressBound = '1';
      select.addEventListener('change', render);
    }
    render();
  }

  // Run immediately, on DOM readiness, and when SPA scripts insert/rebuild the Wallet form.
  init();
  document.addEventListener('DOMContentLoaded', init);
  const observer = new MutationObserver(() => init());
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.uspRenderDepositNetworkAddress = render;
})();