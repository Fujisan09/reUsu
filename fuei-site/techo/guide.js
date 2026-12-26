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

  function zoom(enlarge) {
    paperBox.classList.toggle('enlarged', enlarge);
    paperBox.scrollTop = paperBox.scrollLeft = 0;
    $('[data-zoom]').textContent = enlarge ? '全体表示' : '拡大';
    $('[data-zoom]').setAttribute('aria-pressed', String(enlarge));
    $('.image-button').setAttribute('aria-label', enlarge ? '書類の全体を表示する' : '書類を拡大する');
  }
  function paper(index) {
    selected = (index + papers.length) % papers.length;
    const link = papers[selected];
    const name = link.querySelector('b').textContent;
    title.textContent = name + '　' + (selected + 1) + ' / ' + papers.length;
    image.alt = name + 'の見本';
    image.src = link.href;
    zoom(false);
  }
  function hide() {
    movie.pause();
    if (opened && opened.open) opened.close();
    opened = null;
    document.documentElement.classList.remove('viewing');
  }
  function show(key, play) {
    const index = routes.indexOf(key);
    if (key !== 'send' && key !== 'video' && index < 0) return hide();
    const target = key === 'send' ? share : media;
    if (opened !== target) hide();
    if (target === media) {
      $('.video-pane').hidden = key !== 'video';
      $('.photo-pane').hidden = key === 'video';
      if (key === 'video') title.textContent = '現場手帳の使い方';
      else {
        movie.pause();
        paper(index);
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
    if (key === 'video' && play) {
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
    paper(selected + step);
    history.replaceState(history.state, '', '#' + routes[selected]);
  }
  document.querySelectorAll('a[data-panel],a[data-paper]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button !== 0) return;
      const key = a.dataset.panel || routes[Number(a.dataset.paper)];
      e.preventDefault();
      history.pushState({techoPanel:true}, '', '#' + key);
      show(key, true);
    });
  });
  [media, share].forEach(dialog => {
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.querySelector('[data-close]').addEventListener('click', close);
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
  });
  $('[data-prev]').addEventListener('click', () => change(-1));
  $('[data-next]').addEventListener('click', () => change(1));
  document.addEventListener('keydown', e => {
    if (opened !== media || $('.photo-pane').hidden || paperBox.classList.contains('enlarged')) return;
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
