/* USP Test-only runtime diagnostics. Visible on ?debug=1 or account route failures. */
(() => {
 'use strict';
 const params=new URLSearchParams(location.search);
 const enabled=params.get('debug')==='1'||['security','profile'].includes(params.get('page'));
 const preferenceKey='uspTestRuntimeDiagnosticsCollapsed';
 if(!enabled)return;
 let panel,body,lines=[];
 const stamp=()=>new Date().toLocaleTimeString();
 function write(message){
  const line='['+stamp()+'] '+String(message);
  lines.push(line);if(lines.length>24)lines.shift();
  if(body)body.textContent=lines.join('\n');
 }
 function state(){
  const main=document.querySelector('main');
  const sec=document.getElementById('uspSecurityPage');
  const prof=document.getElementById('uspProfilePage');
  const form=document.getElementById('profileForm');
  const describe=n=>!n?'missing':('present; hiddenClass='+n.classList.contains('hidden')+'; display='+getComputedStyle(n).display+'; parent='+(n.parentElement?.tagName+'#'+(n.parentElement?.id||'')));
  write('STATE urlPage='+params.get('page')+'; uspNavigate='+typeof window.uspNavigate);
  write('main='+(main?'present; children='+Array.from(main.children).map(n=>n.id||n.tagName).join(','):'missing'));
  write('security='+describe(sec));
  write('profilePage='+describe(prof)+'; profileForm='+describe(form));
  write('routerStep='+(window.uspRouterStep||'(not set)'));
  write('routerInitError='+(window.uspRouterInitError||'(none)'));
  write('title='+document.title);
 }
 function install(){
  if(panel)return;
  panel=document.createElement('aside');
  panel.id='uspRuntimeDiagnostics';
  panel.style.cssText='position:fixed;z-index:2147483647;right:12px;bottom:12px;width:min(360px,calc(100vw - 24px));max-height:40vh;overflow:auto;background:#111827;color:#f9fafb;border:2px solid #f59e0b;border-radius:10px;padding:12px;font:12px/1.45 ui-monospace,monospace;box-shadow:0 8px 30px #0008;white-space:pre-wrap';
  const heading=document.createElement('div');heading.textContent='USP TEST — RUNTIME DEBUG';heading.style.cssText='font-weight:700;margin-bottom:6px;color:#fbbf24';
  const close=document.createElement('button');close.type='button';close.textContent='Collapse';close.style.cssText='float:right;margin-left:8px';
  close.onclick=()=>setCollapsed(true);
  const toggle=document.createElement('button');toggle.type='button';toggle.textContent='USP TEST DEBUG';toggle.setAttribute('aria-expanded','false');
  toggle.style.cssText='position:fixed;z-index:2147483647;right:12px;bottom:12px;max-width:calc(100vw - 24px);padding:7px 10px;border:1px solid #f59e0b;border-radius:9px;background:#111827;color:#fbbf24;font:11px/1.3 system-ui,sans-serif;box-shadow:0 3px 12px #0005;cursor:pointer';
  toggle.onclick=()=>setCollapsed(false);
  function setCollapsed(collapsed){
   try{sessionStorage.setItem(preferenceKey,collapsed?'1':'0');}catch(_e){}
   panel.hidden=collapsed;toggle.hidden=!collapsed;toggle.setAttribute('aria-expanded',String(!collapsed));
  }
  body=document.createElement('pre');body.style.cssText='white-space:pre-wrap;margin:0;max-height:38vh;overflow:auto';
  panel.append(close,heading,body);document.body.append(panel,toggle);
  let collapsed=true;try{collapsed=sessionStorage.getItem(preferenceKey)!=='0';}catch(_e){}
  setCollapsed(collapsed);
  write('Diagnostic panel started.');
  state();
 }
 function snapshotSoon(){setTimeout(state,80);}
 window.addEventListener('error',e=>{write('WINDOW ERROR: '+(e.message||'unknown')+' at '+(e.filename||'')+':'+(e.lineno||''));snapshotSoon();});
 window.addEventListener('unhandledrejection',e=>{write('UNHANDLED REJECTION: '+(e.reason?.stack||e.reason?.message||String(e.reason)));snapshotSoon();});
 document.addEventListener('click',e=>{
  const target=e.target instanceof Element?e.target:null;if(!target)return;
  const sec=target.closest('#profileSecurityOpen');
  const profile=target.closest('#uspProfileButton,[data-page="profile"]');
  if(sec||profile){
   write('CLICK '+(sec?'Security link':'Profile control')+'; target='+((target.id||target.tagName)));
   snapshotSoon();
  }
 },true);
 if(typeof window.uspNavigate==='function'){
  const original=window.uspNavigate;
  window.uspNavigate=function(page){
   write('uspNavigate('+page+') called');
   try{const result=original.apply(this,arguments);write('uspNavigate('+page+') returned '+result);snapshotSoon();return result;}
   catch(error){write('uspNavigate('+page+') THREW: '+(error?.stack||error));snapshotSoon();throw error;}
  };
  write('Wrapped central uspNavigate.');
 }else write('WARNING: central uspNavigate is NOT defined when diagnostics loaded.');
 install();
 snapshotSoon();
})();
