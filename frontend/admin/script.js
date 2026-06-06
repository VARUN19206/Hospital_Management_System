const user = requireRole('admin');
document.getElementById('user-pill').textContent = `🛡️ ${user.name}`;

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
  state = await api('/admin/dashboard');
  render();
}

function render() {
  const s = state.state || {};
  const pending = (state.bills||[]).filter(b => b.status === 'pending').length;
  document.getElementById('stats').innerHTML = `
    <div class="stat-card"><div class="label">Available Beds</div><div class="value">${s.available_beds ?? '—'} / ${s.total_beds ?? '—'}</div></div>
    <div class="stat-card"><div class="label">Doctors</div><div class="value">${(state.doctors||[]).length}</div></div>
    <div class="stat-card"><div class="label">Patients</div><div class="value">${(state.patients||[]).length}</div></div>
    <div class="stat-card"><div class="label">Pending Bills</div><div class="value">${pending}</div></div>
  `;
  // Doctors
  const docs = state.doctors || [];
  document.getElementById('doctors').innerHTML = docs.length ? `<table>
    <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Specialty</th><th>Duty</th><th>Salary</th><th>Actions</th></tr></thead>
    <tbody>${docs.map(d => `<tr>
      <td>Dr. ${d.name}</td><td>${d.email}</td><td>${d.phone||'—'}</td>
      <td>${d.specialty||'—'}</td><td>${d.duty_time||'—'}</td>
      <td><span class="badge ${d.salary_status === 'credited' ? 'paid' : 'pending'}">${d.salary_status}</span></td>
      <td>
        <button class="btn btn-ghost btn-sm" onclick='editDoctor(${JSON.stringify(d)})'>Edit</button>
        <button class="btn btn-danger btn-sm" onclick="removeStaff(${d.id})">Remove</button>
      </td>
    </tr>`).join('')}</tbody></table>` : '<div class="empty">No doctors</div>';

  // Patients
  const pats = state.patients || [];
  document.getElementById('patients').innerHTML = pats.length ? `<table>
    <thead><tr><th>Name</th><th>Age</th><th>Disease</th><th>Ward</th><th>Doctor</th><th>Allot</th></tr></thead>
    <tbody>${pats.map(p => {
      const doc = docs.find(d => d.id === p.doctor_id);
      const match = docs.filter(d => p.disease && d.specialty && d.specialty.toLowerCase().includes((p.disease||'').toLowerCase().split(' ')[0]));
      const suggest = match.length ? ` <em style="color:var(--accent)">suggest: Dr. ${match[0].name}</em>` : '';
      const options = docs.map(d => `<option value="${d.id}" ${d.id===p.doctor_id?'selected':''}>Dr. ${d.name} (${d.specialty||'—'})</option>`).join('');
      return `<tr>
        <td>${p.name}</td><td>${p.age||'—'}</td><td>${p.disease||'—'}${suggest}</td>
        <td><input style="width:80px" id="ward-${p.id}" value="${p.ward_number||''}" /></td>
        <td>${doc ? 'Dr. '+doc.name : '—'}</td>
        <td>
          <select id="doc-${p.id}"><option value="">—</option>${options}</select>
          <button class="btn btn-primary btn-sm" onclick="allotPatient(${p.id})">Save</button>
        </td>
      </tr>`;
    }).join('')}</tbody></table>` : '<div class="empty">No patients</div>';

  // Leaves
  const lv = state.leaves || [];
  document.getElementById('leaves').innerHTML = lv.length ? `<table>
    <thead><tr><th>Doctor</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>${lv.map(l => `<tr>
      <td>Dr. ${l.doctor_name}</td><td>${l.from_date}</td><td>${l.to_date}</td><td>${l.reason||''}</td>
      <td><span class="badge ${l.status}">${l.status}</span></td>
      <td>${l.status === 'pending' ? `
        <button class="btn btn-success btn-sm" onclick="setLeave(${l.id},'accepted')">Accept</button>
        <button class="btn btn-danger btn-sm" onclick="setLeave(${l.id},'rejected')">Reject</button>` : '—'}</td>
    </tr>`).join('')}</tbody></table>` : '<div class="empty">No leave requests</div>';

  // Bills
  const bs = state.bills || [];
  document.getElementById('bills').innerHTML = bs.length ? `<table>
    <thead><tr><th>#</th><th>Patient</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
    <tbody>${bs.map(b => `<tr><td>${b.id}</td><td>${b.patient_name}</td><td>₹${Number(b.amount).toFixed(2)}</td><td><span class="badge ${b.status}">${b.status}</span></td><td>${new Date(b.created_at).toLocaleDateString()}</td></tr>`).join('')}</tbody>
  </table>` : '<div class="empty">No bills</div>';

  // Complaints
  const cs = state.complaints || [];
  document.getElementById('complaints').innerHTML = cs.length ? `<table>
    <thead><tr><th>From</th><th>Role</th><th>Category</th><th>Message</th><th>Status</th><th>Date</th></tr></thead>
    <tbody>${cs.map(c => `<tr><td>${c.from_name}</td><td>${c.from_role}</td><td>${c.category||'—'}</td><td>${c.message}</td><td><span class="badge ${c.status}">${c.status}</span></td><td>${new Date(c.created_at).toLocaleDateString()}</td></tr>`).join('')}</tbody>
  </table>` : '<div class="empty">No complaints</div>';

  // Emergencies
  const em = state.emergencies || [];
  document.getElementById('emergencies').innerHTML = em.length ? `<table>
    <thead><tr><th>From</th><th>Message</th><th>When</th></tr></thead>
    <tbody>${em.map(e => `<tr><td>${e.from_name}</td><td>🚨 ${e.message}</td><td>${new Date(e.created_at).toLocaleString()}</td></tr>`).join('')}</tbody>
  </table>` : '<div class="empty">No emergency alerts</div>';
}

