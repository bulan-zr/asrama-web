const Pembayaran = require("../models/pembayaranModel");

const storePembayaran = (req, res) => {
  const {
    periode_tagihan,
    nominal,
    status_pembayaran,
    id_admin,
    bukti_bayar,
    tanggal_bayar,
    id_pemesanan,
    metode_pembayaran
  } = req.body;

  if (!periode_tagihan || nominal === undefined || !id_pemesanan) {
    return res.status(400).json({
      message: "periode_tagihan, nominal, dan id_pemesanan wajib diisi"
    });
  }

  Pembayaran.insertPembayaran(
    {
      periode_tagihan,
      nominal,
      status_pembayaran,
      id_admin,
      bukti_bayar,
      tanggal_bayar,
      id_pemesanan,
      metode_pembayaran
    },
    (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        message: "Pembayaran/tagihan berhasil ditambahkan",
        id_pembayaran: result.insertId
      });
    }
  );
};

const indexPembayaran = (req, res) => {
  Pembayaran.getAllPembayaran((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data pembayaran" });
    }
    res.json({ success: true, data: results });
  });
};

const showPembayaran = (req, res) => {
  const { id } = req.params;
  Pembayaran.getPembayaranById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Pembayaran tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updatePembayaran = (req, res) => {
  const { id } = req.params;
  const {
    periode_tagihan,
    nominal,
    status_pembayaran,
    id_admin,
    bukti_bayar,
    tanggal_bayar,
    id_pemesanan,
    metode_pembayaran
  } = req.body;

  if (!periode_tagihan || nominal === undefined || !status_pembayaran || !id_pemesanan) {
    return res.status(400).json({
      message: "periode_tagihan, nominal, status_pembayaran, dan id_pemesanan wajib diisi"
    });
  }

  Pembayaran.updatePembayaran(
    id,
    {
      periode_tagihan,
      nominal,
      status_pembayaran,
      id_admin,
      bukti_bayar,
      tanggal_bayar,
      id_pemesanan,
      metode_pembayaran
    },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Pembayaran tidak ditemukan" });
      }
      res.status(200).json({ message: "Data pembayaran berhasil diperbarui" });
    }
  );
};

const destroyPembayaran = (req, res) => {
  const { id } = req.params;
  Pembayaran.deletePembayaran(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Pembayaran tidak ditemukan" });
    }
    res.status(200).json({ message: "Data pembayaran berhasil dihapus" });
  });
};

module.exports = {
  storePembayaran,
  indexPembayaran,
  showPembayaran,
  updatePembayaran,
  destroyPembayaran
};