const db = require("../models/db");
const Gedung = require("../models/gedungModel");

const storeGedung = (req, res) => {
  const {
    kode_gedung,
    kapasitas_kamar,
    kategori_gedung,
    alamat,
    id_admin,
    tarif,
    fasilitas // bisa array ["Kasur", "Lemari"] atau string "Kasur, Lemari"
  } = req.body;

  if (!kode_gedung || !kapasitas_kamar || !kategori_gedung || !alamat || !tarif) {
    return res.status(400).json({
      message: "Kode gedung, kapasitas kamar, kategori, alamat, dan tarif wajib diisi"
    });
  }

  const jumlahKamar = Number(kapasitas_kamar);
  if (Number.isNaN(jumlahKamar) || jumlahKamar <= 0) {
    return res.status(400).json({ message: "Kapasitas kamar harus lebih dari 0" });
  }

  // Normalisasi daftar fasilitas menjadi array nama fasilitas yang bersih
  let listFasilitas = [];
  if (Array.isArray(fasilitas)) {
    listFasilitas = fasilitas.map((f) => String(f).trim()).filter(Boolean);
  } else if (typeof fasilitas === "string") {
    listFasilitas = fasilitas
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);
  }

  const gedungData = {
    kode_gedung: kode_gedung.trim(),
    kapasitas_kamar: jumlahKamar,
    kategori_gedung,
    alamat: alamat.trim(),
    id_admin: id_admin || 1,
    tarif: Number(tarif)
  };

  Gedung.insertGedung(gedungData, (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }

    const idGedung = result.insertId;
    const kamarValues = [];

    for (let i = 1; i <= jumlahKamar; i++) {
      const nomorUrut = String(i).padStart(2, "0");
      kamarValues.push([
        `${gedungData.kode_gedung}-${nomorUrut}`,
        "KOSONG",
        idGedung,
        `Kamar ${gedungData.kode_gedung}-${nomorUrut} - Tarif Rp ${gedungData.tarif}`
      ]);
    }

    const qInsertKamar = `
      INSERT INTO kamar (no_kamar, status_kamar, id_gedung, deskripsi)
      VALUES ?
    `;

    db.query(qInsertKamar, [kamarValues], (errKamar, kamarResult) => {
      if (errKamar) {
        console.error(errKamar);
        return res.status(500).json({
          message: "Gedung dibuat, tetapi gagal generate kamar",
          error: errKamar.message
        });
      }

      // Jika tidak ada fasilitas yang diinput, langsung selesai
      if (listFasilitas.length === 0) {
        return res.status(201).json({
          message: `Gedung berhasil dibuat beserta ${jumlahKamar} kamar kosong`,
          id_gedung: idGedung,
          total_kamar: jumlahKamar,
          total_fasilitas_per_kamar: 0
        });
      }

      // Ambil id_kamar yang baru saja di-insert
      const firstId = kamarResult.insertId;
      const insertedKamarIds = [];
      for (let i = 0; i < kamarResult.affectedRows; i++) {
        insertedKamarIds.push(firstId + i);
      }

      const fasilitasValues = [];
      insertedKamarIds.forEach((idKamar) => {
        listFasilitas.forEach((namaFas) => {
          fasilitasValues.push([namaFas, "BAIK", idKamar]);
        });
      });

      const qInsertFasilitas = `
        INSERT INTO fasilitas (nama_fasilitas, status_kondisi, id_kamar)
        VALUES ?
      `;

      db.query(qInsertFasilitas, [fasilitasValues], (errFas) => {
        if (errFas) {
          console.error(errFas);
          return res.status(500).json({
            message: "Gedung & kamar dibuat, tetapi gagal generate fasilitas",
            error: errFas.message
          });
        }

        return res.status(201).json({
          message: `Gedung berhasil dibuat: ${jumlahKamar} kamar kosong & ${listFasilitas.length} fasilitas per kamar otomatis terpasang`,
          id_gedung: idGedung,
          total_kamar: jumlahKamar,
          fasilitas: listFasilitas
        });
      });
    });
  });
};
const indexGedung = (req, res) => {
  Gedung.getAllGedung((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data gedung" });
    }
    res.json({ success: true, data: results });
  });
};

const showGedung = (req, res) => {
  const { id } = req.params;
  Gedung.getGedungById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Gedung tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updateGedung = (req, res) => {
  const { id } = req.params;
  Gedung.updateGedung(id, req.body, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Gedung tidak ditemukan" });
    }
    res.status(200).json({ message: "Data gedung berhasil diperbarui" });
  });
};

const destroyGedung = (req, res) => {
  const { id } = req.params;
  Gedung.deleteGedung(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Gedung tidak ditemukan" });
    }
    res.status(200).json({ message: "Gedung berhasil dihapus" });
  });
};

module.exports = {
  storeGedung,
  indexGedung,
  showGedung,
  updateGedung,
  destroyGedung
};