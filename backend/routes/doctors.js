const router = require('express').Router();
const db = require('../db');
const { auth } = require('./auth');

// Doctor dashboard
router.get('/me', auth('doctor'), async (req, res) => {
  const did = req.user.id;
  const [[doc]] = await db.query(
    `SELECT u.name, u.email, u.phone, d.specialty, d.duty_time, d.salary_status, d.on_leave
     FROM users u JOIN doctors d ON d.user_id = u.id WHERE u.id=?`, [did]);
  const [patients] = await db.query(
    `SELECT u.id, u.name, u.age, u.gender, u.phone, p.disease, p.medicines, p.ward_number
     FROM patients p JOIN users u ON u.id = p.user_id WHERE p.doctor_id=?`, [did]);
  const [leaves] = await db.query('SELECT * FROM leave_requests WHERE doctor_id=? ORDER BY created_at DESC', [did]);
  res.json({ doctor: doc, patients, leaves });
});

// Update patient disease / medicines / discharge_date
router.put('/patient/:userId', auth('doctor'), async (req, res) => {
  const { disease, medicines, discharge_date } = req.body;
  await db.query(
    'UPDATE patients SET disease=COALESCE(?,disease), medicines=COALESCE(?,medicines), discharge_date=COALESCE(?,discharge_date) WHERE user_id=? AND doctor_id=?',
    [disease ?? null, medicines ?? null, discharge_date ?? null, req.params.userId, req.user.id]
  );
  res.json({ ok: true });
});

// Submit leave (rule: at least 3 days ahead)
router.post('/leave', auth('doctor'), async (req, res) => {
  const { from_date, to_date, reason } = req.body;
  const from = new Date(from_date);
  const today = new Date(); today.setHours(0,0,0,0);
  const diffDays = Math.floor((from - today) / 86400000);
  if (diffDays < 3) return res.status(400).json({ error: 'Leave must be requested at least 3 days in advance' });
  await db.query('INSERT INTO leave_requests (doctor_id, from_date, to_date, reason) VALUES (?,?,?,?)',
    [req.user.id, from_date, to_date, reason]);
  res.json({ ok: true });
});

// Complaint from doctor
router.post('/complaint', auth('doctor'), async (req, res) => {
  const { category, message } = req.body;
  await db.query('INSERT INTO complaints (user_id, category, message) VALUES (?,?,?)', [req.user.id, category, message]);
  res.json({ ok: true });
});

module.exports = router;
