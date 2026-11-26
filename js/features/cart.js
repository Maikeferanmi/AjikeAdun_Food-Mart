(function () {
  window.AjikeCart = {
    keyFor: function (item) {
      return item.cartKey || item.id + '::' + item.unit;
    },
    addItem: function (cart, product, quantity) {
      var existing = cart.find(function (item) {
        return item.id === product.id && item.unit === product.unit;
      });
      if (existing) {
        return cart.map(function (item) {
          return item.id === product.id && item.unit === product.unit
            ? Object.assign({}, item, { quantity: item.quantity + quantity })
            : item;
        });
      }
      return cart.concat([Object.assign({}, product, {
        cartKey: window.AjikeCart.keyFor(product),
        quantity: quantity
      })]);
    },
    updateQuantity: function (cart, id, delta) {
      return cart.reduce(function (updated, item) {
        if (window.AjikeCart.keyFor(item) !== id) {
          updated.push(item);
          return updated;
        }
        var quantity = item.quantity + delta;
        if (quantity > 0) updated.push(Object.assign({}, item, { quantity: quantity }));
        return updated;
      }, []);
    },
    removeItem: function (cart, id) {
      return cart.filter(function (item) {
        return window.AjikeCart.keyFor(item) !== id;
      });
    },
    subtotal: function (cart) {
      return cart.reduce(function (sum, item) {
        return sum + item.price * item.quantity;
      }, 0);
    },
    itemCount: function (cart) {
      return cart.reduce(function (count, item) {
        return count + item.quantity;
      }, 0);
    }
  };
})();
