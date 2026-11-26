(function () {
  var form = document.getElementById('admin-login-form');
  var submitButton = document.getElementById('login-submit');
  var errorMessage = document.getElementById('login-error');
  var passwordInput = document.getElementById('admin-password');
  var passwordToggle = document.getElementById('toggle-admin-password');

  passwordToggle.addEventListener('click', function () {
    var shouldShowPassword = passwordInput.type === 'password';
    passwordInput.type = shouldShowPassword ? 'text' : 'password';
    passwordToggle.textContent = shouldShowPassword ? 'Hide' : 'Show';
    passwordToggle.setAttribute('aria-label', shouldShowPassword ? 'Hide password' : 'Show password');
    passwordToggle.setAttribute('aria-pressed', String(shouldShowPassword));
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    errorMessage.textContent = '';
    errorMessage.classList.add('hidden');
    submitButton.disabled = true;

    try {
      var formData = new FormData(form);
      await window.AjikeAuthentication.login(
        String(formData.get('email') || '').trim(),
        String(formData.get('password') || '')
      );
      window.location.assign('/admin');
    } catch (error) {
      errorMessage.textContent = error.message || 'Sign-in failed. Please try again.';
      errorMessage.classList.remove('hidden');
      submitButton.disabled = false;
    }
  });

})()