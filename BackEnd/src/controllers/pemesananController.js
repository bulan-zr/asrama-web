const Pemesanan = require("../models/pemesananModel");
const Pembayaran = require("../models/pembayaranModel");

const toMySqlDate = (raw) => {
  const d = raw ? new Date(raw) : new Date();
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const toMySqlDateTime = (raw) => {
  const d = raw ? new Date(raw) : new Date();
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${toMySqlDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const ALLOWED_PEMESANAN_STATUS = ["AKTIF", "TERJADWAL", "SELESAI", "DIBATALKAN"];

const storePemesanan = (req, res) => {
  const {
    id_kamar,
    status_pemesanan = "TERJADWAL",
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

  const batasMysql = toMySqlDateTime(batas_waktu_bayar);
  const mulaiMysql = toMySqlDate(tanggal_mulai);
  const selesaiMysql = toMySqlDate(tanggal_selesai);

  if (!batasMysql || !mulaiMysql || !selesaiMysql) {
    return res.status(400).json({ message: "Format tanggal tidak valid" });
  }

  const safeStatus = ALLOWED_PEMESANAN_STATUS.includes(status_pemesanan)
    ? status_pemesanan
    : "TERJADWAL";

  Pemesanan.checkKamarAndMahasiswa(id_kamar, nim, (errCheck, checkResult) => {
    if (errCheck) return res.status(500).json({ error: errCheck.message });
    if (checkResult?.error) return res.status(400).json({ message: checkResult.error });

    Pemesanan.insertPemesanan(
      {
        id_kamar,
        status_pemesanan: safeStatus,
        batas_waktu_bayar: batasMysql,
        nim,
        id_admin: id_admin || null,
        tanggal_mulai: mulaiMysql,
        tanggal_selesai: selesaiMysql
      },
      (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        return res.status(201).json({
          message: "Pemesanan berhasil diajukan",
          id_pemesanan: result.insertId
        });
      }
    );
  });
};

const konfirmasiPemesanan = (req, res) => {
  const { id } = req.params;
  const idAdmin = req.body?.id_admin || req.user?.id || null;

  Pemesanan.getPemesananById(id, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) {
      return res.status(404).json({ message: "Pemesanan tidak ditemukan" });
    }

    const order = rows[0];
    const periodeTagihan = toMySqlDate(order.tanggal_mulai) || toMySqlDate(new Date());
    const nominal = Number(order.tarif || order.nominal || 0);

    // Tetap TERJADWAL sampai pembayaran diverifikasi LUNAS
    Pemesanan.updatePemesanan(
      id,
      {
        status_pemesanan: "TERJADWAL",
        batas_waktu_bayar: toMySqlDateTime(order.batas_waktu_bayar),
        id_admin: idAdmin,
        tanggal_mulai: toMySqlDate(order.tanggal_mulai),
        tanggal_selesai: toMySqlDate(order.tanggal_selesai)
      },
      (errUpd) => {
        if (errUpd) return res.status(500).json({ error: errUpd.message });

        Pembayaran.getAllPembayaran((errPay, allPay = []) => {
          const sudahAda = allPay.some(
            (p) => String(p.id_pemesanan) === String(id)
          );

          if (sudahAda) {
            return res.status(200).json({
              message: "Pemesanan dikonfirmasi. Tagihan pembayaran sudah tersedia."
            });
          }

          Pembayaran.insertPembayaran(
            {
              periode_tagihan: periodeTagihan,
              nominal,
              status_pembayaran: "BELUM_BAYAR",
              id_admin: idAdmin,
              bukti_bayar: null,
              tanggal_bayar: null,
              id_pemesanan: Number(id),
              metode_pembayaran: null
            },
            (errIns) => {
              if (errIns) return res.status(500).json({ error: errIns.message });
              return res.status(200).json({
                message: "Pemesanan dikonfirmasi. Menunggu pembayaran dari mahasiswa."
              });
            }
          );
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
  konfirmasiPemesanan,
  showPemesanan,
  updatePemesanan,
  destroyPemesanan
};