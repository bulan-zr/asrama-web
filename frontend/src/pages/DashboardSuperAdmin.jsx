import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const ADMIN_API = "http://localhost:3000/api/admin";

function DashboardSuperAdmin() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token");

  const getCurrentUser = () => {
    try {
      const s = sessionStorage.getItem("user");
      if (s) return JSON.parse(s);
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  };

  const currentUser = getCurrentUser();
  const [adminList, setAdminList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAdmin = async () => {
      setLoading(true);
      try {
        const res = await fetch(ADMIN_API, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (res.ok) {
          const data = await res.json();
          setAdminList(Array.isArray(data) ? data : data.data || []);
        }
      } catch {
        // abaikan jika gagal
      } finally {
        setLoading(false);
      }
    };
    fetchAdmin();
  }, []);

  const totalSuperAdmin = adminList.filter(
    (a) => String(a.jabatan_admin || "").toUpperCase() === "SUPER_ADMIN"
  ).length;
  const totalAdminAktif = adminList.filter(
    (a) =>
      String(a.jabatan_admin || "ADMIN").toUpperCase() === "ADMIN" &&
      String(a.status_admin || "AKTIF").toUpperCase() === "AKTIF"
  ).length;
  const totalNonaktif = adminList.filter(
    (a) => String(a.status_admin || "").toUpperCase() === "NONAKTIF"
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Khusus Super Admin */}
      <div
        className="rounded-4 p-4 p-md-5 text-white shadow-sm mb-4"
        style={{
          background: "linear-gradient(120deg, #0f294a 0%, #1d4ed8 65%, #0284c7 100%)",
        }}
      >
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              PANEL KONTROL MASTER • SUPER_ADMIN
            </span>
            <h3 className="fw-bold mb-1">
              Halo, {currentUser?.nama || "Super Admin"}!
            </h3>
            <p className="small opacity-85 mb-0">
              Anda masuk sebagai Master Admin. Kelola hak akses, jabatan, dan
              status seluruh akun pengelola asrama.
            </p>
          </div>

          <Link
            to="/admin/kelola-admin"
            className="btn btn-light fw-bold text-primary px-4 py-2 rounded-3"
          >
            + Kelola Akun Admin
          </Link>
        </div>
      </div>

      {/* 3 Kartu Statistik Akun Admin */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <div className="text-muted small fw-semibold mb-1">
              Total Super Admin
            </div>
            <div className="fs-2 fw-bold text-primary">
              {loading ? "..." : totalSuperAdmin}
            </div>
            <div className="text-muted small mt-1">
              Akun pemegang kendali master
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <div className="text-muted small fw-semibold mb-1">
              Admin Operasional Aktif
            </div>
            <div className="fs-2 fw-bold text-success">
              {loading ? "..." : totalAdminAktif}
            </div>
            <div className="text-muted small mt-1">
              Mengelola gedung, kamar &amp; transaksi
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <div className="text-muted small fw-semibold mb-1">
              Akun Admin Nonaktif
            </div>
            <div className="fs-2 fw-bold text-danger">
              {loading ? "..." : totalNonaktif}
            </div>
            <div className="text-muted small mt-1">
              Akses login sedang dinonaktifkan
            </div>
          </div>
        </div>
      </div>

      {/* Ringkasan Daftar Admin */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="fw-bold mb-0">Daftar Pengelola Terdaftar</h6>
          <Link
            to="/admin/kelola-admin"
            className="btn btn-sm btn-outline-primary"
          >
            Lihat &amp; Kelola Semua →
          </Link>
        </div>

        {loading ? (
          <div className="text-muted small">Memuat data admin...</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Nama &amp; Email</th>
                  <th>Jabatan</th>
                  <th>No. HP</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {adminList.slice(0, 5).map((adm) => (
                  <tr key={adm.id_admin}>
                    <td>
                      <div className="fw-bold text-dark">{adm.nama}</div>
                      <div className="text-muted">{adm.email}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          String(adm.jabatan_admin).toUpperCase() ===
                          "SUPER_ADMIN"
                            ? "bg-primary-subtle text-primary"
                            : "bg-secondary-subtle text-dark"
                        }`}
                      >
                        {adm.jabatan_admin || "ADMIN"}
                      </span>
                    </td>
                    <td>{adm.no_hp || "-"}</td>
                    <td>
                      <span
                        className={`badge ${
                          String(adm.status_admin).toUpperCase() === "AKTIF"
                            ? "bg-success-subtle text-success"
                            : "bg-danger-subtle text-danger"
                        }`}
                      >
                        {adm.status_admin || "AKTIF"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default DashboardSuperAdmin;