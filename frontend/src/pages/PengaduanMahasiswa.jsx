import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./PengaduanMahasiswa.css";

const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const PENUGASAN_API = "http://localhost:3000/api/petugas-pengaduan";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const PETUGAS_API = "http://localhost:3000/api/petugas";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const KAMAR_API = "http://localhost:3000/api/kamar";

const PAGE_SIZE = 6;
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const pad2 = (n) => String(n).padStart(2, "0");
const toDateKey = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function PengaduanMahasiswa() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token") || "";

  const currentUser = useMemo(() => {
    try {
      const raw =
        sessionStorage.getItem("user") || localStorage.getItem("user") || "{}";
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, []);

  const [pengaduanList, setPengaduanList] = useState([]);
  const [penugasanList, setPenugasanList] = useState([]);
  const [fasilitasList, setFasilitasList] = useState([]);
  const [petugasList, setPetugasList] = useState([]);
  const [activeKamar, setActiveKamar] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showAllDates, setShowAllDates] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [page, setPage] = useState(1);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [formData, setFormData] = useState({
    id_fasilitas: "",
    tipe_kerusakan: "TEKNIS",
    deskripsi_pengaduan: "",
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  const calRef = useRef(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    []
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (calRef.current && !calRef.current.contains(e.target)) {
        setCalOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const extractDateKey = (raw) => {
    if (!raw) return "";
    const m = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? "" : toDateKey(d);
  };

  const parseTs = (raw) => {
    if (!raw) return 0;
    const t = new Date(raw).getTime();
    return Number.isNaN(t) ? 0 : t;
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resPg, resTn, resFa, resPt, resOrd, resKam] = await Promise.all([
        fetch(PENGADUAN_API, { headers }),
        fetch(PENUGASAN_API, { headers }).catch(() => null),
        fetch(FASILITAS_API, { headers }).catch(() => null),
        fetch(PETUGAS_API, { headers }).catch(() => null),
        fetch(PEMESANAN_API, { headers }).catch(() => null),
        fetch(KAMAR_API, { headers }).catch(() => null),
      ]);

      const dPg = await resPg.json();
      if (!resPg.ok) {
        throw new Error(dPg.message || dPg.error || "Gagal memuat pengaduan");
      }
      const rowsPg = Array.isArray(dPg) ? dPg : dPg.data || [];

      const myNim = currentUser?.nim;
      const scopedPg = myNim
        ? rowsPg.filter((p) => String(p.nim) === String(myNim))
        : rowsPg;
      setPengaduanList(scopedPg);

      if (resTn?.ok) {
        const dTn = await resTn.json();
        setPenugasanList(Array.isArray(dTn) ? dTn : dTn.data || []);
      }
      if (resFa?.ok) {
        const dFa = await resFa.json();
        setFasilitasList(Array.isArray(dFa) ? dFa : dFa.data || []);
      }
      if (resPt?.ok) {
        const dPt = await resPt.json();
        setPetugasList(Array.isArray(dPt) ? dPt : dPt.data || []);
      }

      if (resOrd?.ok && resKam?.ok) {
        const dOrd = await resOrd.json();
        const dKam = await resKam.json();
        const rowsOrd = Array.isArray(dOrd) ? dOrd : dOrd.data || [];
        const rowsKam = Array.isArray(dKam) ? dKam : dKam.data || [];

        const myOrd = rowsOrd
          .filter((o) => !myNim || String(o.nim) === String(myNim))
          .find((o) =>
            ["AKTIF", "TERJADWAL", "MENUNGGU_PEMBAYARAN"].includes(
              String(o.status_pemesanan || o.status || "").toUpperCase()
            )
          );

        if (myOrd?.id_kamar) {
          const foundKamar = rowsKam.find(
            (k) => String(k.id_kamar ?? k.id) === String(myOrd.id_kamar)
          );
          setActiveKamar(foundKamar || { id_kamar: myOrd.id_kamar });
        }
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat pengaduan fasilitas",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Fasilitas khusus di kamar mahasiswa ini (fallback ke semua fasilitas jika relasi kosong)
  const roomFasilitasList = useMemo(() => {
    if (!activeKamar) return fasilitasList;
    const kamarId = String(activeKamar.id_kamar ?? activeKamar.id ?? "");
    const rawIds = activeKamar.fasilitas_ids || activeKamar.id_fasilitas_list;

    const byKamar = fasilitasList.filter((f) => {
      if (Array.isArray(rawIds)) {
        return rawIds.map(String).includes(String(f.id_fasilitas ?? f.id));
      }
      return f.id_kamar != null && String(f.id_kamar) === kamarId;
    });

    return byKamar.length > 0 ? byKamar : fasilitasList;
  }, [fasilitasList, activeKamar]);

  const fasilitasMap = useMemo(() => {
    const map = {};
    fasilitasList.forEach((f) => {
      map[String(f.id_fasilitas ?? f.id)] = f;
    });
    return map;
  }, [fasilitasList]);

  const enrichedList = useMemo(() => {
    const rows = pengaduanList.map((pg) => {
      const idPg = pg.id_pengaduan ?? pg.id;
      const tugas = penugasanList.find(
        (t) => String(t.id_pengaduan) === String(idPg)
      );
      const fas = fasilitasMap[String(pg.id_fasilitas)] || {};
      const petugas = petugasList.find(
        (pt) =>
          String(pt.id_petugas ?? pt.id) ===
          String(tugas?.id_petugas ?? tugas?.petugas_id ?? "")
      );

      const rawPgStatus = String(
        pg.status || pg.status_pengaduan || "MENUNGGU"
      ).toUpperCase();
      const rawTugasStatus = String(
        tugas?.status_penugasan || tugas?.status || ""
      ).toUpperCase();

      let status = "MENUNGGU";
      if (rawPgStatus === "SELESAI" || rawTugasStatus === "SELESAI") {
        status = "SELESAI";
      } else if (
        tugas ||
        rawPgStatus === "PROSES" ||
        rawPgStatus === "DIPROSES"
      ) {
        status = "PROSES";
      }

      const waktuLapor =
        pg.waktu_lapor || pg.tanggal_pengaduan || pg.created_at || "";

      return {
        ...pg,
        _id: idPg,
        _namaFasilitas:
          pg.nama_fasilitas ||
          fas.nama_fasilitas ||
          fas.nama ||
          `Fasilitas #${pg.id_fasilitas || "-"}`,
        _tipe: String(
          pg.tipe_kerusakan || fas.tipe_kerusakan || "TEKNIS"
        )
          .toUpperCase()
          .replace("-", "_"),
        _status: status,
        _isDone: status === "SELESAI",
        _dateKey: extractDateKey(waktuLapor),
        _waktuLapor: waktuLapor,
        _ts: parseTs(waktuLapor),
        _namaPetugas: petugas?.nama || tugas?.nama_petugas || "-",
        _waktuDitugaskan:
          tugas?.waktu_ditugaskan || tugas?.created_at || null,
      };
    });

    return rows.sort((a, b) => {
      if (b._ts !== a._ts) return b._ts - a._ts;
      return Number(b._id || 0) - Number(a._id || 0);
    });
  }, [pengaduanList, penugasanList, fasilitasMap, petugasList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedList.filter((item) => {
      if (
        item._isDone &&
        !showAllDates &&
        selectedDate &&
        item._dateKey &&
        item._dateKey !== selectedDate
      ) {
        return false;
      }

      if (statusFilter === "BELUM_SELESAI" && item._isDone) return false;
      if (statusFilter === "MENUNGGU" && item._status !== "MENUNGGU")
        return false;
      if (statusFilter === "PROSES" && item._status !== "PROSES") return false;
      if (statusFilter === "SELESAI" && item._status !== "SELESAI") return false;

      if (!q) return true;
      return (
        String(item._namaFasilitas || "").toLowerCase().includes(q) ||
        String(item.deskripsi_pengaduan || "").toLowerCase().includes(q) ||
        String(item._namaPetugas || "").toLowerCase().includes(q) ||
        String(item._status || "").toLowerCase().includes(q)
      );
    });
  }, [enrichedList, showAllDates, selectedDate, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredList.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlertMsg(null);
    try {
      const payload = {
        nim: currentUser?.nim,
        id_kamar: activeKamar?.id_kamar ?? activeKamar?.id ?? null,
        id_fasilitas: Number(formData.id_fasilitas),
        tipe_kerusakan: formData.tipe_kerusakan,
        deskripsi_pengaduan: formData.deskripsi_pengaduan.trim(),
        status: "MENUNGGU",
      };

      const res = await fetch(PENGADUAN_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal mengirim pengaduan");
      }

      setShowCreateModal(false);
      setFormData({
        id_fasilitas: "",
        tipe_kerusakan: "TEKNIS",
        deskripsi_pengaduan: "",
      });
      setAlertMsg({
        type: "success",
        text: "Pengaduan berhasil dikirim dan menunggu persetujuan admin.",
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

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevDays = new Date(year, month, 0).getDate();
    const cells = [];

    for (let i = firstDay - 1; i >= 0; i -= 1) {
      cells.push({
        day: prevDays - i,
        key: toDateKey(new Date(year, month - 1, prevDays - i)),
        muted: true,
      });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        key: `${year}-${pad2(month + 1)}-${pad2(d)}`,
        muted: false,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (firstDay + daysInMonth) + 1;
      cells.push({
        day: nextIdx,
        key: toDateKey(new Date(year, month + 1, nextIdx)),
        muted: true,
      });
    }
    return cells;
  }, [calMonth]);

  const getStatusBadge = (st) => {
    if (st === "SELESAI") return "bg-success-subtle text-success";
    if (st === "PROSES") return "bg-primary-subtle text-primary";
    return "bg-warning-subtle text-warning-emphasis";
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const items = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) items.push(i);
    } else if (curPage <= 3) {
      items.push(1, 2, 3, "...", totalPages);
    } else if (curPage >= totalPages - 2) {
      items.push(1, "...", totalPages - 2, totalPages - 1, totalPages);
    } else {
      items.push(1, "...", curPage - 1, curPage, curPage + 1, "...", totalPages);
    }

    return (
      <div className="pgm-pagination-wrap">
        <div className="pgm-pagination">
          <button
            type="button"
            className="pgm-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="pgm-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="pgm-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`pgm-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="pgm-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="pgm-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage(totalPages)}
          >
            »
          </button>
        </div>
      </div>
    );
  };

  return (
    <motion.div
      className="pgm-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri + Tanggal di Kanan */}
      <div className="pgm-hero mb-3">
        <div className="pgm-hero-row">
          <div>
            <div className="pgm-hero-badge">
              Mahasiswa : {currentUser?.nama || "MAHASISWA"}
              {currentUser?.nim ? ` • NIM ${currentUser.nim}` : ""}
            </div>
            <h3 className="fw-bold mb-1">Pengaduan Fasilitas Kamar</h3>
            <p className="pgm-hero-sub small mb-0">
              Deskripsi pengaduan fasilitas kamar, persetujuan admin, dan
              pemantauan petugas yang menangani.
            </p>
          </div>

          <div className="pgm-date-pill">
            <div className="pgm-date-label">Hari Ini</div>
            <div className="pgm-date-val">{todayFormatted}</div>
          </div>
        </div>
      </div>

      {/* Bar Aksi di Bawah Hero */}
      <div className="pgm-action-bar mb-4">
        <div className="small text-muted">
          Kamar aktif:{" "}
          <strong className="text-dark">
            {activeKamar?.no_kamar ||
              (activeKamar?.id_kamar ? `#${activeKamar.id_kamar}` : "-")}
          </strong>{" "}
          • Laporan belum selesai tetap tampil saat pindah tanggal.
        </div>

        <button
          type="button"
          className="pgm-add-btn"
          onClick={() => {
            setFormData({
              id_fasilitas: roomFasilitasList[0]?.id_fasilitas ?? "",
              tipe_kerusakan: "TEKNIS",
              deskripsi_pengaduan: "",
            });
            setShowCreateModal(true);
          }}
        >
          + Buat Pengaduan
        </button>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="pgm-card p-4">
        <div className="row g-2 mb-4">
          <div className="col-md-5">
            <input
              type="text"
              className="pgm-input"
              placeholder="Cari fasilitas, deskripsi, atau petugas..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-3">
            <select
              className="pgm-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Status</option>
              <option value="BELUM_SELESAI">Belum Selesai</option>
              <option value="MENUNGGU">Menunggu</option>
              <option value="PROSES">Diproses</option>
              <option value="SELESAI">Selesai</option>
            </select>
          </div>

          <div className="col-md-4" ref={calRef}>
            <div className="pgm-calendar-wrap">
              <button
                type="button"
                className="pgm-calendar-btn"
                onClick={() => setCalOpen((prev) => !prev)}
              >
                <span>
                  {showAllDates ? "Semua Tanggal" : `Tanggal: ${selectedDate}`}
                </span>
                <span>📅</span>
              </button>

              {calOpen && (
                <div className="pgm-calendar-popover">
                  <div className="pgm-cal-head">
                    <button
                      type="button"
                      className="pgm-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                        )
                      }
                    >
                      ‹
                    </button>
                    <div className="fw-semibold small">
                      {calMonth.toLocaleDateString("id-ID", {
                        month: "long",
                        year: "numeric",
                      })}
                    </div>
                    <button
                      type="button"
                      className="pgm-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="pgm-cal-grid mb-2">
                    {DOW.map((d) => (
                      <div key={d} className="pgm-cal-dow">
                        {d}
                      </div>
                    ))}
                    {calendarCells.map((cell) => {
                      const active = !showAllDates && cell.key === selectedDate;
                      return (
                        <button
                          key={cell.key}
                          type="button"
                          className={`pgm-cal-day ${
                            cell.muted ? "is-muted" : ""
                          } ${active ? "is-selected" : ""}`}
                          onClick={() => {
                            setShowAllDates(false);
                            setSelectedDate(cell.key);
                            setCalMonth(
                              new Date(
                                Number(cell.key.slice(0, 4)),
                                Number(cell.key.slice(5, 7)) - 1,
                                1
                              )
                            );
                            setCalOpen(false);
                            setPage(1);
                          }}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary w-50 rounded-3"
                      onClick={() => {
                        const todayKey = toDateKey(new Date());
                        setShowAllDates(false);
                        setSelectedDate(todayKey);
                        setCalMonth(
                          new Date(
                            new Date().getFullYear(),
                            new Date().getMonth(),
                            1
                          )
                        );
                        setCalOpen(false);
                        setPage(1);
                      }}
                    >
                      Hari Ini
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-light border w-50 rounded-3"
                      onClick={() => {
                        setShowAllDates(true);
                        setCalOpen(false);
                        setPage(1);
                      }}
                    >
                      Semua
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-muted small py-3">Memuat data pengaduan...</div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Belum ada pengaduan. Klik <strong>+ Buat Pengaduan</strong> untuk
            melaporkan kerusakan di kamar Anda.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table pgm-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Fasilitas</th>
                    <th>Tipe</th>
                    <th>Petugas</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((item) => (
                    <tr key={item._id}>
                      <td className="pgm-name-text">{item._namaFasilitas}</td>
                      <td>
                        <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-1">
                          {item._tipe}
                        </span>
                      </td>
                      <td>{item._namaPetugas}</td>
                      <td>
                        <span
                          className={`badge rounded-pill px-3 py-1 ${getStatusBadge(
                            item._status
                          )}`}
                        >
                          {item._status}
                        </span>
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary rounded-3 px-3"
                          onClick={() => setDetailItem(item)}
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {renderPagination()}
          </>
        )}
      </div>

      {/* Modal Buat Pengaduan */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            className="pgm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              className="pgm-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pgm-modal-head">
                <h6 className="fw-semibold mb-0">Buat Pengaduan Fasilitas</h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowCreateModal(false)}
                />
              </div>

              <form
                onSubmit={handleCreate}
                className="d-flex flex-column flex-grow-1 overflow-hidden"
              >
                <div className="pgm-modal-body small">
                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">
                        Fasilitas Kamar
                      </label>
                      <select
                        className="pgm-select"
                        value={formData.id_fasilitas}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            id_fasilitas: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">-- Pilih Fasilitas Kamar --</option>
                        {roomFasilitasList.map((f) => (
                          <option
                            key={f.id_fasilitas ?? f.id}
                            value={f.id_fasilitas ?? f.id}
                          >
                            {f.nama_fasilitas || f.nama}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">
                        Tipe Kerusakan
                      </label>
                      <select
                        className="pgm-select"
                        value={formData.tipe_kerusakan}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            tipe_kerusakan: e.target.value,
                          })
                        }
                      >
                        <option value="TEKNIS">TEKNIS</option>
                        <option value="NON_TEKNIS">NON_TEKNIS</option>
                      </select>
                    </div>

                    <div className="col-12">
                      <label className="form-label fw-semibold">
                        Deskripsi Kerusakan
                      </label>
                      <textarea
                        rows={4}
                        className="pgm-input"
                        placeholder="Jelaskan kondisi kerusakan fasilitas kamar..."
                        value={formData.deskripsi_pengaduan}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            deskripsi_pengaduan: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="pgm-modal-foot">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary rounded-3 px-4 fw-semibold"
                    disabled={submitting}
                  >
                    {submitting ? "Mengirim..." : "Kirim Pengaduan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Detail Pengaduan */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            className="pgm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              className="pgm-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pgm-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">
                    Detail Pengaduan #{detailItem._id}
                  </h6>
                  <div className="small opacity-85">
                    {detailItem._namaFasilitas} • {detailItem._tipe}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailItem(null)}
                />
              </div>

              <div className="pgm-modal-body small">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <div className="pgm-info-box">
                      <div className="text-muted">Status</div>
                      <div className="fw-semibold">{detailItem._status}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgm-info-box">
                      <div className="text-muted">Petugas Menangani</div>
                      <div className="fw-semibold">
                        {detailItem._namaPetugas}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgm-info-box">
                      <div className="text-muted">Waktu Lapor</div>
                      <div className="fw-semibold">
                        {detailItem._waktuLapor
                          ? String(detailItem._waktuLapor)
                              .replace("T", " ")
                              .slice(0, 19)
                          : "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgm-info-box">
                      <div className="text-muted">Waktu Ditugaskan</div>
                      <div className="fw-semibold">
                        {detailItem._waktuDitugaskan
                          ? String(detailItem._waktuDitugaskan)
                              .replace("T", " ")
                              .slice(0, 19)
                          : "Belum ditugaskan"}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="pgm-info-box">
                      <div className="text-muted">Deskripsi Kerusakan</div>
                      <div className="fw-medium mt-1">
                        {detailItem.deskripsi_pengaduan || "-"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pgm-modal-foot">
                <button
                  type="button"
                  className="btn btn-primary rounded-3 px-4 fw-semibold"
                  onClick={() => setDetailItem(null)}
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default PengaduanMahasiswa;