// kokonut-vue 文档站效果图（T4）的共用交互：主题、复制、包管理器标签、Hold Button 演示。

const ICONS = {
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
}

// 主题：跟随系统 / 亮 / 暗，记在 localStorage 里。
const THEMES = ['system', 'light', 'dark']
function readTheme() {
  try {
    return localStorage.getItem('kv-theme') || 'system'
  }
  catch {
    return 'system'
  }
}
function applyTheme(choice) {
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.dataset.choice = choice
    btn.setAttribute('aria-label', `主题：${{ system: '跟随系统', light: '亮色', dark: '暗色' }[choice]}`)
    btn.querySelector('[data-theme-label]').textContent = { system: '系统', light: '亮色', dark: '暗色' }[choice]
  })
}
applyTheme(readTheme())
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(readTheme()))

document.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-theme-toggle]')
  if (toggle) {
    const next = THEMES[(THEMES.indexOf(readTheme()) + 1) % THEMES.length]
    try {
      localStorage.setItem('kv-theme', next)
    }
    catch {}
    applyTheme(next)
  }

  // 复制按钮：data-copy 指向要复制的元素。
  const copy = event.target.closest('[data-copy]')
  if (copy) {
    const source = document.querySelector(copy.dataset.copy)
    navigator.clipboard?.writeText(source.textContent.trim()).catch(() => {})
    copy._idle ??= copy.innerHTML
    copy.dataset.copied = 'true'
    copy.innerHTML = `${ICONS.check}<span>已复制</span>`
    clearTimeout(copy._timer)
    copy._timer = setTimeout(() => {
      copy.dataset.copied = 'false'
      copy.innerHTML = copy._idle
    }, 1600)
  }

  // 包管理器标签：同一页上所有命令一起切换。
  const pm = event.target.closest('[data-pm]')
  if (pm) {
    const choice = pm.dataset.pm
    document.querySelectorAll('[data-pm]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.pm === choice)))
    document.querySelectorAll('[data-pm-cmd]').forEach((line) => {
      line.querySelector('.bin').textContent = { pnpm: 'pnpm dlx', npm: 'npx', yarn: 'yarn dlx', bun: 'bunx --bun' }[choice]
    })
  }

  // 点在语言菜单外面时收起。
  document.querySelectorAll('details.lang[open]').forEach((menu) => {
    if (!menu.contains(event.target))
      menu.removeAttribute('open')
  })
})

// ⌘K / Ctrl+K 聚焦搜索框。
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    document.querySelector('[data-search]')?.focus()
  }
})

// Hold Button：按住填充，提前松手按进度回退，满了变实心并显示完成文案。
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches
document.querySelectorAll('.hb').forEach((button) => {
  const label = button.querySelector('span')
  const idle = label.textContent
  const done = button.dataset.done
  const duration = 1200
  let progress = 0
  let frame = 0
  let last = 0

  function render() {
    button.style.setProperty('--p', progress.toFixed(4))
  }
  function step(direction) {
    cancelAnimationFrame(frame)
    last = performance.now()
    const tick = (now) => {
      const dt = now - last
      last = now
      // 回退速度和已填的进度成正比，和上游一样：填得越多退得越久。
      progress = Math.min(1, Math.max(0, progress + direction * dt / (direction > 0 ? duration : 400)))
      render()
      if (direction > 0 && progress >= 1)
        return complete()
      if (direction < 0 && progress <= 0)
        return
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  function complete() {
    button.setAttribute('data-complete', '')
    label.textContent = done
    setTimeout(() => {
      button.removeAttribute('data-complete')
      label.textContent = idle
      progress = 0
      render()
    }, 1800)
  }
  function start(event) {
    if (button.hasAttribute('data-complete'))
      return
    event.preventDefault()
    if (REDUCED) {
      progress = 1
      render()
      return complete()
    }
    step(1)
  }
  function stop() {
    if (!button.hasAttribute('data-complete') && progress > 0)
      step(-1)
  }
  button.addEventListener('pointerdown', start)
  button.addEventListener('pointerup', stop)
  button.addEventListener('pointerleave', stop)
  button.addEventListener('keydown', (event) => {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat)
      start(event)
  })
  button.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter')
      stop()
  })
})
