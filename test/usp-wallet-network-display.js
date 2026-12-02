/* USP Test-only wallet network address, QR and copy display. */
(() => {
  'use strict';
  const addresses = {
    TRC20: 'TRgwh36CZaLbRTtE3b2JoJhfcoA1bEeXCe',
    ERC20: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354',
    BEP20: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354',
    POLYGON: '0x440D7ebc09015B5B527cE5968cf0BA9E9AFfb354'
  };
  const $ = id => document.getElementById(id);

  function makeCard(network, purpose) {
    const address = addresses[network] || addresses.TRC20;
    const card = document.createElement('div');
    card.className = 'usp-wallet-network-card';
    card.setAttribute('aria-live', 'polite');

    const qr = document.createElement('img');
    qr.alt = network + ' USP wallet QR code';
    qr.loading = 'lazy';
    qr.referrerPolicy = 'no-referrer';
    qr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&format=png&data=' + encodeURIComponent(address);

    const details = document.createElement('div');
    details.className = 'usp-wallet-network-address';
    const heading = document.createElement('strong');
    heading.textContent = 'USP ' + network + ' address';
    const value = document.createElement('p');
    value.style.margin = '8px 0';
    value.textContent = address;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn secondary usp-wallet-copy';
    copy.textContent = 'Copy Address';
    copy.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(address);
        } else {
          const input = document.createElement('textarea');
          input.value = address;
          input.style.position = 'fixed';
          input.style.opacity = '0';
          document.body.append(input);
          input.select();
          const copied = document.execCommand('copy');
          input.remove();
          if (!copied) throw new Error('Copy is unavailable in this browser.');
        }
        copy.textContent = 'Copied!';
        setTimeout(() => { copy.textContent = 'Copy Address'; }, 1800);
      } catch (err) {
        copy.textContent = 'Copy failed — select address';
        console.error('USP wallet address copy failed:', err);
      }
    });
    details.append(heading, value, copy);

    const warning = document.createElement('p');
    warning.className = 'usp-wallet-network-warning';
    warning.textContent = purpose === 'cashout'
      ? 'Network selected: ' + network + '. This QR/address belongs to USP and is for deposits only — do NOT use it as your cash-out destination. Enter your own receiving wallet address above, on the same network.'
      : 'Send USDT on ' + network + ' only. Sending another coin or using a different network may permanently lose your funds. Verify the network before transferring.';
    card.append(qr, details, warning);
    return card;
  }

  function attach(selectId, purpose) {
    const select = $(selectId);
    if (!select || select.dataset.uspNetworkDisplay === 'ready') return;
    select.dataset.uspNetworkDisplay = 'ready';
    const card = document.createElement('div');
    card.id = selectId + 'AddressCard';
    select.insertAdjacentElement('afterend', card);
    const render = () => {
      const network = String(select.value || '').toUpperCase();
      card.replaceChildren(makeCard(addresses[network] ? network : 'TRC20', purpose));
    };
    select.addEventListener('change', render);
    render();
  }

  function init() {
    attach('uspDepositNetwork', 'deposit');
    attach('uspCashoutNetwork', 'cashout');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();