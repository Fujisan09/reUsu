(() => {
  'use strict';
  const video = document.getElementById('movie');
  const player = document.querySelector('.player');
  const start = player.querySelector('.start');
  const back = document.getElementById('back');
  const slow = document.getElementById('slow');
  const problem = player.querySelector('.problem');
  const loading = player.querySelector('.loading');
  const chapters = Array.from(document.querySelectorAll('a[data-time]'));
  if (!video || !video.play || !video.canPlayType('video/mp4')) return;
  let pending = null;
  let active = null;
  let timer = 0;
  let started = false;
  const clearBusy = () => {
    window.clearTimeout(timer);
    loading.hidden = true;
  };
  const busy = () => {
    clearBusy();
    timer = window.setTimeout(() => { if (!video.paused) loading.hidden = false; }, 520);
  };
  const fallback = () => {
    clearBusy();
    video.controls = true;
    start.hidden = true;
    problem.hidden = false;
  };
  function position() {
    if (pending === null || video.readyState < 1) return;
    try {
      video.currentTime = pending;
      pending = null;
    } catch (_) { fallback(); }
  }
  function chapter() {
    if (!started) return;
    const current = chapters.reduce((a, b) => Number(b.dataset.time) <= video.currentTime ? b : a, chapters[0]);
    if (active === current) return;
    if (active) active.removeAttribute('aria-current');
    active = current;
    current.setAttribute('aria-current', 'step');
  }
  function speed() {
    slow.setAttribute('aria-pressed', String(Math.abs(video.playbackRate - .8) < .001));
  }
  function playAt(at, jump) {
    const bounds = player.getBoundingClientRect();
    if ((jump || !started) && (bounds.top < -2 || bounds.bottom > window.innerHeight + 2)) {
      player.scrollIntoView({block:'center', behavior:'auto'});
    }
    started = true;
    start.hidden = true;
    problem.hidden = true;
    video.controls = true;
    if (video.error) video.load();
    pending = at;
    position();
    busy();
    try {
      // Call play directly inside the tap event, including on mobile Safari.
      const request = video.play();
      if (request && request.catch) request.catch(err => {
        if (err.name !== 'AbortError' && video.paused) fallback();
      });
    } catch (_) { fallback(); }
  }
  for (const a of chapters) a.addEventListener('click', e => {
    if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.button > 0) return;
    e.preventDefault();
    playAt(Number(a.dataset.time),true);
    if (!e.detail) video.focus({preventScroll:true});
  });
  start.addEventListener('click', e => {
    playAt(0,false);
    if (!e.detail) video.focus({preventScroll:true});
  });
  back.addEventListener('click', () => {
    if (!started || video.ended) { playAt(Math.max(0, video.currentTime - 10),false); return; }
    pending = Math.max(0,video.currentTime - 10);
    position();
  });
  slow.addEventListener('click', () => {
    const rate = slow.getAttribute('aria-pressed') === 'true' ? 1 : .8;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    speed();
  });
  video.addEventListener('loadedmetadata',position);
  video.addEventListener('timeupdate',chapter);
  video.addEventListener('seeked',chapter);
  video.addEventListener('ratechange',speed);
  video.addEventListener('waiting',busy);
  video.addEventListener('playing',() => { clearBusy(); problem.hidden = true; chapter(); });
  video.addEventListener('pause',clearBusy);
  video.addEventListener('error',fallback);
  if (video.error) { fallback(); return; }
  if (video.paused && !video.currentTime) {
    video.controls = false;
    start.hidden = false;
  } else started = true;
  document.getElementById('tools').hidden = false;
})();
