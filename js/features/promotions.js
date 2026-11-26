(function () {
  var discountRate = 0.1;
  var couponCode = 'MAIKE';

  window.AjikePromotions = {
    isValid: function (code) {
      return code.trim().toUpperCase() === couponCode;
    },
    discountFor: function (subtotal, applied) {
      return applied ? Math.round(subtotal * discountRate) : 0;
    },
    code: couponCode,
    discountRate: discountRate
  };
})();
