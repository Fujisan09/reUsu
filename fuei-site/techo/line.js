'use strict'
// All actions on this page are local. External links are normal opt-in visits.
const choices = document.querySelector('.choices')
const buttons = [...document.querySelectorAll('[data-option]')]
if (choices && buttons.length === 3) {
  function choose(button) {
    for (const b of buttons) {
      const current = b === button
      b.setAttribute('aria-pressed', String(current))
      document.getElementById(b.dataset.option).hidden = !current
    }
  }
  for (const button of buttons) button.addEventListener('click', () => choose(button))
  choose(buttons[0])
  choices.hidden = false
}
for (const btn of document.querySelectorAll('[data-copy]')) {
  const message = document.getElementById(btn.dataset.copy)
  const result = btn.nextElementSibling
  if (!message || !result) continue
  btn.hidden = false
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.innerText.trim())
      result.textContent = 'コピーしました。LINEで送り先を選び、貼り付けてください。'
    } catch {
      result.textContent = '文章を長押ししてコピーしてください。'
      try {
        const r = document.createRange()
        r.selectNodeContents(message)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(r)
      } catch {}
    }
  })
}
