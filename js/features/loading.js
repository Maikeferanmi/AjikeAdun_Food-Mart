(function () {
  var loader = document.getElementById('site-loading');
  var nativeFetch = window.fetch;
  var activeRequests = 0;
  var initialLoading = true;
  var visibleAt = Date.now();
  var showTimer = null;
  var hideTimer = null;
  var minimumVisibleMs = 350;
  var showDelayMs = 120;

  function hideWhenIdle() {
    if (initialLoading || activeRequests > 0) return;

    var remainingTime = Math.max(0, minimumVisibleMs - (Date.now() - visibleAt));
    if (hideTimer !== null) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(function () {
      hideTimer = null;
      if (initialLoading || activeRequests > 0) return;
      loader.hidden = true;
    }, remainingTime);
  }

  function finishRequest() {
    activeRequests -= 1;
    if (activeRequests === 0) {
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
      }
      hideWhenIdle();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initialLoading = false;
    hideWhenIdle();
  });

  window.fetch = function () {
    activeRequests += 1;
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (activeRequests === 1 && loader.hidden) {
      showTimer = window.setTimeout(function () {
        showTimer = null;
        if (activeRequests === 0) return;
        loader.hidden = false;
        visibleAt = Date.now();
      }, showDelayMs);
    }

    var request;
    try {
      request = nativeFetch.apply(this, arguments);
    } catch (error) {
      finishRequest();
      throw error;
    }

    return Promise.resolve(request).then(function (response) {
      finishRequest();
      return response;
    }, function (error) {
      finishRequest();
      throw error;
    });
  };
})();
