function install($) {
  $.fn.popicons = function(name, options) {
    return this.each(function() { this.replaceChildren(createIcon(name, options)) })
  }
}
