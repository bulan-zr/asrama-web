import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./PengaduanMahasiswa.css";

const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const PETUGAS_API = "http://localhost:3000/api/petugas";
const ADMIN_API = "http://localhost:3000/api/admin";

const PAGE_SIZE = 5;

const TIPE_KERUSAKAN_OPTIONS = [
  { value: "TEKNIS", label: "TEKNIS (Listrik, Lampu, Air/Pipa, AC, Kunci)" },
  {
    value: "NON_TEKNIS",
    label: "NON_TEKNIS (Meja, Kursi, Lemari, Kasur, Kebersihan)",
  },
];

function PengaduanMahasiswa() {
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

  const [kamarOtomatis, setKamarOtomatis] = useState(null);
  const [gedungOtomatis, setGedungOtomatis] = useState(null);
  const [fasilitasList, setFasilitasList] = useState([]);
  const [riwayatPengaduan, setRiwayatPengaduan] = useState([]);
  const [petugasMap, setPetugasMap] = useState({});
  const [adminMap, setAdminMap] = useState({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedFasilitasKey, setSelectedFasilitasKey] = useState("");
  const [tipeKerusakan, setTipeKerusakan] = useState("TEKNIS");
  const [deskripsi, setDeskripsi] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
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
      const [resK, resG, resF, resP, resOrd, resPt, resAdm] =
        await Promise.all([
          fetch(KAMAR_API, { headers }),
          fetch(GEDUNG_API, { headers }),
          fetch(FASILITAS_API, { headers }),
          fetch(PENGADUAN_API, { headers }),
          fetch(PEMESANAN_API, { headers }),
          fetch(PETUGAS_API, { headers }).catch(() => null),
          fetch(ADMIN_API, { headers }).catch(() => null),
        ]);

      const dK = resK.ok ? await resK.json() : [];
      const dG = resG.ok ? await resG.json() : [];
      const dF = resF.ok ? await resF.json() : [];
      const dP = resP.ok ? await resP.json() : [];
      const dOrd = resOrd.ok ? await resOrd.json() : [];

      const listK = Array.isArray(dK) ? dK : dK.data || [];
      const listG = Array.isArray(dG) ? dG : dG.data || [];
      const listF = Array.isArray(dF) ? dF : dF.data || [];
      const listP = Array.isArray(dP) ? dP : dP.data || [];
      const listOrd = Array.isArray(dOrd) ? dOrd : dOrd.data || [];

      if (resPt && resPt.ok) {
        const dPt = await resPt.json();
        const rowsPt = Array.isArray(dPt) ? dPt : dPt.data || [];
        const pMap = {};
        rowsPt.forEach((pt) => {
          const id = pt.id_petugas ?? pt.id;
          if (id !== undefined) pMap[String(id)] = pt;
        });
        setPetugasMap(pMap);
      }

      if (resAdm && resAdm.ok) {
        const dAdm = await resAdm.json();
        const rowsAdm = Array.isArray(dAdm) ? dAdm : dAdm.data || [];
        const aMap = {};
        rowsAdm.forEach((adm) => {
          const id = adm.id_admin ?? adm.id;
          if (id !== undefined) aMap[String(id)] = adm;
        });
        setAdminMap(aMap);
      }

      setFasilitasList(listF);

      const nimAktif = sessionUser?.nim;
      const myOrders = nimAktif
        ? listOrd.filter((o) => String(o.nim) === String(nimAktif))
        : listOrd;

      const myReports = nimAktif
        ? listP.filter((r) => String(r.nim) === String(nimAktif))
        : listP;
      setRiwayatPengaduan(myReports);

      const detectedKamarId =
        myOrders[0]?.id_kamar ?? myReports[0]?.id_kamar ?? null;

      const foundKamar = detectedKamarId
        ? listK.find((k) => String(k.id_kamar) === String(detectedKamarId)) || {
            id_kamar: detectedKamarId,
          }
        : listK[0] || null;

      const foundGedung = foundKamar
        ? listG.find(
            (g) => String(g.id_gedung) === String(foundKamar.id_gedung)
          ) || null
        : null;

      setKamarOtomatis(foundKamar);
      setGedungOtomatis(foundGedung);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pengaduan",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const activeKamarId = kamarOtomatis?.id_kamar ?? "";

  const opsiFasilitasKamar = (() => {
    const byKamar = fasilitasList.filter(
      (f) => String(f.id_kamar) === String(activeKamarId)
    );
    const source = byKamar.length > 0 ? byKamar : fasilitasList;

    const seen = new Set();
    const result = [];

    source.forEach((f, idx) => {
      const nama = String(f.nama_fasilitas || "").trim();
      if (!nama) return;
      const key = nama.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);

      result.push({
        value: `${f.id_fasilitas ?? idx}__${nama}`,
        id_fasilitas: byKamar.length > 0 ? f.id_fasilitas : null,
        nama_fasilitas: nama,
      });
    });

    return result;
  })();

  useEffect(() => {
    if (opsiFasilitasKamar.length > 0) {
      const exists = opsiFasilitasKamar.some(
        (opt) => opt.value === selectedFasilitasKey
      );
      if (!exists) {
        setSelectedFasilitasKey(opsiFasilitasKamar[0].value);
      }
    } else {
      setSelectedFasilitasKey("");
    }
  }, [activeKamarId, fasilitasList]);

  const totalPages = Math.max(1, Math.ceil(riwayatPengaduan.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleReports = riwayatPengaduan.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const handleSubmitPengaduan = async (e) => {
    e.preventDefault();
    setAlertMsg(null);

    if (!sessionUser?.nim || !activeKamarId) {
      setAlertMsg({
        type: "warning",
        text: "Kamar atau data mahasiswa belum terdeteksi.",
      });
      return;
    }

    const chosen = opsiFasilitasKamar.find(
      (opt) => opt.value === selectedFasilitasKey
    );
    if (!chosen || !deskripsi.trim()) {
      setAlertMsg({
        type: "danger",
        text: "Pilih fasilitas yang rusak, tipe kerusakan, dan isi deskripsi.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        nim: sessionUser.nim,
        id_kamar: Number(activeKamarId),
        id_fasilitas: chosen.id_fasilitas,
        nama_fasilitas: chosen.nama_fasilitas,
        tipe_kerusakan: tipeKerusakan,
        deskripsi: deskripsi.trim(),
      };

      const res = await fetch(PENGADUAN_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mengirim pengaduan"
        );
      }

      setDeskripsi("");
      setIsModalOpen(false);
      setPage(1);
      setAlertMsg({
        type: "success",
        text: `Pengaduan "${chosen.nama_fasilitas}" berhasil dikirim.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat mengirim pengaduan",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusMeta = (rawStatus) => {
    const st = String(rawStatus || "MENUNGGU").toUpperCase();
    if (st === "SELESAI") {
      return {
        label: "SELESAI",
        badgeClass: "bg-success-subtle text-success",
        cardClass: "is-done",
      };
    }
    if (st === "DIPROSES" || st === "DISETUJUI") {
      return {
        label: st === "DISETUJUI" ? "DISETUJUI / DIPROSES" : "DIPROSES",
        badgeClass: "bg-primary-subtle text-primary",
        cardClass: "",
      };
    }
    if (st === "DITOLAK") {
      return {
        label: "DITOLAK",
        badgeClass: "bg-danger-subtle text-danger",
        cardClass: "",
      };
    }
    return {
      label: "MENUNGGU",
      badgeClass: "bg-warning-subtle text-warning-emphasis",
      cardClass: "is-pending",
    };
  };

  return (
    <motion.div
      className="mhs-report-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header + Tombol Pop-up Pengaduan */}
      <div className="mhs-report-header mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              Layanan Fasilitas Kamar
            </span>
            <h3 className="fw-bold mb-1">Pengaduan Fasilitas Kamar</h3>
            <p className="mhs-report-sub small mb-0">
              Pantau progres perbaikan, persetujuan admin, dan petugas yang
              menangani fasilitas kamar Anda.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-light fw-bold text-primary px-4 py-2 rounded-3"
            onClick={() => setIsModalOpen(true)}
            disabled={!activeKamarId}
          >
            + Buat Pengaduan
          </button>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Detail & Progres Berjalannya Pengaduan (Maks. 5 per halaman + Navigasi Kiri/Kanan) */}
      <div className="mhs-report-card p-4">
        {loading ? (
          <div className="text-muted small py-3">Memuat data pengaduan...</div>
        ) : visibleReports.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Belum ada pengaduan. Klik tombol{" "}
            <strong>+ Buat Pengaduan</strong> untuk melaporkan kerusakan di kamar
            Anda.
          </div>
        ) : (
          <>
            <div className="d-flex flex-column gap-3">
              {visibleReports.map((pg, idx) => {
                const idPg = pg.id_pengaduan ?? pg.id ?? startIndex + idx + 1;
                const meta = getStatusMeta(pg.status_pengaduan);

                const adminInfo =
                  pg.id_admin && adminMap[String(pg.id_admin)]
                    ? adminMap[String(pg.id_admin)]
                    : null;
                const namaAdmin = pg.nama_admin || adminInfo?.nama || null;

                const petugasInfo =
                  pg.id_petugas && petugasMap[String(pg.id_petugas)]
                    ? petugasMap[String(pg.id_petugas)]
                    : null;
                const namaPetugas = pg.nama_petugas || petugasInfo?.nama || null;
                const tipePetugas =
                  pg.tipe_petugas || petugasInfo?.tipe_petugas || null;

                const sudahDiproses =
                  Boolean(namaAdmin) ||
                  Boolean(namaPetugas) ||
                  String(pg.status_pengaduan || "").toUpperCase() ===
                    "DIPROSES" ||
                  String(pg.status_pengaduan || "").toUpperCase() ===
                    "SELESAI";

                return (
                  <div
                    key={idPg}
                    className={`mhs-report-item ${meta.cardClass} small`}
                  >
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <div className="fw-bold text-dark fs-6">
                          {pg.nama_fasilitas || "Fasilitas"} • Kamar{" "}
                          {pg.no_kamar || `#${pg.id_kamar}`}
                        </div>
                        <div className="text-muted">
                          Tipe: <strong>{pg.tipe_kerusakan || "TEKNIS"}</strong>{" "}
                          • Dilaporkan {formatTanggalIndo(pg.created_at)}
                        </div>
                      </div>

                      <span
                        className={`badge rounded-pill px-3 py-2 ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="text-dark">{pg.deskripsi}</div>

                    <div className="mhs-handler-box">
                      {sudahDiproses ? (
                        <div className="row g-2">
                          <div className="col-sm-6">
                            <div className="mhs-handler-label">
                              Admin yang Menyetujui / Menangani
                            </div>
                            <div className="fw-semibold text-dark">
                              {namaAdmin || "Admin Asrama"}
                            </div>
                          </div>
                          <div className="col-sm-6">
                            <div className="mhs-handler-label">
                              Petugas yang Mengerjakan
                            </div>
                            <div className="fw-semibold text-primary">
                              {namaPetugas
                                ? `${namaPetugas}${
                                    tipePetugas ? ` (${tipePetugas})` : ""
                                  }`
                                : "Menunggu penugasan petugas"}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-muted">
                          Status saat ini <strong>MENUNGGU</strong> persetujuan
                          admin dan penugasan petugas.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Navigasi Geser Kiri / Kanan Jika Lebih dari 5 Data */}
            {riwayatPengaduan.length > PAGE_SIZE && (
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

      {/* Pop-up Modal Form Pengaduan */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="mhs-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && setIsModalOpen(false)}
          >
            <motion.div
              className="mhs-modal-box"
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-bottom d-flex justify-content-between align-items-center">
                <h6 className="fw-bold mb-0">Buat Pengaduan Kerusakan</h6>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Tutup"
                  disabled={submitting}
                  onClick={() => setIsModalOpen(false)}
                />
              </div>

              <form onSubmit={handleSubmitPengaduan} className="p-4">
                <div className="mhs-auto-room-pill mb-3 small">
                  <div className="mhs-handler-label">Kamar Otomatis</div>
                  <div className="fw-bold text-dark">
                    {kamarOtomatis
                      ? `Kamar ${
                          kamarOtomatis.no_kamar || `#${kamarOtomatis.id_kamar}`
                        }${
                          gedungOtomatis?.kode_gedung
                            ? ` • Gedung ${gedungOtomatis.kode_gedung}`
                            : ""
                        }`
                      : "-"}
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Fasilitas yang Rusak di Kamar Anda
                  </label>
                  <select
                    className="form-select rounded-3"
                    value={selectedFasilitasKey}
                    onChange={(e) => setSelectedFasilitasKey(e.target.value)}
                    required
                  >
                    {opsiFasilitasKamar.length === 0 ? (
                      <option value="">Tidak ada fasilitas terdaftar</option>
                    ) : (
                      opsiFasilitasKamar.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.nama_fasilitas}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Tipe Kerusakan (ENUM)
                  </label>
                  <select
                    className="form-select rounded-3"
                    value={tipeKerusakan}
                    onChange={(e) => setTipeKerusakan(e.target.value)}
                    required
                  >
                    {TIPE_KERUSAKAN_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">
                    Deskripsi Kerusakan
                  </label>
                  <textarea
                    rows="3"
                    className="form-control rounded-3"
                    placeholder="Jelaskan bagian mana yang rusak di kamar Anda..."
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    required
                  />
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary rounded-3"
                    disabled={submitting}
                    onClick={() => setIsModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary fw-semibold rounded-3 px-4"
                    disabled={submitting || opsiFasilitasKamar.length === 0}
                  >
                    {submitting ? "Mengirim..." : "Kirim Pengaduan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default PengaduanMahasiswa;