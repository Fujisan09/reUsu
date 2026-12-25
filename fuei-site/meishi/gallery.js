(() => {
  'use strict';
  const one = (q, root = document) => root.querySelector(q);
  const all = (q, root = document) => Array.from(root.querySelectorAll(q));
  const gallery = one('#gallery');
  const items = new Map(all('.design', gallery).map(el => {
    const id = el.dataset.code;
    return [id, {id, el, title:one('.title',el).textContent, note:el.dataset.note,
      type:el.classList.contains('h') ? 'h' : 'v', pick:one('.choose',el)}];
  }));
  const storeKey = 'fuei.meishi.20.v1';
  const pageURL = one('meta[property="og:url"]').content;
  const viewer = one('#viewer'), summary = one('#summary'), swap = one('#swap'), zoom = one('#zoom');
  const ids = Array.from(items.keys());
  const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const label = id => id + ' ' + items.get(id).title;
  const title = id => '<span class="no">' + id + '</span>' + items.get(id).title;
  const sanitize = list => Array.isArray(list) ? [...new Set(list.filter(id => items.has(id)))].slice(0,3) : [];
  const notice = msg => { one('#announcement').textContent = msg; };
  let picked = [], visible = ids, current = null, incoming = null;
  let face = gallery.dataset.face, newChoice = null, enlarged = false, zoomSide = '', zoomId = '';
  let canSave = true;
  try {
    picked = sanitize(JSON.parse(localStorage.getItem(storeKey)));
  } catch (_) { canSave = false; }
  const count = () => picked.length;

  // Retry the alternate resolution if a mobile connection dropped an image.
  function retryImage(img) {
    const src=img.getAttribute('src')||'';
    const matched=/^(large|small)\/(\d{2}-(?:front|back)\.jpg)$/.exec(src);
    if (!matched || img.dataset.retried===matched[2]) return;
    img.dataset.retried=matched[2];
    img.src=(matched[1]==='large'?'small/':'large/')+matched[2];
  }
  document.addEventListener('error',event => {
    if (event.target.tagName==='IMG') retryImage(event.target);
  },true);
  all('.face img',gallery).filter(i=>i.complete && !i.naturalWidth).forEach(retryImage);

  // On older in-app browsers the open attribute supplies a usable alternative.
  let stack = [];
  function openPanel(panel) {
    if (panel.hasAttribute('open')) return;
    panel._trigger = document.activeElement;
    stack.push(panel);
    document.body.classList.add('lock');
    if (typeof panel.showModal === 'function') panel.showModal();
    else {
      panel.classList.add('fallback');
      panel.style.zIndex = String(10 + stack.length);
      panel.setAttribute('open','');
      panel.setAttribute('aria-modal','true');
      one('[data-close]',panel).focus({preventScroll:true});
    }
    const scroller = one('.scroll',panel);
    if (scroller) scroller.scrollTop = 0;
  }
  function closePanel(panel) {
    if (!panel.hasAttribute('open')) return;
    if (typeof panel.close === 'function') panel.close();
    else panel.removeAttribute('open');
    stack = stack.filter(p => p !== panel);
    if (!stack.length) document.body.classList.remove('lock');
    if (panel === summary && incoming) {
      incoming = null;
      try {
        const url = new URL(location.href);
        url.searchParams.delete('pick');
        history.replaceState(null,'',url.href);
      } catch (_) {}
    }
    const target = panel._trigger;
    if (target && target.isConnected && target !== document.body && !target.disabled) {
      target.focus({preventScroll:true});
    }
  }
  all('dialog').forEach(panel => {
    all('[data-close]',panel).forEach(btn => btn.addEventListener('click',() => closePanel(panel)));
    panel.addEventListener('cancel', e => { e.preventDefault(); closePanel(panel); });
    panel.addEventListener('click',event => {
      if (event.target !== panel) return;
      const b = panel.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) closePanel(panel);
    });
  });
  function setChoiceButton(btn,id,detail) {
    const on = picked.includes(id);
    const text = on ? (detail ? '選択を外す' : '選択中') : (detail ? 'この案を選ぶ' : '選ぶ');
    btn.setAttribute('aria-pressed',String(on));
    btn.setAttribute('aria-label',label(id) + (on ? 'の選択を外す' : 'を選ぶ'));
    btn.innerHTML = icon(on ? 'check':'plus') + '<span>' + text + '</span>';
  }
  function paint() {
    items.forEach(({id,el,pick}) => {
      el.classList.toggle('selected',picked.includes(id));
      setChoiceButton(pick,id,false);
    });
    one('#count').textContent = String(count());
    const slots = one('#slots');
    slots.innerHTML = picked.map(id => '<button data-remove="' + id + '" aria-label="' + label(id) + 'の選択を外す">' +
      id + icon('close') + '</button>').join('') + '<span aria-hidden="true">–</span>'.repeat(3-count());
    const review = one('#review');
    review.disabled = count() === 0;
    review.classList.toggle('ready',count() === 3);
    one('span',review).textContent = count() === 3 ? '3案を確認・送信' : '選んだ案を確認';
    if (current) {
      setChoiceButton(one('#view-pick'),current,true);
      one('#view-review').hidden = count() !== 3;
    }
  }
  function changed(message) {
    try {
      localStorage.setItem(storeKey,JSON.stringify(picked));
      canSave = true;
    } catch (_) { canSave = false; }
    paint();
    notice(message + '　' + count() + '案を選択中。');
    if (!canSave) one('.foot p').textContent = 'このブラウザでは選択を保存できません。ページを閉じる前に、選んだ番号を送ってください。';
  }
  function remove(id) {
    picked = picked.filter(s => s !== id);
    changed(label(id) + 'を外しました。');
  }
  function select(id) {
    if (picked.includes(id)) return remove(id);
    if (count() === 3) {
      newChoice = id;
      one('#swap-guide').textContent = '「' + label(id) + '」を選ぶため、外す案を1つタップしてください。';
      one('#swap-options').innerHTML = picked.map(k =>
        '<button data-old="' + k + '"><img class="' + items.get(k).type + '" src="small/' + k +
        '-front.jpg" alt=""><span class="no">' + k + '</span>' + items.get(k).title + icon('next') + '</button>').join('');
      openPanel(swap);
      return;
    }
    picked.push(id);
    changed(label(id) + 'を選びました。');
  }
  one('#swap-options').addEventListener('click',e => {
    const btn = e.target.closest('[data-old]');
    if (!btn) return;
    const k = btn.dataset.old;
    picked = picked.map(v => v === k ? newChoice : v);
    closePanel(swap);
    changed(k + 'を' + newChoice + 'に入れ替えました。');
  });
  one('#slots').addEventListener('click',e => {
    const btn=e.target.closest('[data-remove]');
    if (btn) remove(btn.dataset.remove);
  });

  function setFace(which) {
    face = which;
    gallery.dataset.face = face;
    all('[data-face]',one('.sides')).forEach(b => b.setAttribute('aria-pressed',String(b.dataset.face===face)));
  }
  function filter(type) {
    visible = ids.filter(id => type==='all' || items.get(id).type===type);
    all('[data-type]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.type===type)));
    items.forEach(({id,el}) => { el.hidden = !visible.includes(id); });
    notice(visible.length + '案を表示しています。');
  }
  function resetScroll() {
    const introEnd = one('.intro').getBoundingClientRect().bottom;
    if (introEnd < 0) window.scrollTo(0,Math.max(0,window.scrollY + introEnd));
  }
  all('[data-type]').forEach(b => b.addEventListener('click',() => {
    resetScroll(); filter(b.dataset.type);
  }));
  all('[data-face]',one('.sides')).forEach(b => b.addEventListener('click',() => {
    const anchor = visible.map(id=>items.get(id).el).find(el=>el.getBoundingClientRect().bottom>one('.toolbar').offsetHeight+30);
    const was = anchor && anchor.getBoundingClientRect().top;
    setFace(b.dataset.face);
    if (anchor && was < one('.toolbar').offsetHeight+150) {
      const top=anchor.getBoundingClientRect().top;
      window.scrollBy(0,top-Math.max(was,one('.toolbar').offsetHeight+8));
    }
  }));

  function picture(id,side,small=false) {
    const card = items.get(id);
    const w = card.type==='v' ? 1100 : 1820;
    const h = card.type==='v' ? 1820 : 1100;
    const name = side==='front' ? '表面' : '裏面';
    return '<button data-big="' + id + '" data-which="' + side + '" aria-label="' + label(id) + ' ' + name +
      'を拡大"><span>' + name + '</span><img alt="' + label(id) + ' ' + name + '" width="' + w + '" height="' + h +
      '" src="' + (small?'small':'large') + '/' + id + '-' + side + '.jpg"></button>';
  }
  function display(id,first) {
    current = id;
    const data = items.get(id);
    one('#view-title').innerHTML = title(id);
    const pair = one('#pair');
    pair.className = 'pair ' + data.type;
    pair.innerHTML = picture(id,first) + picture(id,first==='front'?'back':'front');
    one('#explain').textContent = data.note;
    setChoiceButton(one('#view-pick'),id,true);
    one('#view-review').hidden = count()!==3;
    openPanel(viewer);
    one('.viewer-scroll').scrollTop = 0;
  }
  function adjacent(step) {
    const first = one('#pair [data-which]').dataset.which;
    const index = (visible.indexOf(current)+step+visible.length)%visible.length;
    display(visible[index],first);
  }
  gallery.addEventListener('click',event => {
    const tile = event.target.closest('.design');
    if (!tile) return;
    const id = tile.dataset.code;
    if (event.target.closest('.choose')) { select(id); return; }
    const target=event.target.closest('.face');
    if (!target && !event.target.closest('h2')) return;
    if (event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
    display(id, target ? target.dataset.side : face==='back'?'back':'front');
  });
  one('#view-pick').addEventListener('click',() => select(current));
  one('#prev').addEventListener('click',() => adjacent(-1));
  one('#next').addEventListener('click',() => adjacent(1));
  document.addEventListener('keydown',event=>{
    const top=stack[stack.length-1];
    if (!top) return;
    if (event.key==='Escape' && top.classList.contains('fallback')) closePanel(top);
    if (top!==viewer) return;
    if(event.key==='ArrowRight') adjacent(1);
    if(event.key==='ArrowLeft') adjacent(-1);
  });
  let touch=null;
  const swipe=one('.viewer-scroll');
  swipe.addEventListener('touchstart',e=>{
    touch=e.touches.length===1 ? [e.touches[0].clientX,e.touches[0].clientY] : null;
  },{passive:true});
  swipe.addEventListener('touchend',e=>{
    if(!touch || !e.changedTouches.length || e.touches.length) return;
    const dx=e.changedTouches[0].clientX-touch[0], dy=e.changedTouches[0].clientY-touch[1];
    touch=null;
    if(Math.abs(dx)>64 && Math.abs(dx)>Math.abs(dy)*2 && (!window.visualViewport || visualViewport.scale===1)) adjacent(dx>0?-1:1);
  },{passive:true});

  // The optional comparison URL contains only the three public design numbers.
  // A visitor following it can inspect that trio without changing their own.
  function renderSummary() {
    const chosen=incoming || picked;
    const ready=chosen.length===3;
    const sending=ready && !incoming;
    one('#summary-title').textContent = incoming ? '届いた3案' : '選んだ名刺　' + count() + ' / 3';
    one('#summary-intro').textContent = incoming ? '画像をタップすると表裏を拡大できます。' :
      ready ? 'この3案でよければ「LINEで送る」をタップ。' :
      'あと' + (3-count()) + '案を選ぶと、LINEで番号を送れます。';
    one('#choices').innerHTML = chosen.map(id =>
      '<section class="choice"><div class="choice-head"><h3>'+title(id)+'</h3>' +
      (incoming ? '' : '<button data-drop="' + id + '" aria-label="' + label(id) + 'を外す">' + icon('close') + '外す</button>') +
      '</div><div class="choice-images ' + items.get(id).type + '">' +
      picture(id,'front',true) + picture(id,'back',true) + '</div></section>').join('');
    one('#back-to-list').hidden = sending;
    one('#back-to-list').textContent = incoming ? '20案を見る' : '一覧に戻って選ぶ';
    ['#copy','#reply','#send','#send-note'].forEach(q => { one(q).hidden = !sending; });
    one('#copy-info').textContent = '';
    one('#copy span').textContent='文面をコピー';
    if (sending) {
      const url=pageURL+'?pick='+chosen.join('-');
      const message=['藤栄工業の名刺は、この3案が気に入りました。',...chosen.map(label),'','選んだ3案の表裏',url].join('\n');
      one('#message').value=message;
      one('#send').href='https://line.me/R/share?text='+encodeURIComponent(message);
    } else {
      one('#send').removeAttribute('href');
      one('#message').value='';
    }
  }
  function review() {
    if (!incoming && !count()) return;
    if (viewer.hasAttribute('open')) closePanel(viewer);
    renderSummary();
    openPanel(summary);
  }
  one('#review').addEventListener('click',review);
  one('#view-review').addEventListener('click',review);
  one('#back-to-list').addEventListener('click',()=>closePanel(summary));
  one('#choices').addEventListener('click',event=>{
    const b=event.target.closest('button[data-drop]');
    if (!b || incoming) return;
    remove(b.dataset.drop);
    if (!count()) {closePanel(summary);return;}
    renderSummary();
    one('.summary-scroll').scrollTop=0;
  });
  one('#copy').addEventListener('click',async()=>{
    const t=one('#message');
    try {
      await navigator.clipboard.writeText(t.value);
      one('#copy span').textContent='コピーしました';
      one('#copy-info').textContent='LINEのトークに貼り付けてください。';
      notice('3案の番号と確認リンクをコピーしました。');
    } catch (_) {
      one('#copy-info').textContent='上の文面を長押ししてコピーし、LINEのトークに貼り付けてください。';
      t.focus(); t.select(); t.setSelectionRange(0,t.value.length);
      t.scrollIntoView({block:'center'});
    }
  });

  function magnification(value) {
    enlarged=value;
    const container=one('.zoom-scroll');
    const pic=one('#zoom-img');
    const pad=one('.zoom-pad');
    const fit = pic.getBoundingClientRect().width || window.innerWidth;
    pad.classList.toggle('enlarged',enlarged);
    if (enlarged) {
      pic.style.width=Math.ceil(Math.min(fit*2.5,Math.max(pic.naturalWidth||1820,fit*1.5)))+'px';
    } else {
      pic.style.width='';
    }
    one('#magnify').textContent=enlarged?'全体を表示':'さらに拡大';
    one('#magnify').setAttribute('aria-pressed',String(enlarged));
    container.scrollLeft=(container.scrollWidth-container.clientWidth)/2;
    container.scrollTop=(container.scrollHeight-container.clientHeight)/2;
  }
  function viewBig(id,side) {
    zoomId=id;zoomSide=side;
    const caption=side==='front'?'表面':'裏面';
    one('#zoom-title').innerHTML='<span class="no">'+id+'</span>'+items.get(id).title+' ・ '+caption;
    const pic=one('#zoom-img');
    pic.alt=label(id)+' '+caption;
    pic.width=items.get(id).type==='h'?1820:1100;
    pic.height=items.get(id).type==='h'?1100:1820;
    pic.src='large/'+id+'-'+side+'.jpg';
    one('#turn').textContent=side==='front'?'裏を見る':'表を見る';
    openPanel(zoom);
    magnification(false);
  }
  [one('#choices'),one('#pair')].forEach(el => el.addEventListener('click',event=>{
    const b=event.target.closest('button[data-big]');
    if (b) viewBig(b.dataset.big,b.dataset.which);
  }));
  one('#turn').addEventListener('click',()=>viewBig(zoomId,zoomSide==='front'?'back':'front'));
  one('#magnify').addEventListener('click',()=>magnification(!enlarged));
  one('#zoom-img').addEventListener('click',()=>magnification(!enlarged));

  all('.face',gallery).forEach(a => a.setAttribute('aria-haspopup','dialog'));
  setFace(face);
  paint();
  document.documentElement.classList.remove('static');
  const pick=new URL(location.href).searchParams.get('pick');
  if (pick && /^\d{2}-\d{2}-\d{2}$/.test(pick)) {
    const fromLink=sanitize(pick.split('-'));
    if (fromLink.length===3) { incoming=fromLink; review(); }
  }
})();
