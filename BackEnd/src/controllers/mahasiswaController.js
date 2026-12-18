const Mahasiswa = require("../models/mahasiswaModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const storeMahasiswa = (req, res) => {
  const {
    nim, nama, password, tanggal_lahir, jenis_kelamin,
    tahun_masuk, alamat, no_hp, email, status_penghuni,
    nama_wali, no_hp_wali
  } = req.body;

  if (!nim || !nama || !password || !email) {
    return res.status(400).json({ message: "NIM, nama, email, dan password wajib diisi" });
  }

  Mahasiswa.insertMahasiswa({
    nim, nama, password, tanggal_lahir, jenis_kelamin,
    tahun_masuk, alamat, no_hp, email, status_penghuni,
    nama_wali, no_hp_wali
  }, (err) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
    res.status(201).json({ message: "Mahasiswa berhasil ditambahkan", nim });
  });
};

const indexMahasiswa = (req, res) => {
  Mahasiswa.getAllMahasiswa((err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data mahasiswa" });
    }
    res.json({ success: true, data: results });
  });
};

const showMahasiswa = (req, res) => {
  const { nim } = req.params;
  Mahasiswa.getMahasiswaByNim(nim, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Mahasiswa tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updateMahasiswa = (req, res) => {
  const { nim } = req.params;
  Mahasiswa.updateMahasiswa(nim, req.body, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Mahasiswa tidak ditemukan" });
    }
    res.status(200).json({ message: "Data mahasiswa berhasil diperbarui" });
  });
};

const destroyMahasiswa = (req, res) => {
  const { nim } = req.params;
  Mahasiswa.deleteMahasiswa(nim, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Mahasiswa tidak ditemukan atau sudah KELUAR" });
    }
    res.status(200).json({ message: "Status mahasiswa diubah menjadi KELUAR" });
  });
};

const registerMahasiswa = (req, res) => {
  const {
    nim,
    nama,
    email,
    password,
    tanggal_lahir,
    jenis_kelamin,
    tahun_masuk,
    alamat,
    no_hp,
    nama_wali,
    no_hp_wali
  } = req.body;

  if (
    !nim ||
    !nama ||
    !email ||
    !password ||
    !tanggal_lahir ||
    !jenis_kelamin ||
    !tahun_masuk ||
    !alamat ||
    !no_hp ||
    !nama_wali ||
    !no_hp_wali
  ) {
    return res.status(400).json({
      message: "Semua data registrasi mahasiswa wajib diisi"
    });
  }

  const rawTahun = String(tahun_masuk).trim();
  const tahunMasukDatetime = /^\d{4}$/.test(rawTahun)
    ? `${rawTahun}-01-01 00:00:00`
    : rawTahun;

  Mahasiswa.getMahasiswaByEmail(email, (errEmail, emailRows) => {
    if (errEmail) return res.status(500).json({ error: errEmail.message });
    if (emailRows && emailRows.length > 0) {
      return res.status(400).json({ message: "Email sudah terdaftar" });
    }

    Mahasiswa.insertMahasiswa(
      {
        nim,
        nama,
        password,
        tanggal_lahir,
        jenis_kelamin,
        tahun_masuk: tahunMasukDatetime,
        alamat,
        no_hp,
        email,
        status_penghuni: "AKTIF",
        nama_wali,
        no_hp_wali
      },
      (errInsert, result) => {
        if (errInsert) {
          console.error(errInsert);
          return res.status(500).json({ error: errInsert.message });
        }
        return res.status(201).json({
          success: true,
          message: "Akun mahasiswa berhasil dibuat, silakan login",
          nim
        });
      }
    );
  });
};

const loginMahasiswa = (req, res) => {
  const { email, password } = req.body;
  Mahasiswa.getMahasiswaByEmail(email, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Akun mahasiswa tidak ditemukan atau sudah KELUAR" });
    }

    const mhs = results[0];
    const valid = bcrypt.compareSync(password, mhs.password);
    if (!valid) {
      return res.status(401).json({ message: "Password salah" });
    }

    const token = jwt.sign(
      { nim: mhs.nim, role: "MAHASISWA" },
      process.env.JWT_SECRET || "asrama_secret",
      { expiresIn: "1d" }
    );

    res.status(200).json({
      success: true,
      message: "Login berhasil",
      token,
      user: {
        nim: mhs.nim,
        nama: mhs.nama,
        email: mhs.email,
        status_penghuni: mhs.status_penghuni,
        role: "MAHASISWA"
      }
    });
  });
};

module.exports = {
  storeMahasiswa,
  indexMahasiswa,
  showMahasiswa,
  registerMahasiswa,
  updateMahasiswa,
  destroyMahasiswa,
  loginMahasiswa
};