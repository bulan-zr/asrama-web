const Pembayaran = require("../models/pembayaranModel");
const Pemesanan = require("../models/pemesananModel");
const Kamar = require("../models/kamarModel");

const verifikasiPembayaran = (req, res) => {
  const { id } = req.params;
  const idAdmin = req.body?.id_admin || req.user?.id || null;

  Pembayaran.getPembayaranById(id, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) {
      return res.status(404).json({ message: "Pembayaran tidak ditemukan" });
    }

    const pay = rows[0];
    const nowMysql = new Date().toISOString().slice(0, 19).replace("T", " ");

    Pembayaran.updatePembayaran(
      id,
      {
        periode_tagihan: String(pay.periode_tagihan).slice(0, 10),
        nominal: pay.nominal,
        status_pembayaran: "LUNAS",
        id_admin: idAdmin,
        bukti_bayar: pay.bukti_bayar,
        tanggal_bayar: pay.tanggal_bayar || nowMysql,
        id_pemesanan: pay.id_pemesanan,
        metode_pembayaran: pay.metode_pembayaran || "TRANSFER"
      },
      (errUpd) => {
        if (errUpd) return res.status(500).json({ error: errUpd.message });

        Pemesanan.getPemesananById(pay.id_pemesanan, (errOrd, ordRows) => {
          if (errOrd || !ordRows?.length) {
            return res.status(200).json({
              message: "Pembayaran diverifikasi (LUNAS)"
            });
          }

          const ord = ordRows[0];
          Pemesanan.updatePemesanan(
            ord.id_pemesanan,
            {
              status_pemesanan: "AKTIF",
              batas_waktu_bayar: String(ord.batas_waktu_bayar).replace("T", " ").slice(0, 19),
              id_admin: idAdmin,
              tanggal_mulai: String(ord.tanggal_mulai).slice(0, 10),
              tanggal_selesai: String(ord.tanggal_selesai).slice(0, 10)
            },
            () => {
              if (Kamar?.updateStatusKamar) {
                Kamar.updateStatusKamar(ord.id_kamar, "TERISI", () => {});
              }
              return res.status(200).json({
                message: "Pembayaran LUNAS, pemesanan AKTIF, dan kamar TERISI"
              });
            }
          );
        });
      }
    );
  });
};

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
  verifikasiPembayaran,
  indexPembayaran,
  showPembayaran,
  updatePembayaran,
  destroyPembayaran
};