const Pengaduan = require("../models/pengaduanModel");

const storePengaduan = (req, res) => {
  const { nim, deskripsi_pengaduan, status, id_fasilitas, id_admin } = req.body;

  if (!nim || !deskripsi_pengaduan || !id_fasilitas) {
    return res.status(400).json({
      message: "nim, deskripsi_pengaduan, dan id_fasilitas wajib diisi"
    });
  }

  Pengaduan.insertPengaduan(
    { nim, deskripsi_pengaduan, status, id_fasilitas, id_admin },
    (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        message: "Pengaduan fasilitas berhasil dikirim",
        id_pengaduan: result.insertId
      });
    }
  );
};

const indexPengaduan = (req, res) => {
  Pengaduan.getAllPengaduan((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data pengaduan" });
    }
    res.json({ success: true, data: results });
  });
};

const showPengaduan = (req, res) => {
  const { id } = req.params;
  Pengaduan.getPengaduanById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Pengaduan tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updatePengaduan = (req, res) => {
  const { id } = req.params;
  const { deskripsi_pengaduan, status, id_fasilitas, id_admin } = req.body;

  if (!deskripsi_pengaduan || !status || !id_fasilitas) {
    return res.status(400).json({
      message: "deskripsi_pengaduan, status, dan id_fasilitas wajib diisi"
    });
  }

  Pengaduan.updatePengaduan(
    id,
    { deskripsi_pengaduan, status, id_fasilitas, id_admin },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Pengaduan tidak ditemukan" });
      }
      res.status(200).json({ message: "Data pengaduan berhasil diperbarui" });
    }
  );
};

const destroyPengaduan = (req, res) => {
  const { id } = req.params;
  Pengaduan.deletePengaduan(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Pengaduan tidak ditemukan" });
    }
    res.status(200).json({ message: "Data pengaduan berhasil dihapus" });
  });
};

module.exports = {
  storePengaduan,
  indexPengaduan,
  showPengaduan,
  updatePengaduan,
  destroyPengaduan
};