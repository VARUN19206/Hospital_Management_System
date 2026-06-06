const user = requireRole('billing');
document.getElementById('user-pill').textContent = `💳 ${user.name}`;

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.section').forEach(s => s.classList.toggle('active', s.dataset.section === btn.dataset.section));
    document.getElementById('page-title').textContent = btn.textContent.trim().replace(/^[^A-Za-z]+/, '');
  });
});

let state = {};
async function load() {
  state = await api('/billing/dashboard');
  render();
}

function render() {
  const bs = state.bills || [];
  const pending = bs.filter(b => b.status === 'pending').length;
  const total = bs.reduce((s, b) => s + Number(b.amount), 0);
  document.getElementById('stats').innerHTML = `
    <div class="stat-card"><div class="label">Total Bills</div><div class="value">${bs.length}</div></div>
    <div class="stat-card"><div class="label">Pending</div><div class="value">${pending}</div></div>
    <div class="stat-card"><div class="label">Total Amount</div><div class="value" style="font-size:22px">₹ ${total.toFixed(2)}</div></div>
  `;
  document.getElementById('bills').innerHTML = bs.length ? `<table>
    <thead><tr><th>#</th><th>Patient</th><th>Description</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${bs.map(b => `<tr>
      <td>${b.id}</td><td>${b.patient_name}</td><td>${b.description||'—'}</td>
      <td>₹ ${Number(b.amount).toFixed(2)}</td>
      <td><span class="badge ${b.status}">${b.status}</span></td>
      <td>
        ${b.status === 'pending' ? `<button class="btn btn-success btn-sm" onclick="markPaid(${b.id})">Mark paid</button>` : ''}
        <button class="btn btn-ghost btn-sm" onclick='editBill(${JSON.stringify(b)})'>Edit</button>
      </td>
    </tr>`).join('')}</tbody></table>` : '<div class="empty">No bills</div>';

  const opts = (state.patients||[]).map(p => `<option value="${p.id}">${p.name}</option>`).join('');
  document.getElementById('patient-select').innerHTML = opts;
  document.getElementById('discharge-select').innerHTML = opts;
}

async function newBill(e) {
  e.preventDefault();
  const f = e.target;
  await api('/billing/bill', { method: 'POST', body: JSON.stringify({
    patient_id: f.patient_id.value, amount: f.amount.value, description: f.description.value
  })});
  f.reset(); load(); alert('Bill created');
}
async function markPaid(id) {
  await api('/billing/bill/' + id, { method: 'PUT', body: JSON.stringify({ status: 'paid' })});
  load();
}
function editBill(b) {
  const amount = prompt('Amount:', b.amount);
  if (amount === null) return;
  const description = prompt('Description:', b.description || '');
  if (description === null) return;
  const status = prompt('Status (pending/paid):', b.status);
  api('/billing/bill/' + b.id, { method: 'PUT', body: JSON.stringify({ amount, description, status })})
    .then(() => { alert('Updated'); load(); });
}
async function discharge(e) {
  e.preventDefault();
  await api('/billing/discharge/' + e.target.patient_id.value, { method: 'POST' });
  alert('Patient discharged — bed freed & admin notified');
  load();
}

load();
