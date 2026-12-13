const Petugas = require("../models/petugasModel");

const storePetugas = (req, res) => {
  const {
    nama,
    password,
    jenis_kelamin,
    alamat,
    tipe_petugas,
    status_petugas,
    no_hp,
    email
  } = req.body;

  if (!nama || !tipe_petugas || !password || !email) {
    return res.status(400).json({
      message: "Nama, tipe_petugas, email, dan password wajib diisi"
    });
  }

  Petugas.insertPetugas(
    { nama, password, jenis_kelamin, alamat, tipe_petugas, status_petugas, no_hp, email },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        message: "Petugas berhasil ditambahkan",
        id_petugas: result.insertId
      });
    }
  );
};

const indexPetugas = (req, res) => {
  Petugas.getAllPetugas((err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, data: results });
  });
};

const showPetugas = (req, res) => {
  const { id } = req.params;
  Petugas.getPetugasById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Petugas tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updatePetugas = (req, res) => {
  const { id } = req.params;
  Petugas.updatePetugas(id, req.body, (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Petugas tidak ditemukan" });
    }
    res.status(200).json({ message: "Data petugas berhasil diperbarui" });
  });
};

const destroyPetugas = (req, res) => {
  const { id } = req.params;
  Petugas.deletePetugas(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Petugas tidak ditemukan atau sudah NONAKTIF" });
    }
    res.status(200).json({ message: "Status petugas diubah menjadi NONAKTIF" });
  });
};

module.exports = {
  storePetugas,
  indexPetugas,
  showPetugas,
  updatePetugas,
  destroyPetugas
};