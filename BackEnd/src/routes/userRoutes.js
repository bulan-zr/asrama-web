const express = require("express");
const router = express.Router();
const authJWT = require("../middleware/authMiddleware");
const mahasiswaController = require("../controllers/mahasiswaController");
const adminController = require("../controllers/adminController");
const petugasController = require("../controllers/petugasController");
const gedungController = require("../controllers/gedungController");
const authController = require("../controllers/authController");
const kamarController = require("../controllers/kamarController");
const fasilitasController = require("../controllers/fasilitasController");
const pemesananController = require("../controllers/pemesananController");
const pembayaranController = require("../controllers/pembayaranController");
const pengaduanController = require("../controllers/pengaduanController");
const petugasPengaduanController = require("../controllers/petugasPengaduanController");

router.post("/login", authController.login);
router.post("/logout", authJWT, authController.logout);

// Mahasiswa
router.post("/mahasiswa", mahasiswaController.storeMahasiswa);
router.get("/mahasiswa", authJWT, mahasiswaController.indexMahasiswa);
router.get("/mahasiswa/:nim", authJWT, mahasiswaController.showMahasiswa);
router.put("/mahasiswa/:nim", authJWT, mahasiswaController.updateMahasiswa);
router.delete("/mahasiswa/:nim", authJWT, mahasiswaController.destroyMahasiswa);
router.post("/register/mahasiswa", mahasiswaController.registerMahasiswa);
router.post("/login/mahasiswa", mahasiswaController.loginMahasiswa);

// Admin
router.post("/admin", authJWT, adminController.storeAdmin);
router.get("/admin", authJWT, adminController.indexAdmin);
router.get("/admin/:id", authJWT, adminController.showAdmin);
router.put("/admin/:id", authJWT, adminController.updateAdmin);
router.delete("/admin/:id", authJWT, adminController.destroyAdmin);

// Petugas
router.post("/petugas", petugasController.storePetugas);
router.get("/petugas", authJWT, petugasController.indexPetugas);
router.get("/petugas/:id", authJWT, petugasController.showPetugas);
router.put("/petugas/:id", authJWT, petugasController.updatePetugas);
router.delete("/petugas/:id", authJWT, petugasController.destroyPetugas);

// Gedung
router.post("/gedung", authJWT, gedungController.storeGedung);
router.get("/gedung", authJWT, gedungController.indexGedung);
router.get("/gedung/:id", authJWT, gedungController.showGedung);
router.put("/gedung/:id", authJWT, gedungController.updateGedung);
router.delete("/gedung/:id", authJWT, gedungController.destroyGedung);

// Kamar
router.post("/kamar", authJWT, kamarController.storeKamar);
router.get("/detail-gedung/:idGedung", authJWT, kamarController.getDetailKamarByGedung);
router.get("/kamar", authJWT, kamarController.indexKamar);
router.get("/kamar/detail-gedung/:idGedung", authJWT, kamarController.getDetailKamarByGedung);
router.get("/kamar/:id", authJWT, kamarController.showKamar);
router.put("/kamar/:id", authJWT, kamarController.updateKamar);
router.delete("/kamar/:id", authJWT, kamarController.destroyKamar);

// Fasilitas
router.post("/fasilitas", authJWT, fasilitasController.storeFasilitas);
router.get("/fasilitas", authJWT, fasilitasController.indexFasilitas);
router.get("/fasilitas/:id", authJWT, fasilitasController.showFasilitas);
router.put("/fasilitas/:id", authJWT, fasilitasController.updateFasilitas);
router.delete("/fasilitas/:id", authJWT, fasilitasController.destroyFasilitas);

// Pemesanan
router.post("/pemesanan", authJWT, pemesananController.storePemesanan);
router.get("/pemesanan", authJWT, pemesananController.indexPemesanan);
router.get("/pemesanan/:id", authJWT, pemesananController.showPemesanan);
router.put("/pemesanan/:id", authJWT, pemesananController.updatePemesanan);
router.delete("/pemesanan/:id", authJWT, pemesananController.destroyPemesanan);
router.put("/pemesanan/:id/konfirmasi", authJWT, pemesananController.konfirmasiPemesanan);

// Pembayaran & Transaksi
router.post("/pembayaran", authJWT, pembayaranController.storePembayaran);
router.get("/pembayaran", authJWT, pembayaranController.indexPembayaran);
router.get("/pembayaran/:id", authJWT, pembayaranController.showPembayaran);
router.put("/pembayaran/:id", authJWT, pembayaranController.updatePembayaran);
router.delete("/pembayaran/:id", authJWT, pembayaranController.destroyPembayaran);
router.put("/pembayaran/:id/verifikasi", authJWT, pembayaranController.verifikasiPembayaran);

// Pengaduan Fasilitas
router.post("/pengaduan", authJWT, pengaduanController.storePengaduan);
router.get("/pengaduan", authJWT, pengaduanController.indexPengaduan);
router.get("/pengaduan/:id", authJWT, pengaduanController.showPengaduan);
router.put("/pengaduan/:id", authJWT, pengaduanController.updatePengaduan);
router.delete("/pengaduan/:id", authJWT, pengaduanController.destroyPengaduan);

// Petugas Pengaduan (N:M)
router.post("/petugas-pengaduan", authJWT, petugasPengaduanController.storePetugasPengaduan);
router.get("/petugas-pengaduan", authJWT, petugasPengaduanController.indexPetugasPengaduan);
router.get("/petugas-pengaduan/pengaduan/:id_pengaduan", authJWT, petugasPengaduanController.showByPengaduan);
router.put("/petugas-pengaduan/:id_pengaduan/:id_petugas", authJWT, petugasPengaduanController.updatePetugasPengaduan);
router.delete("/petugas-pengaduan/:id_pengaduan/:id_petugas", authJWT, petugasPengaduanController.destroyPetugasPengaduan);

module.exports = router;