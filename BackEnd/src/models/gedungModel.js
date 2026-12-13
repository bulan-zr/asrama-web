const db = require('./db');

const insertGedung = (data, callback) => {
  const q = `
    INSERT INTO gedung (
      kapasitas_kamar, kategori_gedung, kode_gedung, alamat, id_admin, tarif
    ) VALUES (?, ?, ?, ?, ?, ?)
  `;
  db.query(
    q,
    [
      data.kapasitas_kamar,
      data.kategori_gedung,
      data.kode_gedung,
      data.alamat,
      data.id_admin,
      data.tarif
    ],
    callback
  );
};

const getAllGedung = (callback) => {
  const q = `
    SELECT id_gedung, kapasitas_kamar, kategori_gedung, kode_gedung, alamat, id_admin, tarif, created_at
    FROM gedung
    ORDER BY id_gedung DESC
  `;
  db.query(q, callback);
};

const getGedungById = (id, callback) => {
  const q = `
    SELECT id_gedung, kapasitas_kamar, kategori_gedung, kode_gedung, alamat, id_admin, tarif, created_at
    FROM gedung
    WHERE id_gedung = ?
  `;
  db.query(q, [id], callback);
};

const updateGedung = (id, data, callback) => {
  const q = `
    UPDATE gedung
    SET kapasitas_kamar = ?, kategori_gedung = ?, kode_gedung = ?, alamat = ?, id_admin = ?, tarif = ?
    WHERE id_gedung = ?
  `;
  db.query(
    q,
    [
      data.kapasitas_kamar,
      data.kategori_gedung,
      data.kode_gedung,
      data.alamat,
      data.id_admin,
      data.tarif,
      id
    ],
    callback
  );
};

const deleteGedung = (id, callback) => {
  const q = `DELETE FROM gedung WHERE id_gedung = ?`;
  db.query(q, [id], callback);
};

module.exports = {
  insertGedung,
  getAllGedung,
  getGedungById,
  updateGedung,
  deleteGedung
};