import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import "./DashboardPetugas.css";

const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const PETUGAS_API = "http://localhost:3000/api/petugas";

function DashboardPetugas() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token");

  const getSessionUser = () => {
    try {
      const s = sessionStorage.getItem("user");
      if (s) return JSON.parse(s);
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  };

  const sessionUser = getSessionUser();
  const [profilPetugas, setProfilPetugas] = useState(sessionUser);
  const [pengaduanList, setPengaduanList] = useState([]);
  const [fasilitasList, setFasilitasList] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    setLoading(true);
    const token = getToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    try {
      const [resPg, resFas, resPt] = await Promise.all([
        fetch(PENGADUAN_API, { headers }),
        fetch(FASILITAS_API, { headers }),
        fetch(PETUGAS_API, { headers }),
      ]);

      if (resPg.ok) {
        const dPg = await resPg.json();
        setPengaduanList(Array.isArray(dPg) ? dPg : dPg.data || []);
      }
      if (resFas.ok) {
        const dFas = await resFas.json();
        setFasilitasList(Array.isArray(dFas) ? dFas : dFas.data || []);
      }
      if (resPt.ok) {
        const dPt = await resPt.json();
        const rowsPt = Array.isArray(dPt) ? dPt : dPt.data || [];
        const matched = rowsPt.find(
          (pt) =>
            (sessionUser?.id_petugas &&
              String(pt.id_petugas) === String(sessionUser.id_petugas)) ||
            (sessionUser?.email &&
              String(pt.email || "").toLowerCase() ===
                String(sessionUser.email).toLowerCase()) ||
            (sessionUser?.nama &&
              String(pt.nama || "").toLowerCase() ===
                String(sessionUser.nama).toLowerCase())
        );
        if (matched) {
          setProfilPetugas((prev) => ({ ...prev, ...matched }));
        }
      }
    } catch {
      // biarkan state apa adanya jika gagal memuat
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const myId = profilPetugas?.id_petugas ?? profilPetugas?.id;
  const tugasSaya = myId
    ? pengaduanList.filter((pg) => String(pg.id_petugas) === String(myId))
    : pengaduanList;

  const tugasAktif = tugasSaya.filter((pg) => {
    const st = String(pg.status_pengaduan || "").toUpperCase();
    return st === "DIPROSES" || st === "MENUNGGU";
  });

  const tugasSelesaiCount = tugasSaya.filter(
    (pg) => String(pg.status_pengaduan || "").toUpperCase() === "SELESAI"
  ).length;

  const fasilitasRusakList = fasilitasList.filter((f) => {
    const kond = String(f.kondisi || f.status_kondisi || "").toUpperCase();
    return kond.includes("RUSAK") || kond.includes("PERBAIKAN");
  });

  const kamarTerdampakCount = new Set(
    [
      ...tugasAktif.map((t) => String(t.id_kamar || "")),
      ...fasilitasRusakList.map((f) => String(f.id_kamar || "")),
    ].filter(Boolean)
  ).size;

  const prioritasTugas = (tugasAktif.length > 0 ? tugasAktif : tugasSaya).slice(
    0,
    5
  );

  const tipePetugasLabel = String(
    profilPetugas?.tipe_petugas || "TEKNISI"
  ).toUpperCase();
  const statusPetugasLabel = String(
    profilPetugas?.status_petugas || "TERSEDIA"
  ).toUpperCase();

  return (
    <motion.div
      className="ptg-dash-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Utama */}
      <div className="ptg-dash-header mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              Portal Operasional Petugas
            </span>
            <h3 className="fw-bold mb-1">Dashboard Petugas</h3>
            <p className="ptg-dash-sub small mb-0">
              Ringkasan penugasan perbaikan, status ketersediaan, dan kondisi
              fasilitas asrama.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Link
              to="/petugas/pengaduan"
              className="btn btn-light fw-bold text-primary px-3 py-2 rounded-3"
            >
              Tugas Pengaduan
            </Link>
            <Link
              to="/petugas/fasilitas"
              className="btn btn-outline-light fw-semibold px-3 py-2 rounded-3"
            >
              Cek Fasilitas
            </Link>
          </div>
        </div>
      </div>

      {/* Info Detail Petugas */}
      <div className="ptg-profile-strip mb-4 small">
        <div className="row g-3 align-items-center">
          <div className="col-md-4">
            <div className="ptg-kpi-label mb-1">Nama Petugas</div>
            <div className="fw-bold text-dark fs-6">
              {profilPetugas?.nama || "Petugas Asrama"}
            </div>
            <div className="text-muted">
              {profilPetugas?.email || profilPetugas?.no_hp || "Petugas lapangan"}
            </div>
          </div>

          <div className="col-md-4">
            <div className="ptg-kpi-label mb-1">Spesialisasi / Tipe</div>
            <span className="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill">
              {tipePetugasLabel}
            </span>
          </div>

          <div className="col-md-4">
            <div className="ptg-kpi-label mb-1">Status Ketersediaan</div>
            <span
              className={`badge px-3 py-2 rounded-pill ${
                statusPetugasLabel === "TERSEDIA"
                  ? "bg-success-subtle text-success"
                  : "bg-warning-subtle text-warning-emphasis"
              }`}
            >
              {statusPetugasLabel}
            </span>
          </div>
        </div>
      </div>

      {/* 4 Kartu Statistik Inti */}
      <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3 mb-4">
        <div className="col">
          <div className="ptg-kpi-card is-amber">
            <div className="ptg-kpi-label">Tugas Aktif</div>
            <div className="ptg-kpi-number text-warning">
              {loading ? "..." : tugasAktif.length}
            </div>
            <div className="text-muted small mt-1">
              Menunggu &amp; sedang dikerjakan
            </div>
          </div>
        </div>

        <div className="col">
          <div className="ptg-kpi-card is-teal">
            <div className="ptg-kpi-label">Tugas Selesai</div>
            <div className="ptg-kpi-number text-success">
              {loading ? "..." : tugasSelesaiCount}
            </div>
            <div className="text-muted small mt-1">
              Perbaikan telah diselesaikan
            </div>
          </div>
        </div>

        <div className="col">
          <div className="ptg-kpi-card is-rose">
            <div className="ptg-kpi-label">Fasilitas Rusak</div>
            <div className="ptg-kpi-number text-danger">
              {loading ? "..." : fasilitasRusakList.length}
            </div>
            <div className="text-muted small mt-1">
              Perlu pengecekan / perbaikan
            </div>
          </div>
        </div>

        <div className="col">
          <div className="ptg-kpi-card">
            <div className="ptg-kpi-label">Kamar Terdampak</div>
            <div className="ptg-kpi-number text-primary">
              {loading ? "..." : kamarTerdampakCount}
            </div>
            <div className="text-muted small mt-1">
              Kamar dengan laporan/fasilitas rusak
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Prioritas Tugas */}
      <div className="ptg-dash-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h6 className="fw-bold mb-0">Daftar Prioritas Tugas Perbaikan</h6>
            <div className="text-muted small">
              Fokus pada perbaikan fasilitas kamar sesuai penugasan
            </div>
          </div>
          <Link
            to="/petugas/pengaduan"
            className="btn btn-sm btn-outline-primary"
          >
            Kelola Semua Tugas →
          </Link>
        </div>

        {loading ? (
          <div className="text-muted small py-3">Memuat daftar tugas...</div>
        ) : prioritasTugas.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Belum ada tugas perbaikan yang masuk saat ini.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table ptg-table align-middle mb-0 small">
              <thead>
                <tr>
                  <th>Fasilitas &amp; Lokasi</th>
                  <th>Tipe</th>
                  <th>Keluhan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {prioritasTugas.map((item, idx) => {
                  const st = String(
                    item.status_pengaduan || "MENUNGGU"
                  ).toUpperCase();
                  return (
                    <tr key={item.id_pengaduan ?? item.id ?? idx}>
                      <td>
                        <div className="fw-bold text-dark">
                          {item.nama_fasilitas || "Fasilitas"}
                        </div>
                        <div className="text-muted">
                          Gedung {item.kode_gedung || "-"} • Kamar{" "}
                          {item.no_kamar || `#${item.id_kamar || "-"}`}
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-secondary-subtle text-dark">
                          {item.tipe_kerusakan || "TEKNIS"}
                        </span>
                      </td>
                      <td>{item.deskripsi || "-"}</td>
                      <td>
                        <span
                          className={`badge rounded-pill ${
                            st === "SELESAI"
                              ? "bg-success-subtle text-success"
                              : st === "DIPROSES"
                              ? "bg-primary-subtle text-primary"
                              : "bg-warning-subtle text-warning-emphasis"
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default DashboardPetugas;