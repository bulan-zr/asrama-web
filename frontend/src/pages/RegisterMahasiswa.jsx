import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";

const REGISTER_API = "http://localhost:3000/api/register/mahasiswa";

function RegisterMahasiswa() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    nim: "",
    tahun_masuk: "2026",
    nama: "",
    tanggal_lahir: "",
    jenis_kelamin: "L",
    email: "",
    no_hp: "",
    alamat: "",
    nama_wali: "",
    no_hp_wali: "",
    password: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    const tahunClean = String(formData.tahun_masuk || "2026").trim();
    const tahunDatetime =
      tahunClean.length === 4 ? `${tahunClean}-01-01 00:00:00` : tahunClean;

    try {
      const payload = {
        nim: formData.nim.trim(),
        tahun_masuk: tahunDatetime,
        nama: formData.nama.trim(),
        tanggal_lahir: formData.tanggal_lahir,
        jenis_kelamin: formData.jenis_kelamin,
        email: formData.email.trim(),
        no_hp: formData.no_hp.trim(),
        alamat: formData.alamat.trim(),
        alamat_asal: formData.alamat.trim(),
        nama_wali: formData.nama_wali.trim(),
        no_hp_wali: formData.no_hp_wali.trim(),
        password: formData.password,
      };

      const res = await fetch(REGISTER_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mendaftarkan akun mahasiswa"
        );
      }

      setSuccessMsg("Pendaftaran berhasil! Mengarahkan ke halaman login...");
      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1300);
    } catch (err) {
      setErrorMsg(
        err.message === "Failed to fetch"
          ? "Tidak dapat terhubung ke server"
          : err.message || "Terjadi kesalahan saat pendaftaran"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="position-relative min-vh-100 w-100 d-flex flex-column justify-content-between p-3 p-md-4"
      style={{
        backgroundImage: `url("/asrama-bg.jpg")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      <div
        className="position-fixed top-0 start-0 w-100 h-100"
        style={{
          background:
            "linear-gradient(135deg, rgba(10, 22, 44, 0.68) 0%, rgba(15, 31, 58, 0.56) 100%)",
          backdropFilter: "blur(3px)",
          zIndex: 0,
        }}
      />

      <div
        className="position-relative d-flex justify-content-between align-items-center text-white"
        style={{ zIndex: 1 }}
      >
        <Link
          to="/login"
          className="fw-bold fs-5 text-white text-decoration-none"
        >
          AsramaKu
        </Link>

        <Link
          to="/login"
          className="btn btn-sm btn-outline-light rounded-3 px-3 fw-semibold"
        >
          ← Kembali ke Login
        </Link>
      </div>

      <div
        className="position-relative d-flex align-items-center justify-content-center my-auto py-3"
        style={{ zIndex: 1 }}
      >
        <motion.div
          className="bg-white rounded-4 shadow-lg p-4 p-sm-5 w-100"
          style={{
            maxWidth: "680px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.35)",
          }}
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28 }}
        >
          <div className="text-center mb-4">
            <span className="badge bg-primary-subtle text-primary fw-bold px-3 py-2 rounded-pill mb-2">
              Registrasi Penghuni Baru
            </span>
            <h4 className="fw-bold mb-1">Daftar Akun Mahasiswa</h4>
            <p className="text-muted small mb-0">
              Lengkapi data diri Anda untuk membuat akun hunian AsramaKu.
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-danger py-2 small mb-3">{errorMsg}</div>
          )}
          {successMsg && (
            <div className="alert alert-success py-2 small mb-3">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="small">
            <div className="row g-3">
              <div className="col-sm-6">
                <label className="form-label fw-semibold">NIM</label>
                <input
                  type="text"
                  className="form-control bg-light border-0 py-2"
                  placeholder="Contoh: 5054261001"
                  value={formData.nim}
                  onChange={(e) => handleChange("nim", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Tahun Masuk</label>
                <input
                  type="number"
                  min="2000"
                  max="2099"
                  className="form-control bg-light border-0 py-2"
                  value={formData.tahun_masuk}
                  onChange={(e) => handleChange("tahun_masuk", e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold">Nama Lengkap</label>
                <input
                  type="text"
                  className="form-control bg-light border-0 py-2"
                  placeholder="Nama lengkap mahasiswa"
                  value={formData.nama}
                  onChange={(e) => handleChange("nama", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Tanggal Lahir</label>
                <input
                  type="date"
                  className="form-control bg-light border-0 py-2"
                  value={formData.tanggal_lahir}
                  onChange={(e) =>
                    handleChange("tanggal_lahir", e.target.value)
                  }
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Jenis Kelamin</label>
                <select
                  className="form-select bg-light border-0 py-2"
                  value={formData.jenis_kelamin}
                  onChange={(e) =>
                    handleChange("jenis_kelamin", e.target.value)
                  }
                >
                  <option value="L">Laki-laki (Gedung Putra)</option>
                  <option value="P">Perempuan (Gedung Putri)</option>
                </select>
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Email</label>
                <input
                  type="email"
                  autoComplete="new-email"
                  className="form-control bg-light border-0 py-2"
                  placeholder="mahasiswa@email.com"
                  value={formData.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">No. HP</label>
                <input
                  type="text"
                  className="form-control bg-light border-0 py-2"
                  placeholder="08xxxxxxxxxx"
                  value={formData.no_hp}
                  onChange={(e) => handleChange("no_hp", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Nama Wali</label>
                <input
                  type="text"
                  className="form-control bg-light border-0 py-2"
                  placeholder="Nama orang tua / wali"
                  value={formData.nama_wali}
                  onChange={(e) => handleChange("nama_wali", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">No. HP Wali</label>
                <input
                  type="text"
                  className="form-control bg-light border-0 py-2"
                  placeholder="08xxxxxxxxxx"
                  value={formData.no_hp_wali}
                  onChange={(e) => handleChange("no_hp_wali", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Alamat Asal</label>
                <input
                  type="text"
                  className="form-control bg-light border-0 py-2"
                  placeholder="Kota / Kabupaten asal"
                  value={formData.alamat}
                  onChange={(e) => handleChange("alamat", e.target.value)}
                  required
                />
              </div>

              <div className="col-sm-6">
                <label className="form-label fw-semibold">Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  className="form-control bg-light border-0 py-2"
                  placeholder="Minimal 6 karakter"
                  value={formData.password}
                  onChange={(e) => handleChange("password", e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 py-2 fw-semibold mt-4"
              disabled={submitting}
            >
              {submitting ? "Mendaftarkan..." : "Daftar Sekarang"}
            </button>
          </form>

          <div className="text-center mt-4 small text-muted">
            Sudah punya akun?{" "}
            <Link to="/login" className="fw-semibold text-decoration-none">
              Masuk di sini
            </Link>
          </div>
        </motion.div>
      </div>

      <div
        className="position-relative text-center text-white-50 small"
        style={{ zIndex: 1 }}
      >
        Sistem Manajemen Hunian AsramaKu
      </div>
    </div>
  );
}

export default RegisterMahasiswa;