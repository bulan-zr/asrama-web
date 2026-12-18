const db = require("../models/db");
const Kamar = require("../models/kamarModel");

const getDetailKamarByGedung = (req, res) => {
  const { idGedung } = req.params;

  const qGedung = `SELECT * FROM gedung WHERE id_gedung = ?`;
  const qKamar = `
    SELECT
      k.*,
      g.kode_gedung,
      g.kategori_gedung,
      g.tarif AS tarif_gedung,
      g.alamat AS alamat_gedung
    FROM kamar k
    JOIN gedung g ON k.id_gedung = g.id_gedung
    WHERE k.id_gedung = ?
    ORDER BY k.no_kamar ASC
  `;
  const qFasilitas = `
    SELECT f.*
    FROM fasilitas f
    JOIN kamar k ON f.id_kamar = k.id_kamar
    WHERE k.id_gedung = ?
  `;
  const qPenghuni = `
    SELECT
      p.*,
      m.nama AS nama_mahasiswa,
      m.tanggal_lahir,
      m.jenis_kelamin,
      m.tahun_masuk,
      m.alamat AS alamat_mahasiswa,
      m.no_hp AS no_hp_mahasiswa,
      m.email AS email_mahasiswa,
      m.status_penghuni,
      m.nama_wali,
      m.no_hp_wali
    FROM pemesanan p
    JOIN kamar k ON p.id_kamar = k.id_kamar
    JOIN mahasiswa m ON p.nim = m.nim
    WHERE k.id_gedung = ?
  `;

  // Hitung semester berjalan berdasarkan tahun & bulan saat ini
  const hitungSemester = (tahunMasuk) => {
    const thn = Number(tahunMasuk);
    if (!thn || Number.isNaN(thn)) return null;
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12
    // Semester Ganjil (Agustus-Januari) vs Genap (Februari-Juli)
    const selisihTahun = currentYear - thn;
    const semester =
      currentMonth >= 8 ? selisihTahun * 2 + 1 : selisihTahun * 2;
    return Math.max(1, semester);
  };

  db.query(qGedung, [idGedung], (errG, gedungRows) => {
    if (errG) {
      console.error("Error qGedung:", errG);
      return res.status(500).json({ message: errG.sqlMessage || errG.message });
    }
    if (!gedungRows || gedungRows.length === 0) {
      return res.status(404).json({ message: "Gedung tidak ditemukan" });
    }

    db.query(qKamar, [idGedung], (errK, kamarRows) => {
      if (errK) {
        console.error("Error qKamar:", errK);
        return res.status(500).json({ message: errK.sqlMessage || errK.message });
      }

      db.query(qFasilitas, [idGedung], (errF, fasilitasRows) => {
        if (errF) {
          console.error("Error qFasilitas:", errF);
          return res.status(500).json({ message: errF.sqlMessage || errF.message });
        }

        db.query(qPenghuni, [idGedung], (errP, penghuniRows) => {
          if (errP) {
            console.error("Error qPenghuni:", errP);
            return res.status(500).json({ message: errP.sqlMessage || errP.message });
          }

          const fasilitasByKamar = {};
          (fasilitasRows || []).forEach((f) => {
            if (!fasilitasByKamar[f.id_kamar]) fasilitasByKamar[f.id_kamar] = [];
            fasilitasByKamar[f.id_kamar].push(f);
          });

          const penghuniByKamar = {};
          (penghuniRows || []).forEach((p) => {
            const statusPesanan = String(
              p.status_pemesanan || p.status || ""
            ).toUpperCase();
            if (statusPesanan === "BATAL" || statusPesanan === "SELESAI") return;

            const semester = hitungSemester(p.tahun_masuk);
            const enrichedPenghuni = {
              ...p,
              semester,
              melebihi_batas_semester: semester !== null && semester >= 5
            };

            if (!penghuniByKamar[p.id_kamar]) penghuniByKamar[p.id_kamar] = [];
            penghuniByKamar[p.id_kamar].push(enrichedPenghuni);
          });

          const kamarLengkap = (kamarRows || []).map((k) => {
            const daftarPenghuni = penghuniByKamar[k.id_kamar] || [];
            const statusKamar =
              daftarPenghuni.length > 0
                ? "TERISI"
                : String(k.status_kamar || "KOSONG").toUpperCase();

            return {
              ...k,
              status_kamar: statusKamar,
              fasilitas: fasilitasByKamar[k.id_kamar] || [],
              penghuni: daftarPenghuni
            };
          });

          return res.status(200).json({
            gedung: gedungRows[0],
            data: kamarLengkap
          });
        });
      });
    });
  });
};
const storeKamar = (req, res) => {
  const { no_kamar, status_kamar, id_gedung, deskripsi } = req.body;

  if (!no_kamar || !id_gedung) {
    return res.status(400).json({
      message: "no_kamar dan id_gedung wajib diisi"
    });
  }

  Kamar.getGedungById(id_gedung, (err, gedungRows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
    if (!gedungRows || gedungRows.length === 0) {
      return res.status(404).json({ message: "Gedung tidak ditemukan" });
    }

    const kapasitas = gedungRows[0].kapasitas_kamar;

    Kamar.countKamarByGedung(id_gedung, (errCount, countRows) => {
      if (errCount) {
        console.error(errCount);
        return res.status(500).json({ error: errCount.message });
      }

      const jumlahKamarSekarang = countRows[0].total;
      if (jumlahKamarSekarang >= kapasitas) {
        return res.status(400).json({
          message: `Kapasitas kamar gedung sudah penuh (maksimal ${kapasitas} kamar)`
        });
      }

      Kamar.insertKamar(
        { no_kamar, status_kamar, id_gedung, deskripsi },
        (errInsert, result) => {
          if (errInsert) {
            console.error(errInsert);
            return res.status(500).json({ error: errInsert.message });
          }
          res.status(201).json({
            message: "Kamar berhasil ditambahkan",
            id_kamar: result.insertId
          });
        }
      );
    });
  });
};

const indexKamar = (req, res) => {
  Kamar.getAllKamar((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data kamar" });
    }
    res.json({ success: true, data: results });
  });
};

const showKamar = (req, res) => {
  const { id } = req.params;
  Kamar.getKamarById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Kamar tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updateKamar = (req, res) => {
  const { id } = req.params;
  const { no_kamar, status_kamar, id_gedung, deskripsi } = req.body;

  if (!no_kamar || !id_gedung) {
    return res.status(400).json({
      message: "no_kamar dan id_gedung wajib diisi"
    });
  }

  Kamar.updateKamar(
    id,
    { no_kamar, status_kamar, id_gedung, deskripsi },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: "Kamar tidak ditemukan" });
      }
      res.status(200).json({ message: "Data kamar berhasil diperbarui" });
    }
  );
};

const destroyKamar = (req, res) => {
  const { id } = req.params;
  Kamar.deleteKamar(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Kamar tidak ditemukan" });
    }
    res.status(200).json({ message: "Kamar berhasil dihapus" });
  });
};

module.exports = {
  storeKamar,
  indexKamar,
  showKamar,
  updateKamar,
  destroyKamar,
  getDetailKamarByGedung
};