const PetugasPengaduan = require("../models/petugasPengaduanModel");

const storePetugasPengaduan = (req, res) => {
  const { id_pengaduan, id_petugas, waktu_ditugaskan } = req.body;

  if (!id_pengaduan || !id_petugas) {
    return res.status(400).json({
      message: "id_pengaduan dan id_petugas wajib diisi"
    });
  }

  PetugasPengaduan.insertPetugasPengaduan(
    { id_pengaduan, id_petugas, waktu_ditugaskan },
    (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        message: "Petugas berhasil ditugaskan ke pengaduan"
      });
    }
  );
};

const indexPetugasPengaduan = (req, res) => {
  PetugasPengaduan.getAllPetugasPengaduan((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data penugasan petugas" });
    }
    res.json({ success: true, data: results });
  });
};

const showByPengaduan = (req, res) => {
  const { id_pengaduan } = req.params;
  PetugasPengaduan.getByPengaduanId(id_pengaduan, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(200).json({ success: true, data: results });
  });
};

const updatePetugasPengaduan = (req, res) => {
  const { id_pengaduan, id_petugas } = req.params;
  const { waktu_ditugaskan } = req.body;

  PetugasPengaduan.updatePetugasPengaduan(
    id_pengaduan,
    id_petugas,
    { waktu_ditugaskan },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Data penugasan tidak ditemukan" });
      }
      res.status(200).json({ message: "Waktu penugasan berhasil diperbarui" });
    }
  );
};

const destroyPetugasPengaduan = (req, res) => {
  const { id_pengaduan, id_petugas } = req.params;
  PetugasPengaduan.deletePetugasPengaduan(id_pengaduan, id_petugas, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Data penugasan tidak ditemukan" });
    }
    res.status(200).json({ message: "Penugasan petugas berhasil dihapus" });
  });
};

module.exports = {
  storePetugasPengaduan,
  indexPetugasPengaduan,
  showByPengaduan,
  updatePetugasPengaduan,
  destroyPetugasPengaduan
};