const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Mahasiswa = require("../models/mahasiswaModel");
const Admin = require("../models/adminModel");
const Petugas = require("../models/petugasModel");

const SECRET_KEY = process.env.JWT_SECRET || "asrama_secret";

const login = (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "Email dan password wajib diisi"
    });
  }

  const verifyAndRespond = (user, roleName, idField) => {
    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Password salah" });
    }

    const jabatanAdmin =
      roleName === "ADMIN"
        ? String(user.jabatan_admin || "ADMIN").toUpperCase()
        : undefined;

    const payload = {
      id: user[idField],
      role: roleName,
      ...(jabatanAdmin ? { jabatan_admin: jabatanAdmin } : {})
    };

    const token = jwt.sign(payload, SECRET_KEY, { expiresIn: "1d" });

    const responseUser = {
      id: user[idField],
      nama: user.nama,
      email: user.email,
      role: roleName,
      ...(jabatanAdmin ? { jabatan_admin: jabatanAdmin } : {}),
      ...(roleName === "MAHASISWA"
        ? {
            nim: user.nim ?? user[idField],
            jenis_kelamin: user.jenis_kelamin,
            tahun_masuk: user.tahun_masuk
          }
        : {})
    };

    return res.status(200).json({
      success: true,
      message: "Login berhasil",
      token,
      user: responseUser
    });
  };

  // 1. Cek di tabel admin (INI BAGIAN ADMIN-NYA)
  Admin.getAdminByEmail(email, (errAdmin, adminRows) => {
    if (errAdmin) {
      console.error(errAdmin);
      return res.status(500).json({ error: errAdmin.message });
    }
    if (adminRows && adminRows.length > 0) {
      const adminData = adminRows[0];
      if (
        adminData.status_admin &&
        String(adminData.status_admin).toUpperCase() !== "AKTIF"
      ) {
        return res.status(403).json({ message: "Akun admin sedang nonaktif" });
      }
      return verifyAndRespond(adminData, "ADMIN", "id_admin");
    }

    // 2. Jika bukan admin, cek di tabel mahasiswa
    Mahasiswa.getMahasiswaByEmail(email, (errMhs, mhsRows) => {
      if (errMhs) {
        console.error(errMhs);
        return res.status(500).json({ error: errMhs.message });
      }
      if (mhsRows && mhsRows.length > 0) {
        return verifyAndRespond(mhsRows[0], "MAHASISWA", "nim");
      }

      // 3. Jika bukan mahasiswa, cek di tabel petugas
      Petugas.getPetugasByEmail(email, (errPetugas, petugasRows) => {
        if (errPetugas) {
          console.error(errPetugas);
          return res.status(500).json({ error: errPetugas.message });
        }
        if (petugasRows && petugasRows.length > 0) {
          return verifyAndRespond(petugasRows[0], "PETUGAS", "id_petugas");
        }

        return res.status(404).json({ message: "Akun tidak ditemukan" });
      });
    });
  });
};

const logout = (req, res) => {
  res.status(200).json({
    success: true,
    message: "Logout berhasil"
  });
};

module.exports = {
  login,
  logout
};