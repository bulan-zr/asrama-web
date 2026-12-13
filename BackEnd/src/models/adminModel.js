const db = require("./db");
const bcrypt = require("bcryptjs");

const insertAdmin = (data, callback) => {
  if (!data.password) return callback(new Error("Password kosong"));
  const hashed = bcrypt.hashSync(data.password, 10);
  const statusAdmin = data.status_admin || "AKTIF";
  const jabatanAdmin =
    String(data.jabatan_admin || "ADMIN").toUpperCase() === "SUPER_ADMIN"
      ? "SUPER_ADMIN"
      : "ADMIN";

  const q = `
    INSERT INTO admin (nama, password, jenis_kelamin, alamat, email, no_hp, status_admin, jabatan_admin)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    q,
    [
      data.nama,
      hashed,
      data.jenis_kelamin,
      data.alamat,
      data.email,
      data.no_hp,
      statusAdmin,
      jabatanAdmin,
    ],
    callback
  );
};

// Mengambil semua admin (AKTIF & NONAKTIF) agar bisa dikelola / diaktifkan kembali
const getAllAdmin = (callback) => {
  const q = `
    SELECT id_admin, nama, jenis_kelamin, alamat, email, no_hp, status_admin, jabatan_admin, created_at
    FROM admin
    ORDER BY id_admin ASC
  `;
  db.query(q, callback);
};

const getAdminById = (id, callback) => {
  const q = `
    SELECT id_admin, nama, jenis_kelamin, alamat, email, no_hp, status_admin, jabatan_admin, created_at
    FROM admin
    WHERE id_admin = ?
  `;
  db.query(q, [id], callback);
};

const getAdminByEmail = (email, callback) => {
  const q = `
    SELECT id_admin, nama, password, jenis_kelamin, alamat, email, no_hp, status_admin, jabatan_admin
    FROM admin
    WHERE email = ? AND status_admin = 'AKTIF'
  `;
  db.query(q, [email], callback);
};

const updateAdmin = (id, data, callback) => {
  const statusAdmin = data.status_admin || "AKTIF";
  const jabatanAdmin =
    String(data.jabatan_admin || "ADMIN").toUpperCase() === "SUPER_ADMIN"
      ? "SUPER_ADMIN"
      : "ADMIN";

  const q = `
    UPDATE admin
    SET nama = ?, jenis_kelamin = ?, alamat = ?, email = ?, no_hp = ?, status_admin = ?, jabatan_admin = ?
    WHERE id_admin = ?
  `;
  db.query(
    q,
    [
      data.nama,
      data.jenis_kelamin,
      data.alamat,
      data.email,
      data.no_hp,
      statusAdmin,
      jabatanAdmin,
      id,
    ],
    callback
  );
};

// Soft delete: ubah status_admin menjadi 'NONAKTIF'
const deleteAdmin = (id, callback) => {
  const q = `
    UPDATE admin
    SET status_admin = 'NONAKTIF'
    WHERE id_admin = ?
  `;
  db.query(q, [id], callback);
};

module.exports = {
  insertAdmin,
  getAllAdmin,
  getAdminById,
  getAdminByEmail,
  updateAdmin,
  deleteAdmin,
};