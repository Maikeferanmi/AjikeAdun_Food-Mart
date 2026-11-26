(function () {
  async function readResponse(response) {
    var payload = {};
    try {
      payload = response.status === 204 ? {} : await response.json();
    } catch (error) {
      throw new Error('The server returned an unreadable response.');
    }
    if (!response.ok) {
      var requestError = new Error(payload.error || 'The request could not be completed.');
      requestError.status = response.status;
      throw requestError;
    }
    return payload;
  }

  async function adminRequest(url, options) {
    var response = await fetch(url, Object.assign({
      credentials: 'same-origin'
    }, options || {}));
    if (response.status === 401) window.location.replace('/admin/login');
    return readResponse(response);
  }

  window.AjikeAuthentication = {
    getAdminSession: async function () {
      return adminRequest('/api/admin/session');
    },
    requestAdmin: async function (path, csrfToken, options) {
      var requestOptions = Object.assign({}, options || {});
      var headers = Object.assign({}, requestOptions.headers || {});
      if (requestOptions.body && typeof requestOptions.body !== 'string') {
        headers['Content-Type'] = 'application/json';
        requestOptions.body = JSON.stringify(requestOptions.body);
      }
      if (requestOptions.method && requestOptions.method !== 'GET') {
        headers['X-CSRF-Token'] = csrfToken;
      }
      requestOptions.headers = headers;
      return adminRequest('/api/admin' + path, requestOptions);
    },
    login: async function (email, password) {
      return readResponse(await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password })
      }));
    },
    logout: async function (csrfToken) {
      return adminRequest('/api/admin/logout', {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrfToken }
      });
    }
  };
})();
