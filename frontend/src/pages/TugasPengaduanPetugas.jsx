import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import "./TugasPengaduanPetugas.css";

const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const PETUGAS_API = "http://localhost:3000/api/petugas";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";

const PAGE_SIZE = 5;

function TugasPengaduanPetugas() {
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

  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterTipe, setFilterTipe] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [completingId, setCompletingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
  };

  const formatTanggalIndo = (raw) => {
    if (!raw) return "-";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resPg, resPt] = await Promise.all([
        fetch(PENGADUAN_API, { headers }),
        fetch(PETUGAS_API, { headers }),
      ]);

      const dPg = resPg.ok ? await resPg.json() : [];
      setPengaduanList(Array.isArray(dPg) ? dPg : dPg.data || []);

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
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data tugas pengaduan",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const myId = profilPetugas?.id_petugas ?? profilPetugas?.id;

  // Hanya ambil pengaduan yang sudah ditugaskan ke petugas ini
  const tugasMilikSaya = myId
    ? pengaduanList.filter((pg) => String(pg.id_petugas) === String(myId))
    : [];

  const handleTandaiSelesai = async (pg) => {
    const id = pg.id_pengaduan ?? pg.id;
    if (!id) return;

    setCompletingId(id);
    setAlertMsg(null);

    try {
      const res = await fetch(`${PENGADUAN_API}/${id}/tugaskan`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          id_petugas: pg.id_petugas ?? myId,
          id_admin: pg.id_admin ?? null,
          status_pengaduan: "SELESAI",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal menandai tugas selesai"
        );
      }

      if (pg.id_fasilitas) {
        await fetch(`${FASILITAS_API}/${pg.id_fasilitas}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({ kondisi: "BAIK" }),
        }).catch(() => {});
      }

      setAlertMsg({
        type: "success",
        text: `Tugas perbaikan "${pg.nama_fasilitas || `#${id}`}" telah ditandai SELESAI.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memperbarui tugas",
      });
    } finally {
      setCompletingId(null);
    }
  };

  const filteredTasks = tugasMilikSaya.filter((pg) => {
    const st = String(pg.status_pengaduan || "MENUNGGU").toUpperCase();
    const tipe = String(pg.tipe_kerusakan || "TEKNIS").toUpperCase();
    const q = searchQuery.trim().toLowerCase();

    const cocokStatus = filterStatus === "ALL" || st === filterStatus;
    const cocokTipe = filterTipe === "ALL" || tipe === filterTipe;
    const cocokCari =
      !q ||
      String(pg.nama_fasilitas || "").toLowerCase().includes(q) ||
      String(pg.no_kamar || "").toLowerCase().includes(q) ||
      String(pg.kode_gedung || "").toLowerCase().includes(q) ||
      String(pg.deskripsi || "").toLowerCase().includes(q);

    return cocokStatus && cocokTipe && cocokCari;
  });

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visibleTasks = filteredTasks.slice(startIdx, startIdx + PAGE_SIZE);

  const getStatusStyle = (rawSt) => {
    const st = String(rawSt || "MENUNGGU").toUpperCase();
    if (st === "SELESAI") {
      return {
        label: "SELESAI",
        badge: "bg-success-subtle text-success",
        card: "is-done",
      };
    }
    if (st === "DIPROSES") {
      return {
        label: "DIPROSES",
        badge: "bg-primary-subtle text-primary",
        card: "",
      };
    }
    return {
      label: "MENUNGGU",
      badge: "bg-warning-subtle text-warning-emphasis",
      card: "is-waiting",
    };
  };

  return (
    <motion.div
      className="ptg-task-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Berwarna */}
      <div className="ptg-task-header mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              Penugasan Petugas • {profilPetugas?.tipe_petugas || "LAPANGAN"}
            </span>
            <h3 className="fw-bold mb-1">Tugas Pengaduan</h3>
            <p className="ptg-task-sub small mb-0">
              Daftar tugas yang ditugaskan admin kepada Anda. Status
              MENUNGGU hingga di-ACC admin menjadi DIPROSES, lalu tandai
              SELESAI saat rampung.
            </p>
          </div>

          <span className="badge bg-light text-dark px-3 py-2 rounded-pill fw-semibold">
            {tugasMilikSaya.length} Tugas Ditugaskan
          </span>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="ptg-task-card p-3 p-md-4 mb-4">
        <div className="row g-2">
          <div className="col-md-5">
            <input
              type="text"
              className="form-control rounded-3"
              placeholder="Cari fasilitas, nomor kamar, gedung, atau keluhan..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-4">
            <select
              className="form-select rounded-3"
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Status Tugas</option>
              <option value="MENUNGGU">MENUNGGU</option>
              <option value="DIPROSES">DIPROSES</option>
              <option value="SELESAI">SELESAI</option>
            </select>
          </div>

          <div className="col-md-3">
            <select
              className="form-select rounded-3"
              value={filterTipe}
              onChange={(e) => {
                setFilterTipe(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Tipe</option>
              <option value="TEKNIS">TEKNIS</option>
              <option value="NON_TEKNIS">NON_TEKNIS</option>
            </select>
          </div>
        </div>
      </div>

      {/* Daftar Tugas (Maks. 5 per halaman + Tombol Geser Kiri/Kanan) */}
      <div className="ptg-task-card p-4">
        {loading ? (
          <div className="text-muted small py-3">Memuat tugas pengaduan...</div>
        ) : visibleTasks.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            {tugasMilikSaya.length === 0
              ? "Saat ini tidak ada tugas yang ditugaskan kepada Anda (status tugas kosong)."
              : "Tidak ada tugas yang cocok dengan filter yang dipilih."}
          </div>
        ) : (
          <>
            <div className="d-flex flex-column gap-3">
              {visibleTasks.map((pg, idx) => {
                const id = pg.id_pengaduan ?? pg.id ?? startIdx + idx + 1;
                const stUpper = String(
                  pg.status_pengaduan || "MENUNGGU"
                ).toUpperCase();
                const style = getStatusStyle(stUpper);

                // Petugas tidak bisa nge-ACC sendiri; hanya bisa menandai SELESAI saat sudah DIPROSES
                const bisaTandaiSelesai = stUpper === "DIPROSES";

                return (
                  <div
                    key={id}
                    className={`ptg-task-item ${style.card} small`}
                  >
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <div className="fw-bold text-dark fs-6">
                          {pg.nama_fasilitas || "Fasilitas"} • Kamar{" "}
                          {pg.no_kamar || `#${pg.id_kamar}`}
                        </div>
                        <div className="text-muted">
                          Gedung {pg.kode_gedung || "-"} • Tipe:{" "}
                          <strong>{pg.tipe_kerusakan || "TEKNIS"}</strong> •
                          Tanggal {formatTanggalIndo(pg.created_at)}
                        </div>
                      </div>

                      <span
                        className={`badge rounded-pill px-3 py-2 ${style.badge}`}
                      >
                        {style.label}
                      </span>
                    </div>

                    <p className="text-dark mb-2">{pg.deskripsi}</p>

                    <div className="ptg-task-meta-box d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <div>
                        <div className="ptg-task-meta-label">
                          Catatan Penanganan
                        </div>
                        <div className="text-muted">
                          {stUpper === "MENUNGGU"
                            ? "Menunggu ACC / persetujuan admin sebelum diproses."
                            : stUpper === "DIPROSES"
                            ? "Sudah di-ACC admin — silakan selesaikan perbaikan lalu tekan Selesai."
                            : "Perbaikan telah diselesaikan."}
                        </div>
                      </div>

                      {bisaTandaiSelesai && (
                        <button
                          type="button"
                          className="btn btn-success btn-sm fw-semibold px-3 rounded-3"
                          disabled={completingId === id}
                          onClick={() => handleTandaiSelesai(pg)}
                        >
                          {completingId === id ? "Menyimpan..." : "Selesai"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredTasks.length > PAGE_SIZE && (
              <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm px-3"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ← Sebelumnya
                </button>

                <span className="small fw-semibold text-muted">
                  Halaman {currentPage} / {totalPages}
                </span>

                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm px-3"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}

export default TugasPengaduanPetugas;