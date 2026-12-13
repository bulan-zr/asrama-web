import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";

const LOGIN_API = "http://localhost:3000/api/login";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const resolveRedirectPath = (roleRaw) => {
    const r = String(roleRaw || "").toLowerCase();
    if (r === "admin") return "/DashboardAdmin";
    if (r === "petugas") return "/DashboardPetugas";
    return "/DashboardMahasiswa";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch(LOGIN_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Email atau password salah");
      }

      const token = data.token || data.accessToken || "";
      const userObj = data.user || data.data || data;

      if (token) {
        sessionStorage.setItem("token", token);
        localStorage.setItem("token", token);
      }

      if (userObj && typeof userObj === "object") {
        sessionStorage.setItem("user", JSON.stringify(userObj));
        localStorage.setItem("user", JSON.stringify(userObj));
      }

      const targetPath = resolveRedirectPath(userObj?.role || data?.role);
      navigate(targetPath, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || "Gagal masuk ke sistem");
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
      {/* Overlay gelap tipis di atas foto asrama agar pop-up card menonjol */}
      <div
        className="position-fixed top-0 start-0 w-100 h-100"
        style={{
          background:
            "linear-gradient(135deg, rgba(10, 22, 44, 0.62) 0%, rgba(15, 31, 58, 0.52) 100%)",
          backdropFilter: "blur(3px)",
          zIndex: 0,
        }}
      />

      {/* Brand pojok kiri atas di atas background asrama */}
      <div
        className="position-relative d-flex align-items-center gap-2 text-white"
        style={{ zIndex: 1 }}
      >
        <span className="fw-bold fs-5 tracking-tight">AsramaKu</span>
      </div>

      {/* Pop-up Card Login di tengah */}
      <div
        className="position-relative d-flex align-items-center justify-content-center my-auto py-3"
        style={{ zIndex: 1 }}
      >
        <motion.div
          className="bg-white rounded-4 shadow-lg p-4 p-sm-5 w-100"
          style={{
            maxWidth: "430px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.35)",
          }}
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28 }}
        >
          <div className="text-center mb-4">
            <h4 className="fw-bold mb-1">Masuk ke AsramaKu</h4>
            <p className="text-muted small mb-0">
              Masukkan email dan password akun Anda untuk melanjutkan ke sistem.
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-danger py-2 small mb-3">{errorMsg}</div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Email</label>
              <input
                type="email"
                className="form-control bg-light border-0 py-2"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="mb-4">
              <label className="form-label small fw-semibold">Password</label>
              <input
                type="password"
                className="form-control bg-light border-0 py-2"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 py-2 fw-semibold"
              disabled={submitting}
            >
              {submitting ? "Memproses..." : "Masuk"}
            </button>
          </form>

          <div className="text-center mt-4 small text-muted">
            Belum punya akun mahasiswa?{" "}
            <Link to="/register" className="fw-semibold text-decoration-none">
              Daftar akun
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Catatan kecil di bawah */}
      <div
        className="position-relative text-center text-white-50 small"
        style={{ zIndex: 1 }}
      >
        Sistem Manajemen Hunian AsramaKu
      </div>
    </div>
  );
}

export default Login;