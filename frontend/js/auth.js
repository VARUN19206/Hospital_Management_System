// Shared auth (login/register) logic - uses ROLE global set per page
async function handleLogin(e) {
  e.preventDefault();
  const f = e.target;
  const err = document.getElementById('err');
  err.textContent = '';
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: f.email.value, password: f.password.value, role: ROLE })
    });
    setAuth(data.token, data.user);
    window.location.href = 'dashboard.html';
  } catch (e) { err.textContent = e.message; }
}

async function handleRegister(e) {
  e.preventDefault();
  const f = e.target;
  const err = document.getElementById('err');
  err.textContent = '';
  try {
    const body = {
      name: f.name.value, email: f.email.value, password: f.password.value,
      role: ROLE, phone: f.phone?.value, age: f.age?.value || null, gender: f.gender?.value || null
    };
    const data = await api('/auth/register', { method: 'POST', body: JSON.stringify(body) });
    setAuth(data.token, data.user);
    window.location.href = 'dashboard.html';
  } catch (e) { err.textContent = e.message; }
}

function switchTab(name) {
  document.querySelectorAll('.tab-row button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.getElementById('login-form').style.display  = name === 'login' ? 'block' : 'none';
  document.getElementById('register-form').style.display = name === 'register' ? 'block' : 'none';
}
