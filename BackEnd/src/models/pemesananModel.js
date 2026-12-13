const db = require('./db');

const checkKamarAndMahasiswa = (idKamar, nim, callback) => {
  const qKamar = `SELECT id_kamar, status_kamar FROM kamar WHERE id_kamar = ?`;
  db.query(qKamar, [idKamar], (errKamar, kamarRows) => {
    if (errKamar) return callback(errKamar);
    if (kamarRows.length === 0) return callback(null, { error: 'Kamar tidak ditemukan' });
    if (kamarRows[0].status_kamar !== 'KOSONG') {
      return callback(null, { error: `Kamar sedang tidak tersedia (status: ${kamarRows[0].status_kamar})` });
    }

    const qMhs = `SELECT nim, status_penghuni FROM mahasiswa WHERE nim = ?`;
    db.query(qMhs, [nim], (errMhs, mhsRows) => {
      if (errMhs) return callback(errMhs);
      if (mhsRows.length === 0) return callback(null, { error: 'Mahasiswa tidak ditemukan' });
      if (mhsRows[0].status_penghuni !== 'AKTIF') {
        return callback(null, { error: 'Mahasiswa sudah berstatus KELUAR' });
      }

      callback(null, { ok: true });
    });
  });
};

const insertPemesanan = (data, callback) => {
  const statusPemesanan = data.status_pemesanan || 'TERJADWAL';
  const q = `
    INSERT INTO pemesanan (
      id_kamar, status_pemesanan, batas_waktu_bayar, nim, id_admin, tanggal_mulai, tanggal_selesai
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    q,
    [
      data.id_kamar,
      statusPemesanan,
      data.batas_waktu_bayar,
      data.nim,
      data.id_admin || null,
      data.tanggal_mulai,
      data.tanggal_selesai
    ],
    (err, result) => {
      if (err) return callback(err);

      // Ubah status kamar menjadi TERISI agar tidak dipesan ganda
      const qUpdateKamar = `UPDATE kamar SET status_kamar = 'TERISI' WHERE id_kamar = ?`;
      db.query(qUpdateKamar, [data.id_kamar], (errKamar) => {
        if (errKamar) return callback(errKamar);
        callback(null, result);
      });
    }
  );
};

const getAllPemesanan = (callback) => {
  const q = `
    SELECT p.id_pemesanan, p.id_kamar, k.no_kamar, g.kode_gedung, g.tarif,
           p.nim, m.nama AS nama_mahasiswa, p.id_admin, a.nama AS nama_admin,
           p.status_pemesanan, p.waktu_pemesanan, p.batas_waktu_bayar,
           p.tanggal_mulai, p.tanggal_selesai
    FROM pemesanan p
    JOIN kamar k ON p.id_kamar = k.id_kamar
    JOIN gedung g ON k.id_gedung = g.id_gedung
    JOIN mahasiswa m ON p.nim = m.nim
    LEFT JOIN admin a ON p.id_admin = a.id_admin
    ORDER BY p.id_pemesanan DESC
  `;
  db.query(q, callback);
};

const getPemesananById = (id, callback) => {
  const q = `
    SELECT p.id_pemesanan, p.id_kamar, k.no_kamar, g.kode_gedung, g.tarif,
           p.nim, m.nama AS nama_mahasiswa, p.id_admin, a.nama AS nama_admin,
           p.status_pemesanan, p.waktu_pemesanan, p.batas_waktu_bayar,
           p.tanggal_mulai, p.tanggal_selesai
    FROM pemesanan p
    JOIN kamar k ON p.id_kamar = k.id_kamar
    JOIN gedung g ON k.id_gedung = g.id_gedung
    JOIN mahasiswa m ON p.nim = m.nim
    LEFT JOIN admin a ON p.id_admin = a.id_admin
    WHERE p.id_pemesanan = ?
  `;
  db.query(q, [id], callback);
};

const updatePemesanan = (id, data, callback) => {
  const q = `
    UPDATE pemesanan
    SET status_pemesanan = ?, batas_waktu_bayar = ?, id_admin = ?,
        tanggal_mulai = ?, tanggal_selesai = ?
    WHERE id_pemesanan = ?
  `;
  db.query(
    q,
    [
      data.status_pemesanan,
      data.batas_waktu_bayar,
      data.id_admin || null,
      data.tanggal_mulai,
      data.tanggal_selesai,
      id
    ],
    (err, result) => {
      if (err) return callback(err);
      if (result.affectedRows === 0) return callback(null, result);

      // Sinkronkan status kamar jika pemesanan DIBATALKAN atau SELESAI
      if (data.status_pemesanan === 'DIBATALKAN' || data.status_pemesanan === 'SELESAI') {
        const qKamarKosong = `
          UPDATE kamar
          SET status_kamar = 'KOSONG'
          WHERE id_kamar = (SELECT id_kamar FROM pemesanan WHERE id_pemesanan = ?)
        `;
        return db.query(qKamarKosong, [id], (errKamar) => {
          if (errKamar) return callback(errKamar);
          callback(null, result);
        });
      }

      callback(null, result);
    }
  );
};

// Pembatalan (soft delete): ubah status_pemesanan menjadi 'DIBATALKAN' & kosongkan kamar
const cancelPemesanan = (id, callback) => {
  const qSelect = `SELECT id_kamar, status_pemesanan FROM pemesanan WHERE id_pemesanan = ?`;
  db.query(qSelect, [id], (err, rows) => {
    if (err) return callback(err);
    if (rows.length === 0) return callback(null, { affectedRows: 0 });
    if (rows[0].status_pemesanan === 'DIBATALKAN') {
      return callback(null, { alreadyCancelled: true });
    }

    const idKamar = rows[0].id_kamar;
    const qCancel = `UPDATE pemesanan SET status_pemesanan = 'DIBATALKAN' WHERE id_pemesanan = ?`;
    db.query(qCancel, [id], (errCancel, result) => {
      if (errCancel) return callback(errCancel);

      const qKamar = `UPDATE kamar SET status_kamar = 'KOSONG' WHERE id_kamar = ?`;
      db.query(qKamar, [idKamar], (errKamar) => {
        if (errKamar) return callback(errKamar);
        callback(null, result);
      });
    });
  });
};

module.exports = {
  checkKamarAndMahasiswa,
  insertPemesanan,
  getAllPemesanan,
  getPemesananById,
  updatePemesanan,
  cancelPemesanan
};