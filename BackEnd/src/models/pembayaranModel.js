const db = require('./db');

const insertPembayaran = (data, callback) => {
  const statusPembayaran = data.status_pembayaran || 'BELUM_BAYAR';

  const q = `
    INSERT INTO pembayaran_transaksi (
      periode_tagihan, nominal, status_pembayaran, id_admin,
      bukti_bayar, tanggal_bayar, id_pemesanan, metode_pembayaran
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.query(
    q,
    [
      data.periode_tagihan,
      data.nominal,
      statusPembayaran,
      data.id_admin || null,
      data.bukti_bayar || null,
      data.tanggal_bayar || null,
      data.id_pemesanan,
      data.metode_pembayaran || null
    ],
    callback
  );
};

const getAllPembayaran = (callback) => {
  const q = `
    SELECT pt.id_pembayaran, pt.id_pemesanan, p.nim, m.nama AS nama_mahasiswa,
           pt.periode_tagihan, pt.nominal, pt.status_pembayaran,
           pt.metode_pembayaran, pt.bukti_bayar, pt.tanggal_bayar,
           pt.id_admin, a.nama AS nama_admin, pt.created_at
    FROM pembayaran_transaksi pt
    JOIN pemesanan p ON pt.id_pemesanan = p.id_pemesanan
    JOIN mahasiswa m ON p.nim = m.nim
    LEFT JOIN admin a ON pt.id_admin = a.id_admin
    ORDER BY pt.id_pembayaran DESC
  `;
  db.query(q, callback);
};

const getPembayaranById = (id, callback) => {
  const q = `
    SELECT pt.id_pembayaran, pt.id_pemesanan, p.nim, m.nama AS nama_mahasiswa,
           pt.periode_tagihan, pt.nominal, pt.status_pembayaran,
           pt.metode_pembayaran, pt.bukti_bayar, pt.tanggal_bayar,
           pt.id_admin, a.nama AS nama_admin, pt.created_at
    FROM pembayaran_transaksi pt
    JOIN pemesanan p ON pt.id_pemesanan = p.id_pemesanan
    JOIN mahasiswa m ON p.nim = m.nim
    LEFT JOIN admin a ON pt.id_admin = a.id_admin
    WHERE pt.id_pembayaran = ?
  `;
  db.query(q, [id], callback);
};

const updatePembayaran = (id, data, callback) => {
  const q = `
    UPDATE pembayaran_transaksi
    SET periode_tagihan = ?, nominal = ?, status_pembayaran = ?,
        id_admin = ?, bukti_bayar = ?, tanggal_bayar = ?,
        id_pemesanan = ?, metode_pembayaran = ?
    WHERE id_pembayaran = ?
  `;
  db.query(
    q,
    [
      data.periode_tagihan,
      data.nominal,
      data.status_pembayaran,
      data.id_admin || null,
      data.bukti_bayar || null,
      data.tanggal_bayar || null,
      data.id_pemesanan,
      data.metode_pembayaran || null,
      id
    ],
    callback
  );
};

const deletePembayaran = (id, callback) => {
  const q = `DELETE FROM pembayaran_transaksi WHERE id_pembayaran = ?`;
  db.query(q, [id], callback);
};

module.exports = {
  insertPembayaran,
  getAllPembayaran,
  getPembayaranById,
  updatePembayaran,
  deletePembayaran
};