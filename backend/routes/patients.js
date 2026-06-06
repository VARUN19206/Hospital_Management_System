const router = require('express').Router();
const PDFDocument = require('pdfkit');
const db = require('../db');
const { auth } = require('./auth');

// Patient dashboard data
router.get('/me', auth('patient'), async (req, res) => {
  const pid = req.user.id;
  const [[profile]] = await db.query(
    `SELECT u.name, u.age, u.gender, u.phone, p.disease, p.ward_number, p.medicines, p.discharge_date,
            d.name AS doctor_name, d.id AS doctor_id, d.phone AS doctor_phone
     FROM users u
     JOIN patients p ON p.user_id = u.id
     LEFT JOIN users d ON d.id = p.doctor_id
     WHERE u.id = ?`, [pid]);
  const [bills] = await db.query('SELECT * FROM bills WHERE patient_id=? ORDER BY created_at DESC', [pid]);
  const [appts] = await db.query('SELECT * FROM appointments WHERE patient_id=? ORDER BY created_at DESC', [pid]);
  res.json({ profile, bills, appointments: appts });
});

// Patient books appointment with disease input
router.post('/appointment', auth('patient'), async (req, res) => {
  const { disease_note } = req.body;
  await db.query('INSERT INTO appointments (patient_id, disease_note) VALUES (?,?)', [req.user.id, disease_note]);
  // Also update disease on profile
  await db.query('UPDATE patients SET disease=? WHERE user_id=?', [disease_note, req.user.id]);
  res.json({ ok: true });
});

// Complaint
router.post('/complaint', auth('patient'), async (req, res) => {
  const { category, message } = req.body;
  await db.query('INSERT INTO complaints (user_id, category, message) VALUES (?,?,?)', [req.user.id, category, message]);
  res.json({ ok: true });
});

// Emergency button -> message admin
router.post('/emergency', auth('patient'), async (req, res) => {
  const { message } = req.body;
  await db.query(
    'INSERT INTO emergency_messages (from_user_id, to_role, message) VALUES (?,?,?)',
    [req.user.id, 'admin', message || 'EMERGENCY: doctor needed']
  );
  res.json({ ok: true });
});

// Download bill as PDF
router.get('/bill/:id/pdf', auth('patient'), async (req, res) => {

  const [[bill]] = await db.query(
    'SELECT * FROM bills WHERE id=? AND patient_id=?',
    [req.params.id, req.user.id]
  );

  if (!bill) {
    return res.status(404).json({ error: 'Not found' });
  }

  const [[user]] = await db.query(
    'SELECT name FROM users WHERE id=?',
    [req.user.id]
  );

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename=bill_${bill.id}.pdf`
  );

  const doc = new PDFDocument({
    size: 'A4',
    margin: 50
  });

  doc.pipe(res);

  // ───────────────── HEADER ─────────────────

  doc
    .fillColor('#ef0505')
    .fontSize(28)
    .text('MEGAN HOSPITAL', {
      align: 'center'
    });

  doc
    .fontSize(12)
    .fillColor('gray')
    .text('Shivamogga • Karnataka', {
      align: 'center'
    });

  doc.moveDown(2);

  // ───────────────── BILL INFO ─────────────────

  doc
    .fillColor('black')
    .fontSize(16)
    .text('Patient Details', {
      underline: true
    });

  doc.moveDown(0.5);

  doc.fontSize(12);

  doc.text(`Bill ID      : ${bill.id}`);
  doc.text(`Patient Name : ${user.name}`);
  doc.text(`Date         : ${new Date(bill.created_at).toLocaleString()}`);
  doc.text(`Status       : ${bill.status.toUpperCase()}`);

  doc.moveDown(2);

  // ───────────────── TABLE HEADER ─────────────────

  doc
    .rect(50, 260, 500, 25)
    .fill('blue');

  doc
    .fillColor('white')
    .fontSize(12)
    .text('Description', 60, 267);

  doc.text('Amount', 450, 267);

  // ───────────────── TABLE DATA ─────────────────

  doc
    .rect(50, 285, 500, 40)
    .stroke();

  doc
    .fillColor('black')
    .text(bill.description || '-', 60, 300);

  doc.text(`RS ${Number(bill.amount).toFixed(2)}`, 450, 300);

  // ───────────────── TOTAL ─────────────────

  doc.moveDown(5);

  doc
    .fontSize(18)
    .fillColor('#16a34a')
    .text(
      `Total Amount : RS ${Number(bill.amount).toFixed(2)}`,
      {
        align: 'right'
      }
    );

  doc.moveDown(2);

  // ───────────────── PAYMENT STATUS ─────────────────

  doc
    .fontSize(14)
    .fillColor('green')
    .text('Payment Status : PAID ✅');

  // ───────────────── FOOTER ─────────────────

  doc.moveDown(4);

  doc
    .fontSize(10)
    .fillColor('gray')
    .text(
      'Thank you for choosing Megan Hospital',
      {
        align: 'center'
      }
    );

  doc.text(
    'Contact: +91 081822 29933',
    {
      align: 'center'
    }
  );

  doc.end();
});

module.exports = router;