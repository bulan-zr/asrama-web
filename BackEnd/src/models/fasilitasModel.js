const db = require('./db');

const insertFasilitas = (data, callback) => {
  const statusKondisi = data.status_kondisi || 'BAIK';
  const statusAktif = data.status_aktif || 'AKTIF';

  const q = `
    INSERT INTO fasilitas (nama_fasilitas, status_kondisi, status_aktif, id_kamar)
    VALUES (?, ?, ?, ?)
  `;
  db.query(
    q,
    [data.nama_fasilitas, statusKondisi, statusAktif, data.id_kamar],
    callback
  );
};

const getAllFasilitas = (callback) => {
  const q = `
    SELECT f.id_fasilitas, f.nama_fasilitas, f.status_kondisi, f.status_aktif,
           f.id_kamar, k.no_kamar, k.id_gedung, f.created_at
    FROM fasilitas f
    JOIN kamar k ON f.id_kamar = k.id_kamar
    WHERE f.status_aktif = 'AKTIF'
    ORDER BY f.id_fasilitas DESC
  `;
  db.query(q, callback);
};

const getFasilitasById = (id, callback) => {
  const q = `
    SELECT f.id_fasilitas, f.nama_fasilitas, f.status_kondisi, f.status_aktif,
           f.id_kamar, k.no_kamar, k.id_gedung, f.created_at
    FROM fasilitas f
    JOIN kamar k ON f.id_kamar = k.id_kamar
    WHERE f.id_fasilitas = ? AND f.status_aktif = 'AKTIF'
  `;
  db.query(q, [id], callback);
};

const updateFasilitas = (id, data, callback) => {
  const statusKondisi = data.status_kondisi || 'BAIK';
  const statusAktif = data.status_aktif || 'AKTIF';

  const q = `
    UPDATE fasilitas
    SET nama_fasilitas = ?, status_kondisi = ?, status_aktif = ?, id_kamar = ?
    WHERE id_fasilitas = ? AND status_aktif = 'AKTIF'
  `;
  db.query(
    q,
    [data.nama_fasilitas, statusKondisi, statusAktif, data.id_kamar, id],
    callback
  );
};

// Soft delete: ubah status_aktif menjadi 'DIAFKIRKAN'
const deleteFasilitas = (id, callback) => {
  const q = `
    UPDATE fasilitas
    SET status_aktif = 'DIAFKIRKAN'
    WHERE id_fasilitas = ? AND status_aktif = 'AKTIF'
  `;
  db.query(q, [id], callback);
};

module.exports = {
  insertFasilitas,
  getAllFasilitas,
  getFasilitasById,
  updateFasilitas,
  deleteFasilitas
};