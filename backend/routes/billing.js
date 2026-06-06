const router = require('express').Router();
const db = require('../db');
const { auth } = require('./auth');

router.get('/dashboard', auth('billing'), async (_req, res) => {
  const [bills] = await db.query(
    `SELECT b.*, u.name AS patient_name FROM bills b JOIN users u ON u.id=b.patient_id ORDER BY b.created_at DESC`);
  const [patients] = await db.query(
    `SELECT id, name FROM users WHERE role='patient' ORDER BY name`);
  res.json({ bills, patients });
});

// Create new bill
router.post('/bill', auth('billing'), async (req, res) => {
  const { patient_id, amount, description } = req.body;
  await db.query('INSERT INTO bills (patient_id, amount, description) VALUES (?,?,?)',
    [patient_id, amount, description]);
  res.json({ ok: true });
});

// Update bill (amount/status)
router.put('/bill/:id', auth('billing'), async (req, res) => {
  const { amount, status, description } = req.body;
  await db.query(
    'UPDATE bills SET amount=COALESCE(?,amount), status=COALESCE(?,status), description=COALESCE(?,description) WHERE id=?',
    [amount ?? null, status ?? null, description ?? null, req.params.id]
  );
  res.json({ ok: true });
});

// On discharge: increment available beds, mark patient discharged
router.post('/discharge/:patientId', auth('billing'), async (req, res) => {
  await db.query('UPDATE patients SET admitted=FALSE WHERE user_id=?', [req.params.patientId]);
  await db.query('UPDATE hospital_state SET available_beds = LEAST(available_beds+1, total_beds) WHERE id=1');
  res.json({ ok: true });
});

module.exports = router;
