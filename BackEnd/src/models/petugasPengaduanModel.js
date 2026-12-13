const db = require('./db');

const insertPetugasPengaduan = (data, callback) => {
  const waktu = data.waktu_ditugaskan || new Date();
  const q = `
    INSERT INTO petugas_pengaduan (id_pengaduan, id_petugas, waktu_ditugaskan)
    VALUES (?, ?, ?)
  `;
  db.query(q, [data.id_pengaduan, data.id_petugas, waktu], callback);
};

const getAllPetugasPengaduan = (callback) => {
  const q = `
    SELECT pp.id_pengaduan, pf.deskripsi_pengaduan, pf.status AS status_pengaduan,
           pp.id_petugas, p.nama AS nama_petugas, p.tipe_petugas, p.status_petugas,
           pp.waktu_ditugaskan
    FROM petugas_pengaduan pp
    JOIN pengaduan_fasilitas pf ON pp.id_pengaduan = pf.id_pengaduan
    JOIN petugas p ON pp.id_petugas = p.id_petugas
    ORDER BY pp.waktu_ditugaskan DESC
  `;
  db.query(q, callback);
};

// Ambil semua petugas yang ditugaskan pada satu id_pengaduan
const getByPengaduanId = (idPengaduan, callback) => {
  const q = `
    SELECT pp.id_pengaduan, pp.id_petugas, p.nama AS nama_petugas,
           p.tipe_petugas, p.status_petugas, p.no_hp, pp.waktu_ditugaskan
    FROM petugas_pengaduan pp
    JOIN petugas p ON pp.id_petugas = p.id_petugas
    WHERE pp.id_pengaduan = ?
    ORDER BY pp.waktu_ditugaskan ASC
  `;
  db.query(q, [idPengaduan], callback);
};

const updatePetugasPengaduan = (idPengaduan, idPetugas, data, callback) => {
  const waktu = data.waktu_ditugaskan || new Date();
  const q = `
    UPDATE petugas_pengaduan
    SET waktu_ditugaskan = ?
    WHERE id_pengaduan = ? AND id_petugas = ?
  `;
  db.query(q, [waktu, idPengaduan, idPetugas], callback);
};

const deletePetugasPengaduan = (idPengaduan, idPetugas, callback) => {
  const q = `
    DELETE FROM petugas_pengaduan
    WHERE id_pengaduan = ? AND id_petugas = ?
  `;
  db.query(q, [idPengaduan, idPetugas], callback);
};

module.exports = {
  insertPetugasPengaduan,
  getAllPetugasPengaduan,
  getByPengaduanId,
  updatePetugasPengaduan,
  deletePetugasPengaduan
};