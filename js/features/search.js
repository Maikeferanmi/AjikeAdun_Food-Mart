(function () {
  window.AjikeSearch = {
    filterAndSort: function (products, category, query, sortBy) {
      var normalizedQuery = query.toLowerCase();
      return products.filter(function (product) {
        var matchesCategory = category === 'All' || product.category === category;
        var matchesSearch = product.name.toLowerCase().includes(normalizedQuery) ||
          product.description.toLowerCase().includes(normalizedQuery);
        return matchesCategory && matchesSearch;
      }).sort(function (first, second) {
        if (sortBy === 'price-low') return first.price - second.price;
        if (sortBy === 'price-high') return second.price - first.price;
        return 0;
      });
    }
  };
})();
