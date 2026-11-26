(function () {
  window.AjikeCheckout = {
    hasDeliveryDetails: function (form) {
      return Boolean(
        form.fullName &&
        form.phone &&
        (form.fulfillmentMethod === 'pickup' || form.address)
      );
    },
    createOrder: function (details) {
      return Object.assign({
        id: 'ORD-' + Math.floor(10000 + Math.random() * 90000),
        date: 'Just now',
        status: 'Awaiting payment confirmation',
        paymentMethod: 'Bank transfer',
        paymentStatus: 'Pending review',
        riderName: 'Assigning dedicated dispatch rider...'
      }, details);
    }
  };
})();
