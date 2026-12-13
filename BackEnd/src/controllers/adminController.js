const Admin = require("../models/adminModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const isSuperAdminActor = (req) => {
  const jabatan = String(
    req.user?.jabatan_admin || req.user?.jabatan || req.headers["x-jabatan-admin"] || ""
  ).toUpperCase();
  return jabatan === "SUPER_ADMIN";
};

const storeAdmin = (req, res) => {
  if (!isSuperAdminActor(req)) {
    return res
      .status(403)
      .json({ message: "Hanya SUPER_ADMIN yang boleh menambah admin" });
  }

  const {
    nama,
    password,
    jenis_kelamin,
    alamat,
    email,
    no_hp,
    status_admin,
    jabatan_admin,
  } = req.body;

  if (!nama || !email || !password) {
    return res
      .status(400)
      .json({ message: "Nama, email, dan password wajib diisi" });
  }

  Admin.insertAdmin(
    {
      nama,
      password,
      jenis_kelamin,
      alamat,
      email,
      no_hp,
      status_admin,
      jabatan_admin,
    },
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        message: "Admin berhasil ditambahkan",
        id_admin: result.insertId,
      });
    }
  );
};

const indexAdmin = (req, res) => {
  Admin.getAllAdmin((err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, data: results });
  });
};

const showAdmin = (req, res) => {
  const { id } = req.params;
  Admin.getAdminById(id, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ message: "Admin tidak ditemukan" });
    }
    res.status(200).json(results[0]);
  });
};

const updateAdmin = (req, res) => {
  if (!isSuperAdminActor(req)) {
    return res
      .status(403)
      .json({ message: "Hanya SUPER_ADMIN yang boleh mengubah data admin" });
  }

  const { id } = req.params;
  Admin.updateAdmin(id, req.body, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Admin tidak ditemukan" });
    }
    res.status(200).json({ message: "Data admin berhasil diperbarui" });
  });
};

const destroyAdmin = (req, res) => {
  if (!isSuperAdminActor(req)) {
    return res
      .status(403)
      .json({ message: "Hanya SUPER_ADMIN yang boleh menonaktifkan admin" });
  }

  const { id } = req.params;
  Admin.deleteAdmin(id, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Admin tidak ditemukan" });
    }
    res.status(200).json({ message: "Admin berhasil dinonaktifkan" });
  });
};

const loginAdmin = (req, res) => {
  const { email, password } = req.body;
  Admin.getAdminByEmail(email, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res
        .status(404)
        .json({ message: "Akun admin tidak ditemukan atau nonaktif" });
    }

    const admin = results[0];
    const valid = bcrypt.compareSync(password, admin.password);
    if (!valid) return res.status(401).json({ message: "Password salah" });

    const jabatanAdmin = String(admin.jabatan_admin || "ADMIN").toUpperCase();

    const token = jwt.sign(
      {
        id_admin: admin.id_admin,
        role: "ADMIN",
        jabatan_admin: jabatanAdmin,
      },
      process.env.JWT_SECRET || "asrama_secret",
      { expiresIn: "1d" }
    );

    res.status(200).json({
      success: true,
      message: "Login berhasil",
      token,
      user: {
        id_admin: admin.id_admin,
        nama: admin.nama,
        email: admin.email,
        no_hp: admin.no_hp,
        status_admin: admin.status_admin,
        jabatan_admin: jabatanAdmin,
        role: "ADMIN",
      },
    });
  });
};

module.exports = {
  storeAdmin,
  indexAdmin,
  showAdmin,
  updateAdmin,
  destroyAdmin,
  loginAdmin,
};