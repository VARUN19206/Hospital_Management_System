const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth } = require('./auth');
const sendMail = require('../utils/mailer');

router.get('/dashboard', auth('admin'), async (_req, res) => {
  const [[state]] = await db.query('SELECT * FROM hospital_state WHERE id=1');
  const [complaints] = await db.query(
    `SELECT c.*, u.name AS from_name, u.role AS from_role
     FROM complaints c JOIN users u ON u.id=c.user_id ORDER BY c.created_at DESC LIMIT 100`);
  const [bills] = await db.query(
    `SELECT b.*, u.name AS patient_name FROM bills b JOIN users u ON u.id=b.patient_id ORDER BY b.created_at DESC LIMIT 100`);
  const [doctors] = await db.query(
    `SELECT u.id, u.name, u.email, u.phone, d.specialty, d.duty_time, d.salary_status, d.on_leave
     FROM users u JOIN doctors d ON d.user_id=u.id`);
  const [patients] = await db.query(
    `SELECT u.id, u.name, u.age, u.gender, u.phone, p.disease, p.ward_number, p.doctor_id
     FROM users u JOIN patients p ON p.user_id=u.id`);
  const [leaves] = await db.query(
    `SELECT l.*, u.name AS doctor_name FROM leave_requests l JOIN users u ON u.id=l.doctor_id
     ORDER BY l.created_at DESC`);
  const [emergencies] = await db.query(
    `SELECT e.*, u.name AS from_name FROM emergency_messages e JOIN users u ON u.id=e.from_user_id
     WHERE e.to_role='admin' ORDER BY e.created_at DESC LIMIT 50`);
  res.json({ state, complaints, bills, doctors, patients, leaves, emergencies });
});

// Add staff (doctor or billing)
router.post('/staff', auth('admin'), async (req, res) => {
  const { name, email, password, role, phone, specialty } = req.body;
  if (!['doctor','billing'].includes(role)) return res.status(400).json({ error: 'Bad role' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query('INSERT INTO users (name,email,password_hash,role,phone) VALUES (?,?,?,?,?)',
      [name, email, hash, role, phone || null]);
    if (role === 'doctor') {
      await db.query('INSERT INTO doctors (user_id, specialty) VALUES (?,?)', [r.insertId, specialty || null]);
    }
    res.json({ ok: true, id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email exists' });
    throw e;
  }
});

router.delete('/staff/:id', auth('admin'), async (req, res) => {
  await db.query('DELETE FROM users WHERE id=? AND role IN ("doctor","billing")', [req.params.id]);
  res.json({ ok: true });
});

// Update doctor (duty, salary, specialty)
router.put('/doctor/:id', auth('admin'), async (req, res) => {
  const { duty_time, salary_status, specialty, salary_amount } = req.body;

  await db.query(
    `UPDATE doctors 
     SET duty_time=COALESCE(?,duty_time),
         salary_status=COALESCE(?,salary_status),
         specialty=COALESCE(?,specialty),
         salary_amount=COALESCE(?,salary_amount)
     WHERE user_id=?`,
    [
      duty_time || null,
      salary_status || null,
      specialty || null,
      salary_amount || null,
      req.params.id
    ]
  );

  res.json({ ok: true });
});
// Allot doctor to patient, update ward
router.put('/patient/:id', auth('admin'), async (req, res) => {
  const { doctor_id, ward_number } = req.body;

  // Update patient
  await db.query(
    'UPDATE patients SET doctor_id=COALESCE(?,doctor_id), ward_number=COALESCE(?,ward_number) WHERE user_id=?',
    [doctor_id ?? null, ward_number ?? null, req.params.id]
  );

  // Get patient details
  const [[patient]] = await db.query(
    'SELECT name,email FROM users WHERE id=?',
    [req.params.id]
  );

  // Get doctor details
  const [[doctor]] = await db.query(
    `SELECT users.name, doctors.specialty
     FROM doctors
     JOIN users ON doctors.user_id = users.id
     WHERE users.id=?`,
    [doctor_id]
  );

  // Send email
  await sendMail(
    patient.email,
    'Doctor Assigned - Megan Hospital',
    `Dear ${patient.name},

Doctor ${doctor.name} (${doctor.specialty}) has been assigned to you.

Ward Number: ${ward_number}

Thank you,
Megan Hospital`
  );

  res.json({ ok: true });
});

// Accept/reject leave
router.put('/leave/:id', auth('admin'), async (req, res) => {
  const { status } = req.body; // accepted | rejected
  if (!['accepted','rejected'].includes(status)) return res.status(400).json({ error: 'Bad status' });
  await db.query('UPDATE leave_requests SET status=? WHERE id=?', [status, req.params.id]);
  if (status === 'accepted') {
    const [[lr]] = await db.query('SELECT doctor_id FROM leave_requests WHERE id=?', [req.params.id]);
    if (lr) await db.query('UPDATE doctors SET on_leave=TRUE WHERE user_id=?', [lr.doctor_id]);
  }
  res.json({ ok: true });
});

// Send emergency to ambulance
router.post('/ambulance', auth('admin'), async (req, res) => {
  const { message } = req.body;
  await db.query('INSERT INTO emergency_messages (from_user_id, to_role, message) VALUES (?,?,?)',
    [req.user.id, 'ambulance', message]);
  res.json({ ok: true });
});

// Update beds manually
router.put('/beds', auth('admin'), async (req, res) => {
  const { available_beds, total_beds } = req.body;
  await db.query('UPDATE hospital_state SET available_beds=COALESCE(?,available_beds), total_beds=COALESCE(?,total_beds) WHERE id=1',
    [available_beds ?? null, total_beds ?? null]);
  res.json({ ok: true });
});

module.exports = router;
