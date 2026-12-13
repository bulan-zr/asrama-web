const Fasilitas = require("../models/fasilitasModel");

const storeFasilitas = (req, res) => {
  const { nama_fasilitas, status_kondisi, status_aktif, id_kamar } = req.body;

  if (!nama_fasilitas || !id_kamar) {
    return res.status(400).json({
      message: "nama_fasilitas dan id_kamar wajib diisi"
    });
  }

  Fasilitas.insertFasilitas(
    { nama_fasilitas, status_kondisi, status_aktif, id_kamar },
    (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        message: "Fasilitas berhasil ditambahkan",
        id_fasilitas: result.insertId
      });
    }
  );
};

const indexFasilitas = (req, res) => {
  Fasilitas.getAllFasilitas((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data fasilitas" });
    }
    res.json({ success: true, data: results });
  });
};

const showFasilitas = (req, res) => {
  const { id } = req.params;
  Fasilitas.getFasilitasById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Fasilitas tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updateFasilitas = (req, res) => {
  const { id } = req.params;
  const { nama_fasilitas, status_kondisi, status_aktif, id_kamar } = req.body;

  if (!nama_fasilitas || !id_kamar) {
    return res.status(400).json({
      message: "nama_fasilitas dan id_kamar wajib diisi"
    });
  }

  Fasilitas.updateFasilitas(
    id,
    { nama_fasilitas, status_kondisi, status_aktif, id_kamar },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Fasilitas tidak ditemukan atau sudah DIAFKIRKAN" });
      }
      res.status(200).json({ message: "Data fasilitas berhasil diperbarui" });
    }
  );
};

const destroyFasilitas = (req, res) => {
  const { id } = req.params;
  Fasilitas.deleteFasilitas(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Fasilitas tidak ditemukan atau sudah DIAFKIRKAN" });
    }
    res.status(200).json({ message: "Fasilitas berhasil diafkirkan (soft delete)" });
  });
};

module.exports = {
  storeFasilitas,
  indexFasilitas,
  showFasilitas,
  updateFasilitas,
  destroyFasilitas
};