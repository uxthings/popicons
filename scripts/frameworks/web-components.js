function register(tag = 'pop-icon') {
  if (customElements.get(tag)) return
  customElements.define(tag, class extends HTMLElement {
    static observedAttributes = ['name', 'size', 'color', 'label']
    constructor() { super(); this.attachShadow({mode:'open'}) }
    connectedCallback() { this.attributeChangedCallback() }
    attributeChangedCallback() {
      const name = this.getAttribute('name')
      this.shadowRoot.replaceChildren()
      if (Object.hasOwn(icons, name)) this.shadowRoot.append(createIcon(name, {
        size: this.getAttribute('size') || 20, color: this.getAttribute('color'), label: this.getAttribute('label')
      }))
    }
  })
}
