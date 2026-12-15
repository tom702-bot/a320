// Offline convenience lock only. GitHub Pages serves the underlying files publicly.
(() => {
  'use strict';
  const salt = 'e2cd61720ab3ef2860358bb185c4d256';
  const verifier = '701f003ba6d4bee13c89be825fd85f12053a68c504a8bc0f9e756d45616962fc';
  const sessionKey = 'qantas-a321p2f:unlocked:' + salt;
  const logoutKey = 'qantas-a321p2f:lock';
  const timeout = 30 * 60 * 1000;
  const template = document.getElementById('study-content');
  const host = document.createElement('div');
  const shadow = host.attachShadow({mode:'closed'});
  shadow.innerHTML = `<style>
    dialog{position:fixed;inset:0;margin:auto;background:#fff;color:#152436;border:none;
      border-radius:18px;width:min(390px,calc(100% - 32px));max-height:92dvh;box-sizing:border-box;
      padding:clamp(22px,6vw,34px);font:16px/1.45 system-ui,sans-serif;box-shadow:0 16px 70px #03162b38}
    dialog::backdrop{background:#10243c}
    b{color:#bc121b;font-size:14px;letter-spacing:.12em}
    h1{font-size:27px;line-height:1.2;margin:10px 0 24px;letter-spacing:-.035em}
    label{font-weight:600;font-size:15px}
    input,button{box-sizing:border-box;width:100%;font:inherit;border-radius:9px;padding:12px}
    input{background:#f7f9fc;color:#10243c;border:1px solid #8595a5;margin:6px 0 0}
    button{font-weight:650;background:#c9121b;color:white;border:0;cursor:pointer}
    input:focus-visible,button:focus-visible{outline:3px solid #14739f;outline-offset:2px}
    p{margin:8px 0 14px;color:#b20b1a;font-size:14px}
    small{display:block;margin-top:16px;color:#536476}
  </style>
  <dialog aria-labelledby="heading">
    <form><b>QANTAS · A321P2F</b><h1 id="heading">Unlock study trainer</h1>
    <label for="pass">Password</label>
    <input id="pass" type="password" autocomplete="current-password" required autofocus>
    <p role="alert"></p>
    <button>Unlock</button><small>Locks after 30 minutes of inactivity.</small></form>
  </dialog>`;
  document.body.append(host);
  const dialog=shadow.querySelector('dialog'), field=shadow.querySelector('input');
  const error=shadow.querySelector('p'), submit=shadow.querySelector('button');
  let expires=0, timer, version=0, opened=false;
  try { expires=Number(sessionStorage.getItem(sessionKey)) || 0; } catch {}
  function save(value) {
    expires=value;
    try {
      if(value) sessionStorage.setItem(sessionKey,String(value));
      else sessionStorage.removeItem(sessionKey);
    } catch {}
  }
  function lock() {
    version++;
    clearTimeout(timer);
    save(0);
    field.value='';
    error.textContent='';
    if(!dialog.open) dialog.showModal();
  }
  function check() {
    if(dialog.open) return;
    if(Date.now()>=expires) return lock();
    clearTimeout(timer);
    timer=setTimeout(check,expires-Date.now()+10);
  }
  function renew() {
    save(Date.now()+timeout);
    check();
  }
  function touch() {
    if(dialog.open) return;
    if(Date.now()>=expires) return lock();
    if(expires-Date.now()<timeout-5000) renew();
  }
  async function open() {
    dialog.close();
    renew();
    if(opened) return;
    opened=true;
    const scripts=[...template.content.querySelectorAll('script:not([type])')];
    const button=template.content.querySelector('[data-lock]');
    button.addEventListener('click',()=>{
      lock();
      try { localStorage.setItem(logoutKey,String(Date.now())); } catch {}
    });
    const slots=scripts.map(old=>{
      const slot=document.createComment('script');
      old.replaceWith(slot);
      return slot;
    });
    template.replaceWith(template.content);
    // Scripts inside a template are inert. Run in source order after unlocking.
    for(const [index,old] of scripts.entries()) {
      const script=document.createElement('script');
      if(old.hasAttribute('src')) {
        script.src=old.getAttribute('src');
        const loaded=new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;});
        slots[index].replaceWith(script);
        try { await loaded; } catch {
          const notice=document.createElement('p');
          notice.textContent='Could not load the trainer. Reconnect and reload this page.';
          document.body.prepend(notice);
          return;
        }
      } else {
        script.textContent=old.textContent;
        slots[index].replaceWith(script);
      }
    }
  }
  dialog.addEventListener('cancel',e=>e.preventDefault());
  shadow.querySelector('form').addEventListener('submit',async e=>{
    e.preventDefault();
    if(submit.disabled) return;
    const attempt=version;
    submit.disabled=true;
    error.textContent='';
    try {
      const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(field.value),'PBKDF2',false,['deriveBits']);
      const bytes=await crypto.subtle.deriveBits({name:'PBKDF2',iterations:600000,hash:'SHA-256',
        salt:Uint8Array.from(salt.match(/../g),v=>parseInt(v,16))},key,256);
      if(attempt!==version) return;
      const result=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
      field.value='';
      if(result===verifier) { open(); return; }
      error.textContent='Incorrect password. Try again.';
      field.focus();
    } catch { error.textContent='Open the secure HTTPS site in a current browser.'; }
    finally { submit.disabled=false; }
  });
  for(const event of ['pointerdown','keydown','scroll']) window.addEventListener(event,touch,{capture:true,passive:true});
  document.addEventListener('visibilitychange',check);
  window.addEventListener('pageshow',check);
  window.addEventListener('storage',e=>{if(e.key===logoutKey || e.key===null) lock();});
  if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
  if(expires>Date.now() && expires<=Date.now()+timeout) open(); else lock();
})();
