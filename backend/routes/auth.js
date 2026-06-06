const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const nodemailer = require('nodemailer');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

function sign(user) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
}

function auth(requiredRole) {
  return (req, res, next) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'No token' });
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (requiredRole && decoded.role !== requiredRole) return res.status(403).json({ error: 'Forbidden' });
      req.user = decoded;
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid token' });
    }
  };
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, age, gender } = req.body;
    if (!name || !email || !password || !role) return res.status(400).json({ error: 'Missing fields' });
    if (!['patient','doctor','admin','billing'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query(
      'INSERT INTO users (name,email,password_hash,role,phone,age,gender) VALUES (?,?,?,?,?,?,?)',
      [name, email, hash, role, phone || null, age || null, gender || null]
    );
    const userId = r.insertId;
    if (role === 'doctor') await db.query('INSERT INTO doctors (user_id) VALUES (?)', [userId]);
    if (role === 'patient') await db.query('INSERT INTO patients (user_id) VALUES (?)', [userId]);
    const user = { id: userId, name, role };
    res.json({ token: sign(user), user });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' });
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    const [rows] = await db.query('SELECT * FROM users WHERE email=? AND role=?', [email, role]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const u = rows[0];
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const user = { id: u.id, name: u.name, role: u.role };
    res.json({ token: sign(user), user });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    const [users] = await db.query(
      'SELECT * FROM users WHERE email=?',
      [email]
    );

    if (!users.length) {
      return res.status(404).json({
        error: 'Email not found'
      });
    }

    const otp = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    await db.query(
      'INSERT INTO password_otps(email,otp) VALUES (?,?)',
      [email, otp]
    );

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Password Reset OTP',
      text: `Your OTP is ${otp}`
    });

    res.json({
      message: 'OTP sent successfully'
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: 'Server error'
    });
  }
});

router.post('/verify-otp', async (req, res) => {

  const { email, otp } = req.body;

  const [rows] = await db.query(
    `SELECT * FROM password_otps
     WHERE email=? AND otp=?
     ORDER BY id DESC LIMIT 1`,
    [email, otp]
  );

  if (!rows.length) {
    return res.status(400).json({
      error: 'Invalid OTP'
    });
  }

  res.json({
    message: 'OTP verified'
  });

});

router.post('/reset-password', async (req, res) => {

  const { email, password } = req.body;

  const bcrypt = require('bcryptjs');

  const hash = await bcrypt.hash(password, 10);

  await db.query(
    'UPDATE users SET password_hash=? WHERE email=?',
    [hash, email]
  );

  res.json({
    message: 'Password updated'
  });

});

router.get('/me', auth(), (req, res) => res.json({ user: req.user }));

module.exports = router;
module.exports.auth = auth;