async function addStaff(e) {
  e.preventDefault();
  const f = e.target;
  try {
    await api('/admin/staff', { method: 'POST', body: JSON.stringify({
      name: f.name.value, email: f.email.value, password: f.password.value,
      role: f.role.value, phone: f.phone.value, specialty: f.specialty.value
    })});
    f.reset(); load(); alert('Staff added');
  } catch (err) { alert(err.message); }
}
async function removeStaff(id) {
  if (!confirm('Remove this staff member?')) return;
  await api('/admin/staff/' + id, { method: 'DELETE' });
  load();
}
function editDoctor(d) {
  const duty_time = prompt('Duty time:', d.duty_time || '');
  if (duty_time === null) return;
  const specialty = prompt('Specialty:', d.specialty || '');
  if (specialty === null) return;
  const salary_status = prompt('Salary status (pending/credited):', d.salary_status || 'pending');
  api(`/admin/doctor/${d.id}`, { method: 'PUT', body: JSON.stringify({ duty_time, specialty, salary_status })})
    .then(() => { alert('Updated'); load(); });
}
async function allotPatient(id) {
  const doctor_id = document.getElementById('doc-' + id).value || null;
  const ward_number = document.getElementById('ward-' + id).value;
  await api('/admin/patient/' + id, { method: 'PUT', body: JSON.stringify({ doctor_id, ward_number })});
  load(); alert('Patient updated');
}
async function setLeave(id, status) {
  await api('/admin/leave/' + id, { method: 'PUT', body: JSON.stringify({ status })});
  load();
}
async function sendAmbulance(e) {
  e.preventDefault();
  await api('/admin/ambulance', { method: 'POST', body: JSON.stringify({ message: e.target.message.value })});
  e.target.reset(); alert('🚑 Ambulance dispatched');
}
async function updateBeds(e) {
  e.preventDefault();
  await api('/admin/beds', { method: 'PUT', body: JSON.stringify({
    total_beds: e.target.total_beds.value || null,
    available_beds: e.target.available_beds.value || null,
  })});
  load();
}

load();
setInterval(load, 15000);
