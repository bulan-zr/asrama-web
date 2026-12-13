const db = require('./db');
const bcrypt = require('bcryptjs');

const insertPetugas = (data, callback) => {
  if (!data.password) return callback(new Error('Password kosong'));
  const hashed = bcrypt.hashSync(data.password, 10);
  const statusPetugas = data.status_petugas || 'TERSEDIA';

  const q = `
    INSERT INTO petugas (
      nama, password, jenis_kelamin, alamat, tipe_petugas, status_petugas, no_hp, email
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    q,
    [
      data.nama,
      hashed,
      data.jenis_kelamin,
      data.alamat,
      data.tipe_petugas,
      statusPetugas,
      data.no_hp,
      data.email
    ],
    callback
  );
};

// Mengambil petugas yang masih aktif bekerja (bukan 'NONAKTIF')
const getAllPetugas = (callback) => {
  const q = `
    SELECT id_petugas, nama, jenis_kelamin, alamat, tipe_petugas,
           status_petugas, no_hp, email, created_at
    FROM petugas
    ORDER BY id_petugas DESC
  `;
  db.query(q, callback);
};

const getPetugasById = (id, callback) => {
  const q = `
    SELECT id_petugas, nama, jenis_kelamin, alamat, tipe_petugas, status_petugas, no_hp, email, created_at
    FROM petugas
    WHERE id_petugas = ? AND status_petugas != 'NONAKTIF'
  `;
  db.query(q, [id], callback);
};

const getPetugasByEmail = (email, callback) => {
  const q = `
    SELECT id_petugas, nama, password, jenis_kelamin, alamat, tipe_petugas, status_petugas, no_hp, email
    FROM petugas
    WHERE email = ? AND status_petugas != 'NONAKTIF'
  `;
  db.query(q, [email], callback);
};

const updatePetugas = (id, data, callback) => {
  const statusPetugas = data.status_petugas || data.status || "TERSEDIA";

  const q = `
    UPDATE petugas
    SET
      nama = COALESCE(?, nama),
      email = COALESCE(?, email),
      no_hp = COALESCE(?, no_hp),
      jenis_kelamin = COALESCE(?, jenis_kelamin),
      tipe_petugas = COALESCE(?, tipe_petugas),
      alamat = COALESCE(?, alamat),
      status_petugas = ?
    WHERE id_petugas = ?
  `;

  const params = [
    data.nama ?? null,
    data.email ?? null,
    data.no_hp ?? null,
    data.jenis_kelamin ?? null,
    data.tipe_petugas ?? null,
    data.alamat ?? null,
    statusPetugas,
    id,
  ];

  db.query(q, params, callback);
};

// Soft delete: ubah status_petugas menjadi 'NONAKTIF' tanpa menghapus baris
const deletePetugas = (id, callback) => {
  const q = `
    UPDATE petugas
    SET status_petugas = 'NONAKTIF'
    WHERE id_petugas = ? AND status_petugas != 'NONAKTIF'
  `;
  db.query(q, [id], callback);
};

module.exports = {
  insertPetugas,
  getAllPetugas,
  getPetugasById,
  getPetugasByEmail,
  updatePetugas,
  deletePetugas
};