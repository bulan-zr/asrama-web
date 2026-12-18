import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./PengaduanAdmin.css";

const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const PENUGASAN_API = "http://localhost:3000/api/petugas-pengaduan";
const PETUGAS_API = "http://localhost:3000/api/petugas";

const PAGE_SIZE = 6;
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const pad2 = (n) => String(n).padStart(2, "0");
const toDateKey = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function PengaduanAdmin() {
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
  const [petugasList, setPetugasList] = useState([]);

  const [selectedPetugasMap, setSelectedPetugasMap] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | MENUNGGU | PROSES | SELESAI | BELUM_SELESAI
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showAllDates, setShowAllDates] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [page, setPage] = useState(1);

  const [detailItem, setDetailItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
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

  const normalizeTipe = (raw) => {
    const s = String(raw || "").trim().toUpperCase().replace("-", "_");
    return s.includes("NON") ? "NON_TEKNIS" : "TEKNIS";
  };

  const extractDateKey = (raw) => {
    if (!raw) return "";
    const m = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? "" : toDateKey(d);
  };

  const parseTimestamp = (raw) => {
    if (!raw) return 0;
    const t = new Date(raw).getTime();
    return Number.isNaN(t) ? 0 : t;
  };

  const formatTimestamp = (raw) => {
    if (!raw) return "-";
    return String(raw).replace("T", " ").slice(0, 19);
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resPg, resTn, resPt] = await Promise.all([
        fetch(PENGADUAN_API, { headers }),
        fetch(PENUGASAN_API, { headers }).catch(() => null),
        fetch(PETUGAS_API, { headers }).catch(() => null),
      ]);

      const dPg = await resPg.json();
      if (!resPg.ok) {
        throw new Error(dPg.message || dPg.error || "Gagal memuat pengaduan");
      }
      setPengaduanList(Array.isArray(dPg) ? dPg : dPg.data || []);

      if (resTn?.ok) {
        const dTn = await resTn.json();
        setPenugasanList(Array.isArray(dTn) ? dTn : dTn.data || []);
      }
      if (resPt?.ok) {
        const dPt = await resPt.json();
        setPetugasList(Array.isArray(dPt) ? dPt : dPt.data || []);
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pengaduan & tugas",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const enrichedList = useMemo(() => {
    const mapped = pengaduanList.map((pg) => {
      const idPg = pg.id_pengaduan ?? pg.id;
      const tugas = penugasanList.find(
        (t) => String(t.id_pengaduan) === String(idPg)
      );

      const tipeKerusakan = normalizeTipe(
        pg.tipe_kerusakan || pg.jenis_kerusakan || pg.kategori_kerusakan
      );

      const rawPgStatus = String(
        pg.status || pg.status_pengaduan || "MENUNGGU"
      ).toUpperCase();
      const rawTugasStatus = String(
        tugas?.status_penugasan || tugas?.status || ""
      ).toUpperCase();

      let statusOtomatis = "MENUNGGU";
      if (rawPgStatus === "SELESAI" || rawTugasStatus === "SELESAI") {
        statusOtomatis = "SELESAI";
      } else if (
        tugas ||
        rawPgStatus === "PROSES" ||
        rawPgStatus === "DIPROSES"
      ) {
        statusOtomatis = "PROSES";
      }

      const petugasCocok = petugasList.find(
        (pt) =>
          String(pt.id_petugas ?? pt.id) ===
          String(tugas?.id_petugas ?? tugas?.petugas_id ?? "")
      );

      const waktuLaporRaw =
        pg.waktu_lapor || pg.tanggal_pengaduan || pg.created_at || "";

      return {
        ...pg,
        _id: idPg,
        _tipe: tipeKerusakan,
        _status: statusOtomatis,
        _dateKey: extractDateKey(waktuLaporRaw),
        _waktuLapor: waktuLaporRaw,
        _sortTs: parseTimestamp(waktuLaporRaw),
        _tugas: tugas || null,
        _namaPetugas: petugasCocok?.nama || tugas?.nama_petugas || null,
        _waktuDitugaskan:
          tugas?.waktu_ditugaskan ||
          tugas?.tanggal_mulai ||
          tugas?.created_at ||
          null,
      };
    });

    // Urutkan dari yang terbaru
    return mapped.sort((a, b) => {
      if (b._sortTs !== a._sortTs) return b._sortTs - a._sortTs;
      return Number(b._id || 0) - Number(a._id || 0);
    });
  }, [pengaduanList, penugasanList, petugasList]);

  const getAvailablePetugas = (tipeKerusakan) => {
    const targetDbTipe =
      tipeKerusakan === "NON_TEKNIS" ? "NON-TEKNISI" : "TEKNISI";
    return petugasList.filter((pt) => {
      const ptTipe = String(pt.tipe_petugas || "")
        .trim()
        .toUpperCase()
        .replace("_", "-");
      const ptStatus = String(pt.status_petugas || "TERSEDIA").toUpperCase();
      return ptTipe === targetDbTipe && ptStatus === "TERSEDIA";
    });
  };

  const handleSetujui = async (item) => {
    const idPetugas =
      selectedPetugasMap[item._id] || item._tugas?.id_petugas || "";
    if (!idPetugas) {
      setAlertMsg({
        type: "warning",
        text: "Pilih petugas yang cocok terlebih dahulu sebelum menyetujui.",
      });
      return;
    }

    setSavingId(item._id);
    setAlertMsg(null);
    const adminId = currentUser?.id_admin ?? currentUser?.id ?? null;

    try {
      const resTn = await fetch(PENUGASAN_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          id_pengaduan: item._id,
          id_petugas: Number(idPetugas),
          id_admin: adminId,
        }),
      });
      const dTn = await resTn.json().catch(() => ({}));
      if (!resTn.ok) {
        throw new Error(dTn.message || dTn.error || "Gagal menyimpan penugasan");
      }

      await fetch(`${PENGADUAN_API}/${item._id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          nim: item.nim,
          id_fasilitas: item.id_fasilitas,
          deskripsi_pengaduan: item.deskripsi_pengaduan,
          status: "PROSES",
          id_admin: adminId,
        }),
      }).catch(() => null);

      setAlertMsg({
        type: "success",
        text: `Pengaduan #${item._id} disetujui dan berstatus PROSES.`,
      });
      setDetailItem(null);
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal menyetujui pengaduan",
      });
    } finally {
      setSavingId(null);
    }
  };

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedList.filter((item) => {
      if (
        !showAllDates &&
        selectedDate &&
        item._dateKey &&
        item._dateKey !== selectedDate
      ) {
        return false;
      }

      if (statusFilter === "MENUNGGU" && item._status !== "MENUNGGU") {
        return false;
      }
      if (statusFilter === "PROSES" && item._status !== "PROSES") {
        return false;
      }
      if (statusFilter === "SELESAI" && item._status !== "SELESAI") {
        return false;
      }
      if (statusFilter === "BELUM_SELESAI" && item._status === "SELESAI") {
        return false;
      }

      if (!q) return true;
      return (
        String(item.nim || "").toLowerCase().includes(q) ||
        String(item.nama_mahasiswa || item.nama_pelapor || "")
          .toLowerCase()
          .includes(q) ||
        String(item.nama_fasilitas || "").toLowerCase().includes(q) ||
        String(item.deskripsi_pengaduan || "").toLowerCase().includes(q) ||
        String(item._namaPetugas || "").toLowerCase().includes(q) ||
        String(item.no_kamar || "").toLowerCase().includes(q)
      );
    });
  }, [enrichedList, showAllDates, selectedDate, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredList.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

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
      <div className="pgd-pagination-wrap">
        <div className="pgd-pagination">
          <button
            type="button"
            className="pgd-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="pgd-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="pgd-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`pgd-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="pgd-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="pgd-page-btn"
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
      className="pgd-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="pgd-hero mb-4">
        <div className="pgd-hero-row">
          <div>
            <div className="pgd-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Pengaduan &amp; Tugas Petugas</h3>
            <p className="pgd-hero-sub small mb-0">
              Kelola laporan fasilitas harian, setujui penugasan petugas, dan
              pantau status hingga selesai.
            </p>
          </div>

          <div className="pgd-date-pill">
            <div className="pgd-date-label">Hari Ini</div>
            <div className="pgd-date-val">{todayFormatted}</div>
          </div>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="pgd-card p-4">
        <div className="row g-2 mb-4">
          <div className="col-md-5">
            <input
              type="text"
              className="pgd-input"
              placeholder="Cari pelapor, NIM, fasilitas, kamar, atau petugas..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-3">
            <select
              className="pgd-select"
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
            <div className="pgd-calendar-wrap">
              <button
                type="button"
                className="pgd-calendar-btn"
                onClick={() => setCalOpen((prev) => !prev)}
              >
                <span>
                  {showAllDates ? "Semua Tanggal" : `Tanggal: ${selectedDate}`}
                </span>
                <span>📅</span>
              </button>

              {calOpen && (
                <div className="pgd-calendar-popover">
                  <div className="pgd-cal-head">
                    <button
                      type="button"
                      className="pgd-cal-nav"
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
                      className="pgd-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="pgd-cal-grid mb-2">
                    {DOW.map((d) => (
                      <div key={d} className="pgd-cal-dow">
                        {d}
                      </div>
                    ))}
                    {calendarCells.map((cell) => {
                      const active = !showAllDates && cell.key === selectedDate;
                      return (
                        <button
                          key={cell.key}
                          type="button"
                          className={`pgd-cal-day ${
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
            Tidak ada pengaduan untuk filter ini.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table pgd-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Pelapor</th>
                    <th>Fasilitas</th>
                    <th>Petugas Cocok</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((item) => {
                    const cocokList = getAvailablePetugas(item._tipe);
                    const isMenunggu = item._status === "MENUNGGU";
                    const selectedVal =
                      selectedPetugasMap[item._id] ??
                      item._tugas?.id_petugas ??
                      "";

                    return (
                      <tr key={item._id}>
                        <td>
                          <div className="pgd-name-text">
                            {item.nama_mahasiswa ||
                              item.nama_pelapor ||
                              `NIM ${item.nim || "-"}`}
                          </div>
                          <div className="text-muted small">
                            Kamar {item.no_kamar || `#${item.id_kamar || "-"}`}
                          </div>
                        </td>

                        <td>
                          <div className="fw-medium">
                            {item.nama_fasilitas ||
                              `Fasilitas #${item.id_fasilitas || "-"}`}
                          </div>
                          <span className="badge bg-primary-subtle text-primary rounded-pill px-2 py-1 mt-1">
                            {item._tipe}
                          </span>
                        </td>

                        <td>
                          {isMenunggu ? (
                            <select
                              className="pgd-select-petugas"
                              value={selectedVal}
                              onChange={(e) =>
                                setSelectedPetugasMap((prev) => ({
                                  ...prev,
                                  [item._id]: e.target.value,
                                }))
                              }
                            >
                              <option value="">
                                -- Pilih{" "}
                                {item._tipe === "NON_TEKNIS"
                                  ? "NON-TEKNISI"
                                  : "TEKNISI"}{" "}
                                --
                              </option>
                              {cocokList.map((pt) => (
                                <option
                                  key={pt.id_petugas ?? pt.id}
                                  value={pt.id_petugas ?? pt.id}
                                >
                                  {pt.nama}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="fw-medium">
                              {item._namaPetugas || "Sudah Ditugaskan"}
                            </span>
                          )}
                        </td>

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
                          <div className="pgd-actions">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary rounded-3 px-3"
                              onClick={() => setDetailItem(item)}
                            >
                              Detail
                            </button>
                            {isMenunggu && (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary rounded-3 px-3"
                                disabled={savingId === item._id}
                                onClick={() => handleSetujui(item)}
                              >
                                {savingId === item._id ? "..." : "Setujui"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {renderPagination()}
          </>
        )}
      </div>

      <AnimatePresence>
        {detailItem && (
          <motion.div
            className="pgd-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              className="pgd-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pgd-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">
                    Detail Pengaduan #{detailItem._id}
                  </h6>
                  <div className="small opacity-85">
                    {detailItem.nama_fasilitas ||
                      `Fasilitas #${detailItem.id_fasilitas || "-"}`}{" "}
                    • {detailItem._tipe}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailItem(null)}
                />
              </div>

              <div className="pgd-modal-body small">
                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <div className="pgd-info-box">
                      <div className="text-muted">Pelapor &amp; NIM</div>
                      <div className="fw-semibold">
                        {detailItem.nama_mahasiswa ||
                          detailItem.nama_pelapor ||
                          "-"}{" "}
                        ({detailItem.nim || "-"})
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgd-info-box">
                      <div className="text-muted">ID Fasilitas &amp; Kamar</div>
                      <div className="fw-semibold">
                        #{detailItem.id_fasilitas || "-"} • Kamar{" "}
                        {detailItem.no_kamar || `#${detailItem.id_kamar || "-"}`}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgd-info-box">
                      <div className="text-muted">Status</div>
                      <div className="fw-semibold">{detailItem._status}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgd-info-box">
                      <div className="text-muted">ID Admin Penyetuju</div>
                      <div className="fw-semibold">
                        {detailItem.id_admin || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgd-info-box">
                      <div className="text-muted">Waktu Lapor</div>
                      <div className="fw-semibold">
                        {formatTimestamp(detailItem._waktuLapor)}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="pgd-info-box">
                      <div className="text-muted">
                        Petugas &amp; Waktu Ditugaskan
                      </div>
                      <div className="fw-semibold">
                        {detailItem._namaPetugas
                          ? `${detailItem._namaPetugas} (${formatTimestamp(
                              detailItem._waktuDitugaskan
                            )})`
                          : "Belum ditugaskan"}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="pgd-info-box">
                      <div className="text-muted">Deskripsi Pengaduan</div>
                      <div className="fw-medium mt-1">
                        {detailItem.deskripsi_pengaduan || "-"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pgd-modal-foot">
                {detailItem._status === "MENUNGGU" && (
                  <button
                    type="button"
                    className="btn btn-success rounded-3 px-4 fw-semibold"
                    disabled={savingId === detailItem._id}
                    onClick={() => handleSetujui(detailItem)}
                  >
                    {savingId === detailItem._id ? "Menyimpan..." : "Setujui"}
                  </button>
                )}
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

export default PengaduanAdmin;