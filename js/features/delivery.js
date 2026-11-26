(function () {
  window.AjikeDelivery = {
    updateOrderStatus: function (orders, orderId, status) {
      return orders.map(function (order) {
        return order.id === orderId ? Object.assign({}, order, { status: status }) : order;
      });
    },
    completedStages: function (status) {
      if (status === 'Delivered') return 4;
      if (status === 'In Transit') return 3;
      if (status === 'Processing') return 2;
      return 1;
    }
  };
})();
