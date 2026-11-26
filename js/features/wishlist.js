(function () {
  window.AjikeWishlist = {
    toggle: function (wishlist, productId) {
      return wishlist.includes(productId)
        ? wishlist.filter(function (id) { return id !== productId; })
        : wishlist.concat([productId]);
    },
    has: function (wishlist, productId) {
      return wishlist.includes(productId);
    }
  };
})();
