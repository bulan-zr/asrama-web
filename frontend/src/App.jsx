import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import RegisterMahasiswa from "./pages/RegisterMahasiswa";
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardMahasiswa from "./pages/DashboardMahasiswa";
import DashboardPetugas from "./pages/DashboardPetugas";
import Gedung from "./pages/Gedung";
import Kamar from "./pages/Kamar";
import Fasilitas from "./pages/Fasilitas";
import Mahasiswa from "./pages/Mahasiswa";
import Petugas from "./pages/Petugas";
import PemesananMahasiswa from "./pages/PemesananMahasiswa";
import PemesananAdmin from "./pages/PemesananAdmin";
import PembayaranMahasiswa from "./pages/PembayaranMahasiswa";
import PembayaranAdmin from "./pages/PembayaranAdmin";
import PengaduanMahasiswa from "./pages/PengaduanMahasiswa";
import PengaduanAdmin from "./pages/PengaduanAdmin";
import TugasPengaduanPetugas from "./pages/TugasPengaduanPetugas";
import CekFasilitasPetugas from "./pages/CekFasilitasPetugas";
import KelolaAdmin from "./pages/KelolaAdmin";
import DashboardSuperAdmin from "./pages/DashboardSuperAdmin";
import DashboardAdmin from "./pages/DashboardAdmin";

function AdminHomeRouter() {
  let user = {};
  try {
    user = JSON.parse(
      sessionStorage.getItem("user") || localStorage.getItem("user") || "{}"
    );
  } catch {
    user = {};
  }
  const jabatan = String(user?.jabatan_admin || "").toUpperCase();
  return jabatan === "SUPER_ADMIN" ? <DashboardSuperAdmin /> : <DashboardAdmin />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register-mahasiswa" element={<RegisterMahasiswa />} />

        <Route element={<DashboardLayout />}>
          <Route path="/admin/gedung" element={<Gedung />} />
          <Route path="/admin/kamar" element={<Kamar />} />
          <Route path="/admin/fasilitas" element={<Fasilitas />} />
          <Route path="/admin/mahasiswa" element={<Mahasiswa />} />
          <Route path="/DashboardPetugas" element={<DashboardPetugas />} />
          <Route path="/DashboardMahasiswa" element={<DashboardMahasiswa />} />
          <Route path="/admin/petugas" element={<Petugas />} />
          <Route path="/mahasiswa/pemesanan" element={<PemesananMahasiswa />} />
          <Route path="/admin/pemesanan" element={<PemesananAdmin />} />
          <Route path="/mahasiswa/pembayaran" element={<PembayaranMahasiswa />} />
          <Route path="/admin/pembayaran" element={<PembayaranAdmin />} />
          <Route path="/mahasiswa/pengaduan" element={<PengaduanMahasiswa />} />
          <Route path="/admin/pengaduan" element={<PengaduanAdmin />} />
          <Route path="/petugas/pengaduan" element={<TugasPengaduanPetugas />} />
          <Route path="/petugas/fasilitas" element={<CekFasilitasPetugas />} />
          <Route path="/admin/kelola-admin" element={<KelolaAdmin />} />
          <Route path="/DashboardAdmin" element={<AdminHomeRouter />} />
          <Route path="/DashboardSuperAdmin" element={<DashboardSuperAdmin />} />

          
        </Route>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<RegisterMahasiswa />} />
        <Route path="/register-mahasiswa" element={<RegisterMahasiswa />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;