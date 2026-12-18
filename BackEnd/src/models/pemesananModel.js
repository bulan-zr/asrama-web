const db = require('./db');

const MAX_SEMESTER = 4;

const hitungSemester = (tahunMasuk) => {
  if (!tahunMasuk) return null;
  const match = String(tahunMasuk).trim().match(/^(\d{4})/);
  const thn = match ? Number(match[1]) : new Date(tahunMasuk).getFullYear();
  if (!thn || Number.isNaN(thn)) return null;

  const now = new Date();
  const selisihBulan = (now.getFullYear() - thn) * 12 + (now.getMonth() + 1);
  return Math.max(1, Math.ceil(selisihBulan / 6));
};

const checkKamarAndMahasiswa = (idKamar, nim, callback) => {
  const qKamar = `SELECT id_kamar, status_kamar FROM kamar WHERE id_kamar = ?`;
  db.query(qKamar, [idKamar], (errKamar, kamarRows) => {
    if (errKamar) return callback(errKamar);
    if (kamarRows.length === 0) return callback(null, { error: 'Kamar tidak ditemukan' });
    if (kamarRows[0].status_kamar !== 'KOSONG') {
      return callback(null, {
        error: `Kamar sedang tidak tersedia (status: ${kamarRows[0].status_kamar})`
      });
    }

    const qMhs = `SELECT nim, status_penghuni, tahun_masuk FROM mahasiswa WHERE nim = ?`;
    db.query(qMhs, [nim], (errMhs, mhsRows) => {
      if (errMhs) return callback(errMhs);
      if (mhsRows.length === 0) return callback(null, { error: 'Mahasiswa tidak ditemukan' });
      if (mhsRows[0].status_penghuni !== 'AKTIF') {
        return callback(null, { error: 'Mahasiswa sudah berstatus KELUAR' });
      }

      const semester = hitungSemester(mhsRows[0].tahun_masuk);
      if (semester !== null && semester > MAX_SEMESTER) {
        return callback(null, {
          error: `Pemesanan ditolak: mahasiswa semester ${semester} (maksimal semester ${MAX_SEMESTER})`
        });
      }

      // Cegah pemesanan ganda pada kamar yang masih TERJADWAL / AKTIF
      const qDup = `
        SELECT id_pemesanan
        FROM pemesanan
        WHERE id_kamar = ? AND status_pemesanan IN ('TERJADWAL', 'AKTIF')
        LIMIT 1
      `;
      db.query(qDup, [idKamar], (errDup, dupRows) => {
        if (errDup) return callback(errDup);
        if (dupRows.length > 0) {
          return callback(null, { error: 'Kamar sudah memiliki pemesanan aktif/terjadwal' });
        }

        callback(null, {
          ok: true,
          tahun_masuk: mhsRows[0].tahun_masuk,
          semester
        });
      });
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

      // Kamar baru menjadi TERISI jika pemesanan langsung AKTIF
      if (statusPemesanan === 'AKTIF') {
        const qUpdateKamar = `UPDATE kamar SET status_kamar = 'TERISI' WHERE id_kamar = ?`;
        return db.query(qUpdateKamar, [data.id_kamar], (errKamar) => {
          if (errKamar) return callback(errKamar);
          callback(null, result);
        });
      }

      callback(null, result);
    }
  );
};

const getAllPemesanan = (callback) => {
  const q = `
    SELECT p.id_pemesanan, p.id_kamar, k.no_kamar, g.kode_gedung, g.tarif,
           p.nim, m.nama AS nama_mahasiswa, m.tahun_masuk, p.id_admin, a.nama AS nama_admin,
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
           p.nim, m.nama AS nama_mahasiswa, m.tahun_masuk, p.id_admin, a.nama AS nama_admin,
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

      if (data.status_pemesanan === 'AKTIF') {
        const qKamarTerisi = `
          UPDATE kamar
          SET status_kamar = 'TERISI'
          WHERE id_kamar = (SELECT id_kamar FROM pemesanan WHERE id_pemesanan = ?)
        `;
        return db.query(qKamarTerisi, [id], (errKamar) => {
          if (errKamar) return callback(errKamar);
          callback(null, result);
        });
      }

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