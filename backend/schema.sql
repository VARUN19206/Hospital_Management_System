-- Hospital Management System schema
CREATE DATABASE IF NOT EXISTS hospital_db;
USE hospital_db;

-- USERS (single auth table, role-based)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('patient','doctor','admin','billing') NOT NULL,
  phone VARCHAR(30),
  age INT,
  gender ENUM('male','female','other'),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- DOCTOR PROFILE (specialty, duty time, salary, leave status)
CREATE TABLE IF NOT EXISTS doctors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  specialty VARCHAR(120),
  duty_time VARCHAR(120),       -- e.g. "Mon-Fri 9am-5pm"
  salary_status ENUM('pending','credited') DEFAULT 'pending',
  salary_amount DECIMAL(10,2) DEFAULT 0,
  on_leave BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- PATIENT PROFILE
CREATE TABLE IF NOT EXISTS patients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  disease VARCHAR(255),
  ward_number VARCHAR(30),
  doctor_id INT,                -- assigned doctor (users.id with role doctor)
  medicines TEXT,               -- prescription + schedule (free text)
  discharge_date DATE,
  admitted BOOLEAN DEFAULT TRUE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE SET NULL
);

-- APPOINTMENTS (patient requested input about disease)
CREATE TABLE IF NOT EXISTS appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT,
  disease_note TEXT,
  status ENUM('requested','scheduled','done') DEFAULT 'requested',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE SET NULL
);

-- BILLS
CREATE TABLE IF NOT EXISTS bills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  description TEXT,
  status ENUM('pending','paid') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
);

-- COMPLAINTS (from patients/doctors about light/fan/bed/machines/etc)
CREATE TABLE IF NOT EXISTS complaints (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  category VARCHAR(60),         -- light, fan, bed, machine, other
  message TEXT NOT NULL,
  status ENUM('open','resolved') DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- LEAVE REQUESTS (doctor -> admin)
CREATE TABLE IF NOT EXISTS leave_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  doctor_id INT NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  reason TEXT,
  status ENUM('pending','accepted','rejected') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE CASCADE
);

-- EMERGENCY MESSAGES (patient->admin, admin->ambulance)
CREATE TABLE IF NOT EXISTS emergency_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  from_user_id INT NOT NULL,
  to_role ENUM('admin','ambulance') NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- HOSPITAL STATE (single row - beds)
CREATE TABLE IF NOT EXISTS hospital_state (
  id INT PRIMARY KEY DEFAULT 1,
  total_beds INT NOT NULL DEFAULT 100,
  available_beds INT NOT NULL DEFAULT 100
);
INSERT IGNORE INTO hospital_state (id, total_beds, available_beds) VALUES (1, 100, 100);
