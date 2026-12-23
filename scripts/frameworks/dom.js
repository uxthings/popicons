function createIcon(name, { size = 20, color, label } = {}) {
  if (!Object.hasOwn(icons, name)) throw new RangeError('Unknown popicon: ' + name)
  const template = document.createElement('template')
  template.innerHTML = icons[name]
  const svg = template.content.firstElementChild
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  if (color) svg.setAttribute('color', color)
  if (label) {
    svg.setAttribute('role', 'img')
    svg.setAttribute('aria-label', label)
  } else svg.setAttribute('aria-hidden', 'true')
  return svg
}
