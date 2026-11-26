(function () {
  window.AjikeCategories = {
    list: [
      'All',
      'Grains & Flours',
      'Oils & Fats',
      'Soups & Spices',
      'Pasta & Noodles',
      'Tubers & Roots',
      'Dried Fish & Seafood',
      'Fresh Vegetables & Peppers'
    ],
    forProducts: function (categories) {
      return Array.from(new Set(categories.filter(function (category) {
        return typeof category === 'string' && category.trim() && category !== 'All';
      }))).sort(function (first, second) {
        return first.localeCompare(second);
      });
    }
  };
})();
