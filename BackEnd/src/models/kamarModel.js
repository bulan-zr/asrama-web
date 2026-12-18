const db = require('./db');

const getGedungById = (idGedung, callback) => {
  const q = `SELECT id_gedung, kapasitas_kamar FROM gedung WHERE id_gedung = ?`;
  db.query(q, [idGedung], callback);
};

const countKamarByGedung = (idGedung, callback) => {
  const q = `SELECT COUNT(*) AS total FROM kamar WHERE id_gedung = ?`;
  db.query(q, [idGedung], callback);
};

const insertKamar = (data, callback) => {
  const statusKamar = data.status_kamar || 'KOSONG';
  const q = `
    INSERT INTO kamar (no_kamar, status_kamar, id_gedung, deskripsi)
    VALUES (?, ?, ?, ?)
  `;
  db.query(
    q,
    [data.no_kamar, statusKamar, data.id_gedung, data.deskripsi || null],
    callback
  );
};

const updateStatusKamar = (idKamar, statusKamar, callback) => {
  const q = `UPDATE kamar SET status_kamar = ? WHERE id_kamar = ?`;
  db.query(q, [statusKamar, idKamar], callback);
};

const getAllKamar = (callback) => {
  const q = `
    SELECT k.id_kamar, k.no_kamar, k.status_kamar, k.id_gedung,
           g.kode_gedung, g.kategori_gedung, g.tarif, k.deskripsi, k.created_at
    FROM kamar k
    JOIN gedung g ON k.id_gedung = g.id_gedung
    ORDER BY k.id_kamar DESC
  `;
  db.query(q, callback);
};

const getKamarById = (id, callback) => {
  const q = `
    SELECT k.id_kamar, k.no_kamar, k.status_kamar, k.id_gedung,
           g.kode_gedung, g.kategori_gedung, g.tarif, k.deskripsi, k.created_at
    FROM kamar k
    JOIN gedung g ON k.id_gedung = g.id_gedung
    WHERE k.id_kamar = ?
  `;
  db.query(q, [id], callback);
};

const updateKamar = (id, data, callback) => {
  const statusKamar = data.status_kamar || 'KOSONG';
  const q = `
    UPDATE kamar
    SET no_kamar = ?, status_kamar = ?, id_gedung = ?, deskripsi = ?
    WHERE id_kamar = ?
  `;
  db.query(
    q,
    [data.no_kamar, statusKamar, data.id_gedung, data.deskripsi || null, id],
    callback
  );
};

const deleteKamar = (id, callback) => {
  const q = `DELETE FROM kamar WHERE id_kamar = ?`;
  db.query(q, [id], callback);
};

module.exports = {
  getGedungById,
  countKamarByGedung,
  insertKamar,
  getAllKamar,
  updateStatusKamar,
  getKamarById,
  updateKamar,
  deleteKamar
};