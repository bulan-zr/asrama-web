import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import "./Login.css";

function RegisterMahasiswa() {
  const [nim, setNim] = useState("");
  const [nama, setNama] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState("L");
  const [tahunMasuk, setTahunMasuk] = useState("2026");
  const [alamat, setAlamat] = useState("");
  const [noHp, setNoHp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [namaWali, setNamaWali] = useState("");
  const [noHpWali, setNoHpWali] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setIsLoading(true);

    try {
      const res = await fetch("http://localhost:3000/api/register/mahasiswa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nim,
          nama,
          tanggal_lahir: tanggalLahir,
          jenis_kelamin: jenisKelamin,
          tahun_masuk: Number(tahunMasuk),
          alamat,
          no_hp: noHp,
          email,
          password,
          nama_wali: namaWali,
          no_hp_wali: noHpWali,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || data.error || "Pendaftaran gagal");
        setIsLoading(false);
        return;
      }

      setSuccessMsg("Akun berhasil dibuat! Mengalihkan ke halaman login...");
      setTimeout(() => {
        navigate("/login");
      }, 900);
    } catch (err) {
      setError("Gagal terhubung ke server backend");
      setIsLoading(false);
    }
  };

  return (
    <div className="asramaku-login-page">
      <section className="asramaku-hero-side">
        <div className="asramaku-hero-overlay" />
        <div className="asramaku-hero-top">
          <span className="asramaku-badge-pill">Registrasi Penghuni Baru</span>
          <div className="asramaku-brand">AsramaKu</div>
        </div>
        <div className="asramaku-hero-bottom">
          <h1 className="asramaku-hero-title">
            Mulai langkah nyamannya di AsramaKu.
          </h1>
          <p className="asramaku-hero-subtitle">
            Lengkapi data diri dan wali untuk membuat akun mahasiswa dan memilih
            kamar sesuai gedung.
          </p>
        </div>
      </section>

      <section className="asramaku-form-side">
        <motion.div
          className="asramaku-popup-card asramaku-form-card"
          style={{ maxWidth: "520px" }}
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
        >
          <h4 className="fw-bold mb-1">Daftar Akun Mahasiswa</h4>
          <p className="text-muted small mb-3">
            Lengkapi seluruh data di bawah untuk mendaftar di AsramaKu.
          </p>

          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          {successMsg && (
            <div className="alert alert-success py-2 small">{successMsg}</div>
          )}

          <form onSubmit={handleRegister}>
            <div className="row g-2 mb-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">NIM</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: 5054261001"
                  value={nim}
                  onChange={(e) => setNim(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Tahun Masuk</label>
                <input
                  type="number"
                  className="form-control"
                  placeholder="2026"
                  value={tahunMasuk}
                  onChange={(e) => setTahunMasuk(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="mb-2">
              <label className="form-label small fw-semibold">Nama Lengkap</label>
              <input
                type="text"
                className="form-control"
                placeholder="Nama lengkap mahasiswa"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                required
              />
            </div>

            <div className="row g-2 mb-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Tanggal Lahir</label>
                <input
                  type="date"
                  className="form-control"
                  value={tanggalLahir}
                  onChange={(e) => setTanggalLahir(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Jenis Kelamin</label>
                <select
                  className="form-select"
                  value={jenisKelamin}
                  onChange={(e) => setJenisKelamin(e.target.value)}
                >
                  <option value="L">Laki-laki (Gedung Putra)</option>
                  <option value="P">Perempuan (Gedung Putri)</option>
                </select>
              </div>
            </div>

            <div className="row g-2 mb-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Email</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="nama@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">No. HP</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="08xxxxxxxxxx"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="mb-2">
              <label className="form-label small fw-semibold">Alamat Asal</label>
              <input
                type="text"
                className="form-control"
                placeholder="Alamat lengkap asal"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                required
              />
            </div>

            <div className="row g-2 mb-2">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Nama Wali</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Nama orang tua / wali"
                  value={namaWali}
                  onChange={(e) => setNamaWali(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">No. HP Wali</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="08xxxxxxxxxx"
                  value={noHpWali}
                  onChange={(e) => setNoHpWali(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Password</label>
              <input
                type="password"
                className="form-control"
                placeholder="Buat password akun"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="asramaku-submit-btn mahasiswa-theme"
              disabled={isLoading}
            >
              {isLoading ? "Mendaftarkan..." : "Daftar Akun Mahasiswa"}
            </button>
          </form>

          <div className="text-center mt-3 small">
            Sudah punya akun?{" "}
            <Link to="/login" className="fw-semibold text-decoration-none">
              Masuk di sini
            </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}

export default RegisterMahasiswa;