const user = requireRole('patient');
document.getElementById('user-pill').textContent = `👤 ${user.name}`;

// Sidebar nav
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const s = btn.dataset.section;
    document.querySelectorAll('.section').forEach(sec => sec.classList.toggle('active', sec.dataset.section === s));
    document.getElementById('page-title').textContent = btn.textContent.trim().replace(/^[^A-Za-z]+/, '');
  });
});

let state = {};

async function load() {
  try {
    state = await api('/patient/me');
    render();
  } catch (e) { alert(e.message); }
}

function render() {
  const p = state.profile || {};
  document.getElementById('stats').innerHTML = `
    <div class="stat-card"><div class="label">Assigned Doctor</div><div class="value" style="font-size:18px">${p.doctor_name || '— Not assigned —'}</div></div>
    <div class="stat-card"><div class="label">Ward Number</div><div class="value">${p.ward_number || '—'}</div></div>
    <div class="stat-card"><div class="label">Discharge Date</div><div class="value" style="font-size:18px">${p.discharge_date ? new Date(p.discharge_date).toLocaleDateString() : '—'}</div></div>
  `;
  document.getElementById('info').innerHTML = `
    <table>
      <tr><th>Disease</th><td>${p.disease || '—'}</td></tr>
      <tr><th>Prescribed Medicines & Schedule</th><td style="white-space:pre-wrap">${p.medicines || '— None yet —'}</td></tr>
      <tr><th>Doctor Contact</th><td>${p.doctor_phone || '—'}</td></tr>
    </table>
  `;
  // appointments
  const a = state.appointments || [];
  document.getElementById('appts').innerHTML = a.length ? `<table>
    <thead><tr><th>Date</th><th>Note</th><th>Status</th></tr></thead>
    <tbody>${a.map(x => `<tr><td>${new Date(x.created_at).toLocaleString()}</td><td>${x.disease_note||''}</td><td><span class="badge ${x.status}">${x.status}</span></td></tr>`).join('')}</tbody>
  </table>` : '<div class="empty">No appointments yet</div>';
  // bills
  const b = state.bills || [];
  document.getElementById('bills').innerHTML = b.length ? `<table>
    <thead><tr><th>#</th><th>Description</th><th>Amount</th><th>Status</th><th></th></tr></thead>
    <tbody>${b.map(x => `<tr>
      <td>${x.id}</td><td>${x.description||'—'}</td><td>₹ ${Number(x.amount).toFixed(2)}</td>
      <td><span class="badge ${x.status}">${x.status}</span></td>
      <td><a class="btn btn-ghost btn-sm" href="/api/patient/bill/${x.id}/pdf?t=${getToken()}" onclick="downloadBill(event, ${x.id})">⬇ PDF</a></td>
    </tr>`).join('')}</tbody>
  </table>` : '<div class="empty">No bills yet</div>';
}

async function downloadBill(e, id) {
  e.preventDefault();
  const res = await fetch(`/api/patient/bill/${id}/pdf`, { headers: { Authorization: `Bearer ${getToken()}` }});
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `bill_${id}.pdf`; a.click();
  URL.revokeObjectURL(url);
}

async function bookAppointment(e) {
  e.preventDefault();
  const note = e.target.disease.value;
  await api('/patient/appointment', { method: 'POST', body: JSON.stringify({ disease_note: note }) });
  e.target.reset(); load(); alert('Appointment submitted');
}
async function sendEmergency(e) {
  e.preventDefault();
  await api('/patient/emergency', { method: 'POST', body: JSON.stringify({ message: e.target.message.value }) });
  e.target.reset(); alert('🚨 Emergency alert sent to admin!');
}
async function submitComplaint(e) {
  e.preventDefault();
  await api('/patient/complaint', { method: 'POST', body: JSON.stringify({ category: e.target.category.value, message: e.target.message.value })});
  e.target.reset(); alert('Complaint submitted');
}

load();
