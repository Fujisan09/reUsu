(() => {
  const validSection = s => typeof s === 'string' && /^(?:#[a-zA-Z][a-zA-Z0-9_-]{0,63})?$/.test(s);
  addEventListener('message', event => {
    const frame = document.getElementById('site');
    if (!frame || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin) return;
    if (event.data?.type === 'fuei:ready') {
      const hash = validSection(location.hash) ? location.hash : '';
      const route = location.pathname === '/reUsu/fuei/' ? '/reUsu/fuei/2/' : location.pathname;
      event.source.postMessage({type: 'fuei:viewer', route, hash}, event.origin);
    }
    if (event.data?.type === 'fuei:section') {
      const hash = event.data.hash;
      if (validSection(hash) && location.hash !== hash) history.replaceState(null, '', location.pathname + hash);
    }
  });
})();
