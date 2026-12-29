(() => {
  'use strict';
  const q = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const fileName = 'fujiei-11.pdf';
  const baseURL = q('meta[property="og:url"]').content;
  const proof = q('#proof');
  const gate = q('#unlock');
  const message = q('#load-state');
  const dialog = q('#zoom');
  const sides = { front:'表面', back:'裏面' };
  let urls = null, file = null, sharedURL = '', current = 'front', busy = false;
  function bytes(value) {
    return Uint8Array.from(atob(value),ch => ch.charCodeAt(0));
  }
  function showGate(info,recoverable,canRetry) {
    gate.hidden = false;
    message.textContent = info;
    q('#reopen').hidden = !recoverable;
    q('#retry').hidden = !canRetry;
  }
  function getFragment(text) {
    const result = text.match(/#([a-zA-Z0-9]{43})(?![a-zA-Z0-9])/);
    return result ? result[1] : '';
  }
  // The private fragment stays in the reader's browser. This page uses no third-party scripts or storage.
  async function openProof(token) {
    if (busy || urls) return;
    if (!token) {
      showGate('名刺を見るには、専用リンクが必要です。',true,false);
      return;
    }
    if (!window.crypto || !window.crypto.subtle) {
      showGate('LINEから届いたリンクを、最新版のSafariまたはChromeで開いてください。',false,false);
      return;
    }
    busy = true;
    showGate('名刺を読み込んでいます…',false,false);
    let raw;
    try {
      const response = await fetch('card.bin?v=3',{credentials:'omit',referrerPolicy:'no-referrer'});
      if (!response.ok) throw Error();
      raw = await response.arrayBuffer();
    } catch (_) {
      busy = false;
      showGate('名刺を読み込めませんでした。通信状況をご確認ください。',false,true);
      return;
    }
    try {
      const key = await crypto.subtle.importKey('raw',bytes(token + '='),'AES-GCM',false,['decrypt']);
      const content = await crypto.subtle.decrypt({
        name:'AES-GCM',iv:raw.slice(0,12),additionalData:new TextEncoder().encode('fuei-11-print-v1')
      },key,raw.slice(12));
      const data = JSON.parse(new TextDecoder().decode(content));
      const result = {};
      for (const side of Object.keys(sides)) {
        result[side] = URL.createObjectURL(new Blob([bytes(data[side])],{type:'image/jpeg'}));
      }
      file = new File([bytes(data.file)],fileName,{type:'application/pdf'});
      result.pdf = URL.createObjectURL(file);
      urls = result;
    } catch (_) {
      busy = false;
      showGate('リンクを確認できませんでした。届いたリンクをもう一度開いてください。',true,false);
      return;
    }
    sharedURL = baseURL + '?openExternalBrowser=1&v=3#' + token;
    if (location.hash !== '#' + token) {
      try { history.replaceState(null,'',location.pathname + location.search + '#' + token); } catch (_) {}
    }
    q('#paste').value = '';
    all('[data-side]').forEach(button => {
      button.querySelector('img').src = urls[button.dataset.side];
    });
    q('#download').href = urls.pdf;
    q('#openfile').href = baseURL + 'pdf/?openExternalBrowser=1&v=3#' + token;
    try {
      if (navigator.share && navigator.canShare && navigator.canShare({files:[file]})) q('#sharefile').hidden = false;
    } catch (_) {}
    gate.hidden = true;
    proof.hidden = q('#line').hidden = false;
    busy = false;
  }
  q('#guide').addEventListener('click',() => {
    q('#heading').focus({preventScroll:true});
    q('#order').scrollIntoView({block:'start'});
  });
  q('#retry').addEventListener('click',()=>openProof(getFragment(location.hash) || getFragment(q('#paste').value)));
  q('#open').addEventListener('click',() => {
    const key = getFragment(q('#paste').value);
    if (key) {
      q('#paste-status').textContent = '';
      openProof(key);
    } else q('#paste-status').textContent = '「#」とその後の文字を含むリンクを貼り付けてください。';
  });
  q('#paste').addEventListener('keydown',e => { if (e.key === 'Enter') q('#open').click(); });
  window.addEventListener('hashchange',() => location.reload());
  q('#sharefile').addEventListener('click',async () => {
    if (!file || !navigator.share) return;
    try { await navigator.share({files:[file],title:fileName}); }
    catch (err) {
      if (err.name==='AbortError') return;
      q('#save-status').textContent='「PDFを開く」から保存してください。';
      q('#save-tips').open=true;
    }
  });
  q('#download').addEventListener('click',() => {
    q('#save-status').textContent='保存先で「fujiei-11.pdf」を確認してください。見つからない場合は「PDFを開く」から保存できます。';
  });
  async function copy(value,button) {
    q('#manual').hidden=true;
    q('#manual-area').value='';
    const span=button.querySelector('span');
    const old=span.textContent;
    try {
      await navigator.clipboard.writeText(value);
      span.textContent='コピーしました';
      q('#status').textContent=span.textContent;
      button.disabled=true;
      setTimeout(()=>{span.textContent=old;button.disabled=false;},2400);
    } catch (_) {
      const field=q('#manual-area');
      field.value=value;
      q('#manual').hidden=false;
      field.focus();
      field.select();
      field.setSelectionRange(0,value.length);
      field.scrollIntoView({block:'center'});
    }
  }
  q('#copy-note').addEventListener('click',()=>copy(q('#note').textContent,q('#copy-note')));
  q('#copy-link').addEventListener('click',()=>{
    if (!sharedURL) return;
    copy([
      '達也、11番の名刺の英字を「FUJIEI KOGYO」に直して、裏面のQRコード下の文字も外したよ。',
      '前のPDFと間違えないように、表裏と連絡先を確認してから、このページで新しいPDFを保存してね。',
      sharedURL,'',
      'アクセアでの注文手順',
      '① ページの「アクセアの名刺印刷を開く」からログイン（初回は無料会員登録）。',
      '② 両面カラー・100枚を選んで、用紙はマットポスト220kgがおすすめ。',
      '③ 「参照」から fujiei-11.pdf を1つ入稿。1ページ目が表、2ページ目が裏だよ。',
      '④ 受取方法と支払い、合計金額を確認して注文してね。'
    ].join('\n'),q('#copy-link'));
  });
  function scale(large,focus=false) {
    q('.pad').classList.toggle('focus',focus);
    q('.pad').classList.toggle('larger',large);
    q('#magnify').textContent=large?'全体を表示':'さらに拡大';
    q('#magnify').setAttribute('aria-pressed',String(large));
    const el=q('#scroll');
    el.scrollLeft=(large || focus) && current==='front' ? 0 : (el.scrollWidth-el.clientWidth)/2;
    el.scrollTop=(el.scrollHeight-el.clientHeight)/2;
  }
  function magnify() { scale(!q('.pad').classList.contains('larger')); }
  function view(side) {
    if (!urls) return;
    current=side;
    q('#big').src=urls[side];
    q('#big').alt=q('#zoomh').textContent=sides[side];
    q('#turn').textContent=(side==='front'?'裏面':'表面')+'を見る';
    if (dialog.hidden) {
      document.body.classList.add('lock');
      dialog.hidden=false;
      if (typeof dialog.showModal==='function') dialog.showModal();
      else { dialog.setAttribute('open',''); q('#close').focus({preventScroll:true}); }
    }
    scale(false,window.innerWidth < 610 && window.innerHeight > window.innerWidth);
  }
  function close() {
    if (typeof dialog.close==='function') dialog.close();
    else dialog.removeAttribute('open');
    dialog.hidden=true;
    document.body.classList.remove('lock');
  }
  all('[data-side]').forEach(b=>b.addEventListener('click',()=>view(b.dataset.side)));
  q('#close').addEventListener('click',close);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  q('#turn').addEventListener('click',()=>view(current==='front'?'back':'front'));
  q('#magnify').addEventListener('click',magnify);
  q('#big').addEventListener('click',magnify);
  document.addEventListener('keydown',e=>{
    if (dialog.hidden) return;
    if (e.key==='Escape' && !dialog.showModal) close();
    if (q('.pad').classList.contains('larger')) return;
    if (e.key==='ArrowRight') view('back');
    if (e.key==='ArrowLeft') view('front');
  });
  openProof(getFragment(location.hash));
})();
