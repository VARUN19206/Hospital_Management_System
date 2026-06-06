# MediCare HMS — Hospital Management System

Full-stack hospital management app with 4 portals (Patient, Doctor, Admin, Billing), built with:
- **Frontend:** plain HTML + CSS + JavaScript (no framework), one dashboard per role
- **Backend:** Node.js + Express
- **Database:** MySQL
- **Auth:** JWT, role-based

## Project structure

```
hospital-management/
├── backend/
│   ├── server.js          # Express entry point
│   ├── db.js              # MySQL pool
│   ├── schema.sql         # Database schema (run once)
│   ├── package.json
│   ├── .env.example
│   └── routes/            # auth, patients, doctors, admin, billing
└── frontend/
    ├── index.html         # Landing — 4 portal buttons
    ├── css/style.css
    ├── js/api.js, auth.js # Shared helpers
    ├── patient/   (login.html, dashboard.html, script.js)
    ├── doctor/    (login.html, dashboard.html, script.js)
    ├── admin/     (login.html, dashboard.html, script.js)
    └── billing/   (login.html, dashboard.html, script.js)
```

## Setup

### 1. Install MySQL & create DB
```bash
mysql -u root -p < backend/schema.sql
```

### 2. Configure environment
```bash
cd backend
cp .env.example .env
# Edit .env — set DB_PASSWORD and JWT_SECRET
```

### 3. Install deps & run
```bash
cd backend
npm install
npm start
```

### 4. Open the app
Visit **http://localhost:4000** — Express serves both the API and the frontend.

## Creating the first users

There is no seed — register each role from the UI:
1. Open `http://localhost:4000` → click **Admin Portal** → Register → create admin account
2. Click **Doctor Portal** → Register doctors (or admin can add them from the Admin dashboard)
3. Patients self-register from **Patient Portal**
4. Admin allots doctors to patients and sets ward numbers

## Features by portal

### Patient
- View assigned doctor, disease, ward, medicines/schedule, discharge date
- Book appointment with disease note
- View & download bills as **PDF**
- 🚨 Emergency button (alerts admin)
- File complaints (light/fan/bed/machine/etc.)

### Doctor
- See allotted patients (name, age, gender, disease, phone, medicines)
- Update disease, medicines, discharge date for each patient
- Submit leave requests (rule enforced: ≥3 days in advance)
- See leave status (pending/accepted/rejected)
- See salary credit status (set by admin)
- File complaints

### Admin
- Live stats: available beds, doctors, patients, pending bills
- Add / remove doctors & billing staff
- Update doctor duty time, specialty, salary status
- Allot doctors to patients (auto-suggests doctor by matching specialty to disease)
- Update patient ward numbers
- Accept/reject doctor leave requests
- See all bills, complaints (with role labels)
- Send emergency message to ambulance driver
- See incoming patient emergency alerts
- Update bed counts

### Billing
- See all bills, totals, pending count
- Generate new bills for any patient
- Update / mark paid
- Discharge patient → auto-increments available beds → admin sees update

## Notes

- Auto-refresh: Admin dashboard polls every 15s for live updates
- Passwords are bcrypt-hashed
- All API routes are JWT-protected and role-gated
- PDF bills generated with `pdfkit` on the server
