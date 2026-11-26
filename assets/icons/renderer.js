(function () {
  window.AjikeIconRenderer = {
    svg: function (name, className) {
      var iconName = name.split('-').map(function (part) {
        return part.charAt(0).toUpperCase() + part.slice(1);
      }).join('');
      var icon = window.lucide.icons[iconName];
      if (!icon) return '';
      return window.lucide.createElement(icon, { class: className }).outerHTML;
    }
  };
})();
