(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const media = $('#media');
  const share = $('#sharebox');
  const movie = $('video');
  const papers = Array.from(document.querySelectorAll('[data-paper]'));
  const title = $('#media-title');
  const image = $('.image-button img');
  const paperBox = $('.paper-scroll');
  const result = $('#result');
  const text = $('#text');
  const routes = ['quote', 'report', 'invoice'];
  const chapters = $('#chapters');
  const slides = [
    ["案件登録", "案件を追加", "まず「案件を追加」から。電話が来たら、案件名だけでも登録できます。"],
    ["案件登録", "取引先を登録", "宛先はここで一度だけ。取引先を入れると、書類にも引き継ぎます。"],
    ["見積書", "見積書を作る", "最初に見積書を作ります。「見積書」を押すと、宛先と件名が入ります。"],
    ["見積書", "金額を入れる", "数量と単価を入力。税別65,000円なら、税込71,500円です。"],
    ["LINEで送る", "LINEで渡す", "LINEで渡すときはここから。宛先・金額を確認して、渡し方を選びます。"],
    ["LINEで送る", "PDFを添付", "PDFを保存してトークに添付。共有先にLINEが出れば、そこから送れます。"],
    ["LINEで送る", "提出を記録", "渡してから「提出済み」に。押すだけでは、お客様には送信されません。"],
    ["作業と報告書", "作業を記録", "現場では「作業を記録」。何をしたか、忘れないうちに残します。"],
    ["作業と報告書", "作業を選ぶ", "やった作業を順番に押す。作業報告書の文章に、そのまま使えます。"],
    ["作業と報告書", "写真と品番", "撮った写真と品番も一緒に。刻印をメモしておけば、あとで探せます。"],
    ["作業と報告書", "完了と未請求", "終わったら「未請求」に。下の「保存して報告書へ」を押します。"],
    ["作業と報告書", "写真を選ぶ", "見せてよい写真だけを選ぶ。報告書には、選んだ写真と説明が載ります。"],
    ["作業と報告書", "報告書を確認", "写真付きの報告書が完成。社内メモや仕入れの金額は載りません。"],
    ["請求書", "請求書を作る", "次は「請求書を作る」。先ほどの見積が使えます。"],
    ["請求書", "見積を転記", "金額を打ち直す必要はありません。見積から写した明細と消費税を確認します。"],
    ["請求書", "文面をコピー", "送るときの文章も用意しました。文面をコピーし、請求書を添付します。"],
    ["請求書", "入金待ちへ", "渡してから「提出済み」に。押すだけでは、お客様には送信されません。"],
    ["入金・整備記録・保存", "入金を確認", "通帳で入金を確認したら。「入金を確認」で日付を記録します。"],
    ["入金・整備記録・保存", "部品を探す", "前に使った部品は「整備」から。品番や型式で、前の作業と写真を探せます。"],
    ["入金・整備記録・保存", "自動保存", "記録は端末に自動保存。設定の「バックアップ」から元に戻せます。"]
  ];
  let tutorial = false;
  let opened = null;
  let selected = 0;

  // Keep all primary links useful in older in-app browsers, too.
  if (!media.showModal || !share.showModal) {
    document.querySelectorAll('[data-panel="send"]').forEach(a => a.href = $('#share-line').href);
    if (location.hash === '#send') {
      document.querySelector('footer .send-foot').scrollIntoView();
    }
    return;
  }

  let section;
  slides.forEach(([group, label], i) => {
    if (!section || section.label !== group) {
      section = document.createElement('optgroup');
      section.label = group;
      chapters.appendChild(section);
    }
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = label;
    section.appendChild(option);
  });
  function zoom(enlarge) {
    paperBox.classList.toggle('enlarged', enlarge);
    paperBox.scrollTop = paperBox.scrollLeft = 0;
    $('[data-zoom]').textContent = enlarge ? '全体表示' : '拡大';
    $('[data-zoom]').setAttribute('aria-pressed', String(enlarge));
    $('.image-button').setAttribute('aria-label', enlarge ? '全体を表示する' : '画像を拡大する');
  }
  function paper(index) {
    $('[data-prev]').disabled = false;
    $('[data-next]').hidden = false;
    $('.nextapp').hidden = true;
    $('#step-caption').textContent = '';
    selected = (index + papers.length) % papers.length;
    const link = papers[selected];
    const name = link.querySelector('b').textContent;
    title.textContent = name + '　' + (selected + 1) + ' / ' + papers.length;
    image.alt = name + 'の見本';
    image.src = link.href;
    zoom(false);
  }
  function slide(index) {
    selected = Math.min(slides.length - 1, Math.max(0, index));
    chapters.value = String(selected);
    title.textContent = '手順 ' + (selected + 1) + ' / ' + slides.length;
    image.alt = slides[selected][1] + 'の画面';
    image.src = 'steps/' + String(selected + 1).padStart(2, '0') + '.webp';
    $('#step-caption').textContent = slides[selected][2];
    $('[data-prev]').disabled = selected === 0;
    const end = selected === slides.length - 1;
    $('[data-next]').hidden = end;
    $('.nextapp').hidden = !end;
    zoom(false);
  }
  function hide() {
    movie.pause();
    if (opened && opened.open) opened.close();
    opened = null;
    document.documentElement.classList.remove('viewing');
  }
  function show(key, play) {
    const videos = {
      video:['guide.mp4?v=3','見積・報告・請求の流れ'],
      'crew-movie':['team.mp4?v=3','作業の依頼と完了の返事'],
      'cost-movie':['cost.mp4?v=3','領収書・給与・税理士用の資料']
    };
    const film=Object.prototype.hasOwnProperty.call(videos,key) && videos[key];
    const index = routes.indexOf(key);
    const number = /^step-[1-9][0-9]?$/.test(key) ? Number(key.slice(5)) : 0;
    tutorial = number > 0 && number <= slides.length;
    if (key !== 'send' && !film && index < 0 && !tutorial) return hide();
    const target = key === 'send' ? share : media;
    if (opened !== target) hide();
    if (target === media) {
      chapters.hidden = !tutorial;
      media.classList.toggle('tutorial', tutorial);
      $('.video-pane').hidden = !film;
      $('.photo-pane').hidden = !!film;
      if (film) {
        const [src,name]=film;
        title.textContent=name;
        movie.setAttribute('aria-label',name+'。字幕とタップ位置で説明する無音の動画');
        if(movie.getAttribute('src')!==src){
          movie.pause();
          movie.src=src;
          movie.load();
        }
        $('.video-tools .direct').href=src;
        $('.video-tools .walk').hidden=key!=='video';
      }
      else {
        movie.pause();
        if (tutorial) slide(number - 1);
        else paper(index);
      }
    } else {
      result.textContent = '';
      text.scrollTop = 0;
    }
    if (!target.open) {
      opened = target;
      target.showModal();
      target.scrollTop = 0;
      document.documentElement.classList.add('viewing');
    }
    if (film && play) {
      if (movie.ended) movie.currentTime = 0;
      const playing = movie.play();
      if (playing) playing.catch(() => {}); // Native controls remain available.
    }
  }
  function close() {
    hide();
    if (history.state && history.state.techoPanel) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
  }
  function change(step) {
    if (opened !== media || $('.photo-pane').hidden) return;
    if (tutorial) slide(selected + step);
    else paper(selected + step);
    const key = tutorial ? 'step-' + (selected + 1) : routes[selected];
    history.replaceState(history.state, '', '#' + key);
  }
  document.querySelectorAll('a[data-panel],a[data-paper]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button !== 0) return;
      const key = a.dataset.panel || routes[Number(a.dataset.paper)];
      e.preventDefault();
      if (opened === media) {
        history.replaceState(history.state, '', '#' + key);
        show(key, true);
        chapters.focus();
      } else {
        history.pushState({techoPanel:true}, '', '#' + key);
        show(key, true);
      }
    });
  });
  [media, share].forEach(dialog => {
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.querySelector('[data-close]').addEventListener('click', close);
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
  });
  chapters.addEventListener('change', () => change(Number(chapters.value) - selected));
  $('[data-prev]').addEventListener('click', () => change(-1));
  $('[data-next]').addEventListener('click', () => change(1));
  document.addEventListener('keydown', e => {
    if (opened !== media || e.target === chapters || $('.photo-pane').hidden || paperBox.classList.contains('enlarged')) return;
    if (e.key === 'ArrowLeft') change(-1);
    if (e.key === 'ArrowRight') change(1);
  });
  function toggleZoom() { zoom(!paperBox.classList.contains('enlarged')); }
  $('[data-zoom]').addEventListener('click', toggleZoom);
  $('.image-button').addEventListener('click', toggleZoom);

  $('#copy').addEventListener('click', async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(text.value);
      copied = true;
    } catch (_) {
      text.focus();
      text.select();
      text.setSelectionRange(0, text.value.length);
      try { copied = document.execCommand('copy'); } catch (_) {}
    }
    result.textContent = copied ? 'コピーしました。LINEのトークに貼り付けてください。' : '上の文面を長押しして、すべて選択してコピーしてください。';
  });
  window.addEventListener('popstate', () => show(location.hash.slice(1), false));
  window.addEventListener('pagehide', () => movie.pause());
  show(location.hash.slice(1), false);
})();
