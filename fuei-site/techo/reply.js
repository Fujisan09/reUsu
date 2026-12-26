;(() => {
  'use strict'
  const $ = (s) => document.querySelector(s)
  let id = ''
  let ref = ''
  const labels = {
    accepted: '依頼内容を確認しました',
    done: '作業が完了しました',
    hold: '確認・相談があります',
  }
  const date = () => {
    const d = new Date()
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  }
  // A mobile PDF viewer can reuse one tab for multiple work orders.
  function openOrder() {
    const token = location.hash.slice(1).toLowerCase()
    const valid = /^([a-f0-9]{32}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.test(token)
    const trial = token === 'trial'
    id = valid || trial ? token : ''
    ref = valid ? 'FE-' + id.replace(/-/g, '').slice(0, 8).toUpperCase() : ''
    if (trial) ref = 'FE-TRIAL'
    $('#form').hidden = !valid && !trial
    $('#unavailable').hidden = valid || trial
    $('#trial-label').hidden = !trial
    $('#production-foot').hidden = trial
    $('#practice').hidden = !trial
    $('#practice-answer').hidden = true
    $('#confirm-demo').hidden = true
    $('#practice-result').hidden = true
    $('#sample-text').textContent = ''
    $('#ref').textContent = ref
    $('#extras').hidden = true
    $('#send').hidden = true
    $('#day').value = trial ? '2027-02-10' : date()
    $('#units').value = '0'
    $('#text').value = ''
    $('#result').textContent = ''
    $('#line').removeAttribute('href')
    $('#copy').disabled = true
    document.querySelectorAll('.row').forEach((row) => {
      row.classList.remove('selected')
      row.querySelector('input').checked = false
    })
  }
  window.addEventListener('hashchange', openOrder)
  window.addEventListener('pageshow', () => {
    if (id !== location.hash.slice(1).toLowerCase()) openOrder()
  })
  function update() {
    if (!id || id !== location.hash.slice(1).toLowerCase()) return openOrder()
    const pick = $('input[name="status"]:checked')
    if (!pick) return
    document.querySelectorAll('.row').forEach((row) => row.classList.toggle('selected', row.contains(pick)))
    const status = pick.value
    const done = status === 'done'
    $('#extras').hidden = !done
    $('#send').hidden = id === 'trial'
    const day = done ? $('#day').value : date()
    const units = done ? Number($('#units').value) : 0
    const goodDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= '1900-01-01' && day <= '2199-12-31'
    if (id === 'trial') {
      $('#practice-answer').hidden = false
      $('#confirm-demo').hidden = true
      $('#switch-role').hidden = false
      $('#practice-apply').hidden = false
      $('#practice-result').hidden = true
      const response =
        labels[status] + '。' + (done ? '\n作業日 ' + day + (units ? '　' + units / 100 + '人工' : '') : '')
      $('#sample-text').textContent = goodDay ? '【' + ref + '】' + response : '完了日を選んでください。'
      $('#switch-role').disabled = !goodDay
      $('#confirm-message').textContent = response
      $('#practice-apply').textContent = done ? '確認して完了を記録（練習）' : '確認して返事を記録（練習）'
      const explanation = {
        accepted: '「確認済み」になりました。作業が終わったら、もう一度この依頼書から完了報告を送れます。',
        hold: '「要確認」になりました。依頼主から相手に連絡し、相談内容を確認します。',
        done: 'この人の作業が「完了」になりました。手帳ではここから応援費の記録に進めます。',
      }
      $('#practice-result').textContent =
        explanation[status] + ' これで練習は終わりです。手帳には保存していません。'
      return
    }
    const href =
      'https://fujisan09.github.io/reUsu/fuei/techo/#r.' + id + '.' + status + '.' + day + '.' + units
    const message =
      '【' +
      ref +
      '】' +
      labels[status] +
      '。' +
      (done ? '\n作業日 ' + day + (units ? '　' + units / 100 + '人工' : '') : '') +
      '\n依頼主の方はこちらから反映できます。\n' +
      href
    const valid = goodDay
    $('#text').value = valid ? message : '完了日を選んでください。'
    if (valid) $('#line').href = 'https://line.me/R/share?text=' + encodeURIComponent(message)
    else $('#line').removeAttribute('href')
    $('#line').setAttribute('aria-disabled', String(!valid))
    $('#copy').disabled = !valid
    $('#result').textContent = ''
  }
  function reveal(el) {
    el.hidden = false
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'center' })
  }
  $('#switch-role').addEventListener('click', () => {
    if (id !== 'trial' || location.hash !== '#trial') return
    $('#switch-role').hidden = true
    reveal($('#confirm-demo'))
  })
  $('#practice-apply').addEventListener('click', () => {
    if (id !== 'trial' || location.hash !== '#trial') return
    $('#practice-apply').hidden = true
    reveal($('#practice-result'))
  })
  $('#form').addEventListener('change', update)
  $('#day').addEventListener('input', update)
  $('#copy').addEventListener('click', async () => {
    const input = $('#text')
    let ok = false
    try {
      await navigator.clipboard.writeText(input.value)
      ok = true
    } catch (_) {
      input.focus()
      input.select()
      input.setSelectionRange(0, input.value.length)
      try {
        ok = document.execCommand('copy')
      } catch (_) {}
    }
    $('#result').textContent = ok
      ? 'コピーしました。依頼主のLINEに貼り付けてください。'
      : '返信内容を長押ししてコピーしてください。'
  })
  openOrder()
})()
