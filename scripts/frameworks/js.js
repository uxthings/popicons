function createIcons(root = document) {
  for (const el of root.querySelectorAll('[data-popicons]')) {
    if (!Object.hasOwn(icons, el.dataset.popicons)) continue
    const svg = createIcon(el.dataset.popicons, { size: el.dataset.size, label: el.getAttribute('aria-label') })
    for (const attr of el.attributes)
      if (/^(class|id|style|color|role|aria-|data-)/.test(attr.name) && attr.name !== 'data-popicons')
        svg.setAttribute(attr.name, attr.value)
    el.replaceWith(svg)
  }
}
