const Pemesanan = require("../models/pemesananModel");

const storePemesanan = (req, res) => {
  const {
    id_kamar,
    status_pemesanan,
    batas_waktu_bayar,
    nim,
    id_admin,
    tanggal_mulai,
    tanggal_selesai
  } = req.body;

  if (!id_kamar || !batas_waktu_bayar || !nim || !tanggal_mulai || !tanggal_selesai) {
    return res.status(400).json({
      message: "id_kamar, batas_waktu_bayar, nim, tanggal_mulai, dan tanggal_selesai wajib diisi"
    });
  }

  Pemesanan.checkKamarAndMahasiswa(id_kamar, nim, (errCheck, checkResult) => {
    if (errCheck) {
      console.error(errCheck);
      return res.status(500).json({ error: errCheck.message });
    }
    if (checkResult.error) {
      return res.status(400).json({ message: checkResult.error });
    }

    Pemesanan.insertPemesanan(
      { id_kamar, status_pemesanan, batas_waktu_bayar, nim, id_admin, tanggal_mulai, tanggal_selesai },
      (err, result) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: err.message });
        }
        res.status(201).json({
          message: "Pemesanan berhasil diajukan",
          id_pemesanan: result.insertId
        });
      }
    );
  });
};

const indexPemesanan = (req, res) => {
  Pemesanan.getAllPemesanan((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data pemesanan" });
    }
    res.json({ success: true, data: results });
  });
};

const showPemesanan = (req, res) => {
  const { id } = req.params;
  Pemesanan.getPemesananById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Pemesanan tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updatePemesanan = (req, res) => {
  const { id } = req.params;
  const {
    status_pemesanan,
    batas_waktu_bayar,
    id_admin,
    tanggal_mulai,
    tanggal_selesai
  } = req.body;

  if (!status_pemesanan || !batas_waktu_bayar || !tanggal_mulai || !tanggal_selesai) {
    return res.status(400).json({
      message: "status_pemesanan, batas_waktu_bayar, tanggal_mulai, dan tanggal_selesai wajib diisi"
    });
  }

  Pemesanan.updatePemesanan(
    id,
    { status_pemesanan, batas_waktu_bayar, id_admin, tanggal_mulai, tanggal_selesai },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Pemesanan tidak ditemukan" });
      }
      res.status(200).json({ message: "Data pemesanan berhasil diperbarui" });
    }
  );
};

const destroyPemesanan = (req, res) => {
  const { id } = req.params;
  Pemesanan.cancelPemesanan(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Pemesanan tidak ditemukan" });
    }
    if (result.alreadyCancelled) {
      return res.status(400).json({ message: "Pemesanan sudah dibatalkan sebelumnya" });
    }
    res.status(200).json({ message: "Pemesanan dibatalkan dan kamar kembali KOSONG" });
  });
};

module.exports = {
  storePemesanan,
  indexPemesanan,
  showPemesanan,
  updatePemesanan,
  destroyPemesanan
};