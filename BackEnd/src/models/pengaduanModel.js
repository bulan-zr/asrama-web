const db = require('./db');

const insertPengaduan = (data, callback) => {
  const statusPengaduan = data.status || 'MENUNGGU';

  const q = `
    INSERT INTO pengaduan_fasilitas (
      nim, deskripsi_pengaduan, status, id_fasilitas, id_admin
    ) VALUES (?, ?, ?, ?, ?)
  `;
  db.query(
    q,
    [
      data.nim,
      data.deskripsi_pengaduan,
      statusPengaduan,
      data.id_fasilitas,
      data.id_admin || null
    ],
    callback
  );
};

const getAllPengaduan = (callback) => {
  const q = `
    SELECT pf.id_pengaduan, pf.nim, m.nama AS nama_mahasiswa,
           pf.id_fasilitas, f.nama_fasilitas, f.status_kondisi, f.id_kamar,
           pf.deskripsi_pengaduan, pf.waktu_lapor, pf.status,
           pf.id_admin, a.nama AS nama_admin
    FROM pengaduan_fasilitas pf
    JOIN mahasiswa m ON pf.nim = m.nim
    JOIN fasilitas f ON pf.id_fasilitas = f.id_fasilitas
    LEFT JOIN admin a ON pf.id_admin = a.id_admin
    ORDER BY pf.id_pengaduan DESC
  `;
  db.query(q, callback);
};

const getPengaduanById = (id, callback) => {
  const q = `
    SELECT pf.id_pengaduan, pf.nim, m.nama AS nama_mahasiswa,
           pf.id_fasilitas, f.nama_fasilitas, f.status_kondisi, f.id_kamar,
           pf.deskripsi_pengaduan, pf.waktu_lapor, pf.status,
           pf.id_admin, a.nama AS nama_admin
    FROM pengaduan_fasilitas pf
    JOIN mahasiswa m ON pf.nim = m.nim
    JOIN fasilitas f ON pf.id_fasilitas = f.id_fasilitas
    LEFT JOIN admin a ON pf.id_admin = a.id_admin
    WHERE pf.id_pengaduan = ?
  `;
  db.query(q, [id], callback);
};

const updatePengaduan = (id, data, callback) => {
  const q = `
    UPDATE pengaduan_fasilitas
    SET deskripsi_pengaduan = ?, status = ?, id_fasilitas = ?, id_admin = ?
    WHERE id_pengaduan = ?
  `;
  db.query(
    q,
    [
      data.deskripsi_pengaduan,
      data.status,
      data.id_fasilitas,
      data.id_admin || null,
      id
    ],
    callback
  );
};

const deletePengaduan = (id, callback) => {
  const q = `DELETE FROM pengaduan_fasilitas WHERE id_pengaduan = ?`;
  db.query(q, [id], callback);
};

module.exports = {
  insertPengaduan,
  getAllPengaduan,
  getPengaduanById,
  updatePengaduan,
  deletePengaduan
};