(function () {
  window.AjikeFormat = {
    naira: function (amount) {
      return '₦' + Number(amount).toLocaleString('en-NG');
    }
  };
})();
