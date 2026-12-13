const db = require('./db');
const bcrypt = require('bcryptjs');

const insertMahasiswa = (data, callback) => {
  if (!data.password) return callback(new Error('Password kosong'));
  const hashed = bcrypt.hashSync(data.password, 10);
  const statusPenghuni = data.status_penghuni || 'AKTIF';

  const q = `
    INSERT INTO mahasiswa (
      nim, nama, password, tanggal_lahir, jenis_kelamin, tahun_masuk,
      alamat, no_hp, email, status_penghuni, nama_wali, no_hp_wali
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    data.nim,
    data.nama,
    hashed,
    data.tanggal_lahir,
    data.jenis_kelamin,
    data.tahun_masuk,
    data.alamat,
    data.no_hp,
    data.email,
    statusPenghuni,
    data.nama_wali,
    data.no_hp_wali
  ];
  db.query(q, params, callback);
};

// Ambil mahasiswa aktif (kalau mau tampilkan semua termasuk KELUAR, hapus filter WHERE status_penghuni = 'AKTIF')
const getAllMahasiswa = (callback) => {
  const q = `
    SELECT nim, nama, tanggal_lahir, jenis_kelamin, tahun_masuk,
           alamat, no_hp, email, status_penghuni, nama_wali, no_hp_wali, created_at
    FROM mahasiswa
    ORDER BY created_at DESC
  `;
  db.query(q, callback);
};

const getMahasiswaByNim = (nim, callback) => {
  const q = `
    SELECT nim, nama, tanggal_lahir, jenis_kelamin, tahun_masuk,
           alamat, no_hp, email, status_penghuni, nama_wali, no_hp_wali, created_at
    FROM mahasiswa
    WHERE nim = ?
  `;
  db.query(q, [nim], callback);
};

const getMahasiswaByEmail = (email, callback) => {
  const q = `
    SELECT nim, nama, password, tanggal_lahir, jenis_kelamin, tahun_masuk,
           alamat, no_hp, email, status_penghuni, nama_wali, no_hp_wali
    FROM mahasiswa
    WHERE email = ? AND status_penghuni = 'AKTIF'
  `;
  db.query(q, [email], callback);
};

const updateMahasiswa = (nim, data, callback) => {
  const statusPenghuni = data.status_penghuni || 'AKTIF';

  const q = `
    UPDATE mahasiswa
    SET nama = ?, tanggal_lahir = ?, jenis_kelamin = ?, tahun_masuk = ?,
        alamat = ?, no_hp = ?, email = ?, status_penghuni = ?,
        nama_wali = ?, no_hp_wali = ?
    WHERE nim = ?
  `;
  const params = [
    data.nama,
    data.tanggal_lahir,
    data.jenis_kelamin,
    data.tahun_masuk,
    data.alamat,
    data.no_hp,
    data.email,
    statusPenghuni,
    data.nama_wali,
    data.no_hp_wali,
    nim
  ];
  db.query(q, params, callback);
};

// Soft delete: ubah status_penghuni menjadi 'KELUAR' tanpa menghapus baris
const deleteMahasiswa = (nim, callback) => {
  const q = `
    UPDATE mahasiswa
    SET status_penghuni = 'KELUAR'
    WHERE nim = ? AND status_penghuni = 'AKTIF'
  `;
  db.query(q, [nim], callback);
};

module.exports = {
  insertMahasiswa,
  getAllMahasiswa,
  getMahasiswaByNim,
  getMahasiswaByEmail,
  updateMahasiswa,
  deleteMahasiswa
};