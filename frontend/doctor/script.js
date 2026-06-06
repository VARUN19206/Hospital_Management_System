const user = requireRole('doctor');
document.getElementById('user-pill').textContent = `👨‍⚕️ Dr. ${user.name}`;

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
  state = await api('/doctor/me');
  render();
}

function render() {
  const d = state.doctor || {};
  document.getElementById('stats').innerHTML = `
    <div class="stat-card"><div class="label">Specialty</div><div class="value" style="font-size:18px">${d.specialty || '—'}</div></div>
    <div class="stat-card"><div class="label">Duty Time</div><div class="value" style="font-size:18px">${d.duty_time || '—'}</div></div>
    <div class="stat-card"><div class="label">Salary</div><div class="value" style="font-size:18px"><span class="badge ${d.salary_status === 'credited' ? 'paid' : 'pending'}">${d.salary_status || 'pending'}</span></div></div>
    <div class="stat-card"><div class="label">My Patients</div><div class="value">${(state.patients||[]).length}</div></div>
  `;
  const p = state.patients || [];
  document.getElementById('patients').innerHTML = p.length ? `<table>
    <thead><tr><th>Name</th><th>Age</th><th>Gender</th><th>Phone</th><th>Disease</th><th>Medicines</th><th>Update</th></tr></thead>
    <tbody>${p.map(x => `<tr>
      <td>${x.name}</td><td>${x.age||'—'}</td><td>${x.gender||'—'}</td><td>${x.phone||'—'}</td>
      <td>${x.disease||'—'}</td><td style="white-space:pre-wrap;max-width:200px">${x.medicines||'—'}</td>
      <td><button class="btn btn-ghost btn-sm" onclick='openUpdate(${JSON.stringify(x)})'>Edit</button></td>
    </tr>`).join('')}</tbody></table>` : '<div class="empty">No patients allotted yet</div>';

  const l = state.leaves || [];
  document.getElementById('leaves').innerHTML = l.length ? `<table>
    <thead><tr><th>From</th><th>To</th><th>Reason</th><th>Status</th></tr></thead>
    <tbody>${l.map(x => `<tr><td>${x.from_date}</td><td>${x.to_date}</td><td>${x.reason||''}</td><td><span class="badge ${x.status}">${x.status}</span></td></tr>`).join('')}</tbody>
  </table>` : '<div class="empty">No leave requests</div>';
}

function openUpdate(p) {
  const disease = prompt(`Update disease for ${p.name}:`, p.disease || '');
  if (disease === null) return;
  const medicines = prompt(`Update medicines & schedule for ${p.name}:`, p.medicines || '');
  if (medicines === null) return;
  const discharge_date = prompt(`Discharge date (YYYY-MM-DD, blank to skip):`, '');
  api(`/doctor/patient/${p.id}`, {
    method: 'PUT',
    body: JSON.stringify({ disease, medicines, discharge_date: discharge_date || null })
  }).then(() => { alert('Updated'); load(); }).catch(e => alert(e.message));
}

async function submitLeave(e) {
  e.preventDefault();
  try {
    await api('/doctor/leave', { method: 'POST', body: JSON.stringify({
      from_date: e.target.from_date.value, to_date: e.target.to_date.value, reason: e.target.reason.value
    })});
    e.target.reset(); load(); alert('Leave submitted');
  } catch (err) { alert(err.message); }
}
async function submitComplaint(e) {
  e.preventDefault();
  await api('/doctor/complaint', { method: 'POST', body: JSON.stringify({ category: e.target.category.value, message: e.target.message.value })});
  e.target.reset(); alert('Complaint submitted');
}

load();
