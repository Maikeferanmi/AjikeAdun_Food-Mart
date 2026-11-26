(function () {
  window.AjikeAdminDashboard = {
    summarize: function (products, orders) {
      return {
        revenue: orders.reduce(function (total, order) {
          return !order.paymentStatus || order.paymentStatus === 'Confirmed'
            ? total + order.total
            : total;
        }, 0),
        orderCount: orders.length,
        productCount: products.length,
        lowStockCount: products.filter(function (product) { return product.stock < 20; }).length
      };
    },
    updateOrder: function (orders, orderId, status) {
      return window.AjikeDelivery.updateOrderStatus(orders, orderId, status);
    }
  };
})();
