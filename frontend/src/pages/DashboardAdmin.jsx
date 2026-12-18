import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./DashboardAdmin.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";
const PENGADUAN_API = "http://localhost:3000/api/pengaduan";

const PAGE_SIZE = 6;
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const pad2 = (n) => String(n).padStart(2, "0");
const toDateKey = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function DashboardAdmin() {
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

  const [gedungList, setGedungList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [pemesananList, setPemesananList] = useState([]);
  const [pembayaranList, setPembayaranList] = useState([]);
  const [pengaduanList, setPengaduanList] = useState([]);

  const [nowClock, setNowClock] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showAllDates, setShowAllDates] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [page, setPage] = useState(1);

  const [showGedungModal, setShowGedungModal] = useState(false);
  const [detailLog, setDetailLog] = useState(null);
  const [loading, setLoading] = useState(true);

  const calRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNowClock(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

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

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};
      try {
        const [resG, resK, resOrd, resPay, resPg] = await Promise.all([
          fetch(GEDUNG_API, { headers }).catch(() => null),
          fetch(KAMAR_API, { headers }).catch(() => null),
          fetch(PEMESANAN_API, { headers }).catch(() => null),
          fetch(PEMBAYARAN_API, { headers }).catch(() => null),
          fetch(PENGADUAN_API, { headers }).catch(() => null),
        ]);

        const parseArr = async (res) => {
          if (!res?.ok) return [];
          const d = await res.json().catch(() => []);
          return Array.isArray(d) ? d : d.data || [];
        };

        const [g, k, ord, pay, pg] = await Promise.all([
          parseArr(resG),
          parseArr(resK),
          parseArr(resOrd),
          parseArr(resPay),
          parseArr(resPg),
        ]);

        setGedungList(g);
        setKamarList(k);
        setPemesananList(ord);
        setPembayaranList(pay);
        setPengaduanList(pg);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  // Filter gedung yang dipegang admin jika ada id_admin / assigned_gedung
  const handledGedung = useMemo(() => {
    const adminId = currentUser?.id_admin ?? currentUser?.id;
    if (!adminId) return gedungList;
    const filtered = gedungList.filter(
      (g) => g.id_admin == null || String(g.id_admin) === String(adminId)
    );
    return filtered.length > 0 ? filtered : gedungList;
  }, [gedungList, currentUser]);

  const handledGedungIds = useMemo(
    () => new Set(handledGedung.map((g) => String(g.id_gedung ?? g.id))),
    [handledGedung]
  );

  const kamarMap = useMemo(() => {
    const map = {};
    kamarList.forEach((k) => {
      map[String(k.id_kamar ?? k.id)] = k;
    });
    return map;
  }, [kamarList]);

  const pemesananMap = useMemo(() => {
    const map = {};
    pemesananList.forEach((o) => {
      map[String(o.id_pemesanan ?? o.id)] = o;
    });
    return map;
  }, [pemesananList]);

  const isInHandledGedung = (idKamar) => {
    if (!handledGedungIds.size || !idKamar) return true;
    const k = kamarMap[String(idKamar)];
    if (!k) return true;
    return handledGedungIds.has(String(k.id_gedung));
  };

  const scopedPemesanan = useMemo(
    () => pemesananList.filter((o) => isInHandledGedung(o.id_kamar)),
    [pemesananList, kamarMap, handledGedungIds]
  );

  const scopedPembayaran = useMemo(
    () =>
      pembayaranList.filter((p) => {
        const ord = pemesananMap[String(p.id_pemesanan)] || {};
        return isInHandledGedung(p.id_kamar ?? ord.id_kamar);
      }),
    [pembayaranList, pemesananMap, kamarMap, handledGedungIds]
  );

  const scopedPengaduan = useMemo(
    () => pengaduanList.filter((pg) => isInHandledGedung(pg.id_kamar)),
    [pengaduanList, kamarMap, handledGedungIds]
  );

  const totalKamarTerdaftar = useMemo(() => {
    if (!handledGedungIds.size) return kamarList.length;
    return kamarList.filter((k) =>
      handledGedungIds.has(String(k.id_gedung))
    ).length;
  }, [kamarList, handledGedungIds]);

  const activityLogs = useMemo(() => {
    const rows = [];

    scopedPemesanan.forEach((o) => {
      const rawDate = o.created_at || o.tanggal_mulai || "";
      rows.push({
        id: `ord-${o.id_pemesanan ?? o.id}`,
        type: "PEMESANAN",
        title: `Pemesanan Kamar (${o.nim || "-"})`,
        summary: `Status: ${o.status_pemesanan || o.status || "TERJADWAL"}`,
        rawDate,
        dateKey: extractDateKey(rawDate),
        ts: parseTs(rawDate),
        meta: o,
      });
    });

    scopedPembayaran.forEach((p) => {
      const rawDate = p.tanggal_bayar || p.periode_tagihan || "";
      rows.push({
        id: `pay-${p.id_pembayaran ?? p.id}`,
        type: "TRANSAKSI",
        title: `Pembayaran (${p.metode_pembayaran || "TRANSFER"})`,
        summary: `Rp ${Number(p.nominal || 0).toLocaleString("id-ID")} • ${
          p.status_pembayaran || "BELUM_BAYAR"
        }`,
        rawDate,
        dateKey: extractDateKey(rawDate),
        ts: parseTs(rawDate),
        meta: p,
      });
    });

    scopedPengaduan.forEach((pg) => {
      const rawDate = pg.waktu_lapor || pg.tanggal_pengaduan || pg.created_at || "";
      rows.push({
        id: `pgd-${pg.id_pengaduan ?? pg.id}`,
        type: "PENGADUAN",
        title: `Pengaduan: ${pg.nama_fasilitas || "Fasilitas"}`,
        summary: `Status: ${pg.status || pg.status_pengaduan || "MENUNGGU"}`,
        rawDate,
        dateKey: extractDateKey(rawDate),
        ts: parseTs(rawDate),
        meta: pg,
      });
    });

    return rows.sort((a, b) => b.ts - a.ts);
  }, [scopedPemesanan, scopedPembayaran, scopedPengaduan]);

  const filteredLogs = useMemo(() => {
    if (showAllDates || !selectedDate) return activityLogs;
    return activityLogs.filter(
      (item) => !item.dateKey || item.dateKey === selectedDate
    );
  }, [activityLogs, showAllDates, selectedDate]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleLogs = filteredLogs.slice(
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

  const tanggalLabel = nowClock.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const jamLabel = `${nowClock.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;

  return (
    <motion.div
      className="dsa-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri */}
      <div className="dsa-hero mb-4">
        <div className="dsa-hero-row">
          <div>
            <div className="dsa-hero-badge">
              ADMIN GEDUNG • {handledGedung.length} Gedung Dipegang
            </div>
            <h3 className="fw-bold mb-1">
              Halo, {currentUser?.nama || "Admin"}!
            </h3>
            <p className="dsa-hero-sub small mb-0">
              Ringkasan pemesanan, transaksi, dan pengaduan pada gedung yang
              kamu kelola.
            </p>
          </div>

          <div className="dsa-date-pill">
            <div className="dsa-date-label">Hari Ini</div>
            <div className="dsa-date-val">{tanggalLabel}</div>
            <div className="dsa-date-time">Pukul {jamLabel}</div>
          </div>
        </div>
      </div>

      {/* 4 KPI Card */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <div className="dsa-kpi-card">
            <div className="dsa-kpi-title">Gedung yang Dipegang</div>
            <div className="dsa-kpi-val">{handledGedung.length} Gedung</div>
            <div className="dsa-kpi-foot">
              <span>{totalKamarTerdaftar} kamar terdaftar</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-primary rounded-3 py-0 px-2"
                onClick={() => setShowGedungModal(true)}
              >
                Detail
              </button>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="dsa-kpi-card is-teal">
            <div className="dsa-kpi-title">Pemesanan di Gedung Ini</div>
            <div className="dsa-kpi-val">{scopedPemesanan.length}</div>
            <div className="dsa-kpi-foot">
              <span>Data pemesanan masuk</span>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="dsa-kpi-card is-amber">
            <div className="dsa-kpi-title">Transaksi di Gedung Ini</div>
            <div className="dsa-kpi-val">{scopedPembayaran.length}</div>
            <div className="dsa-kpi-foot">
              <span>Catatan pembayaran</span>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="dsa-kpi-card is-rose">
            <div className="dsa-kpi-title">Pengaduan di Gedung Ini</div>
            <div className="dsa-kpi-val">{scopedPengaduan.length}</div>
            <div className="dsa-kpi-foot">
              <span>Laporan penghuni gedung</span>
            </div>
          </div>
        </div>
      </div>

      {/* Log Aktivitas Gedung + Kalender */}
      <div className="dsa-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
          <div>
            <h5 className="fw-bold mb-0">Log Aktivitas Gedung</h5>
            <div className="text-muted small">
              {showAllDates
                ? "Menampilkan seluruh aktivitas gedung"
                : `Aktivitas tanggal ${selectedDate}`}
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
              {filteredLogs.length} Aktivitas
            </span>

            <div className="dsa-calendar-wrap" ref={calRef}>
              <button
                type="button"
                className="dsa-calendar-btn"
                onClick={() => setCalOpen((prev) => !prev)}
              >
                <span>
                  {showAllDates ? "Semua Tanggal" : `Tanggal: ${selectedDate}`}
                </span>
                <span>📅</span>
              </button>

              {calOpen && (
                <div className="dsa-calendar-popover">
                  <div className="dsa-cal-head">
                    <button
                      type="button"
                      className="dsa-cal-nav"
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
                      className="dsa-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="dsa-cal-grid mb-2">
                    {DOW.map((d) => (
                      <div key={d} className="dsa-cal-dow">
                        {d}
                      </div>
                    ))}
                    {calendarCells.map((cell) => {
                      const active = !showAllDates && cell.key === selectedDate;
                      return (
                        <button
                          key={cell.key}
                          type="button"
                          className={`dsa-cal-day ${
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
          <div className="text-muted small py-3">Memuat log aktivitas...</div>
        ) : visibleLogs.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Belum ada aktivitas pada tanggal ini.
          </div>
        ) : (
          <>
            <div className="d-flex flex-column gap-2">
              {visibleLogs.map((log) => {
                const isPay = log.type === "TRANSAKSI";
                const isPgd = log.type === "PENGADUAN";

                return (
                  <div
                    key={log.id}
                    className={`dsa-log-item ${
                      isPay ? "is-transaksi" : isPgd ? "is-pengaduan" : ""
                    }`}
                  >
                    <div className="d-flex flex-wrap align-items-center gap-3">
                      <span
                        className={`dsa-log-tag ${
                          isPay
                            ? "is-transaksi"
                            : isPgd
                            ? "is-pengaduan"
                            : ""
                        }`}
                      >
                        {log.type}
                      </span>
                      <div>
                        <div className="fw-semibold small text-dark">
                          {log.title}
                        </div>
                        <div className="text-muted small">{log.summary}</div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-3">
                      <span className="text-muted small">
                        {log.dateKey || "-"}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary rounded-3 px-3"
                        onClick={() => setDetailLog(log)}
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="dsa-pagination-wrap">
                <div className="dsa-pagination">
                  <button
                    type="button"
                    className="dsa-page-btn"
                    disabled={curPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (num) => (
                      <button
                        key={num}
                        type="button"
                        className={`dsa-page-btn ${
                          curPage === num ? "is-active" : ""
                        }`}
                        onClick={() => setPage(num)}
                      >
                        {num}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    className="dsa-page-btn"
                    disabled={curPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    ›
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Detail Gedung yang Dipegang */}
      <AnimatePresence>
        {showGedungModal && (
          <motion.div
            className="dsa-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowGedungModal(false)}
          >
            <motion.div
              className="dsa-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="dsa-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">Gedung yang Dipegang</h6>
                  <div className="small opacity-85">
                    {currentUser?.nama || "Admin"} • {handledGedung.length}{" "}
                    gedung
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowGedungModal(false)}
                />
              </div>

              <div className="dsa-modal-body small">
                {handledGedung.length === 0 ? (
                  <div className="text-muted">Belum ada gedung terdaftar.</div>
                ) : (
                  <div className="row g-3">
                    {handledGedung.map((g) => {
                      const gid = g.id_gedung ?? g.id;
                      const jmlKamar = kamarList.filter(
                        (k) => String(k.id_gedung) === String(gid)
                      ).length;
                      return (
                        <div className="col-sm-6" key={gid}>
                          <div className="dsa-info-box">
                            <div className="fw-semibold text-dark">
                              {g.nama_gedung || `Gedung ${g.kode_gedung}`}
                            </div>
                            <div className="text-muted mt-1">
                              Kode: {g.kode_gedung || "-"} • {jmlKamar} kamar
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="dsa-modal-foot">
                <button
                  type="button"
                  className="btn btn-primary rounded-3 px-4 fw-semibold"
                  onClick={() => setShowGedungModal(false)}
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Detail Aktivitas */}
      <AnimatePresence>
        {detailLog && (
          <motion.div
            className="dsa-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailLog(null)}
          >
            <motion.div
              className="dsa-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="dsa-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">Detail {detailLog.type}</h6>
                  <div className="small opacity-85">{detailLog.title}</div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailLog(null)}
                />
              </div>

              <div className="dsa-modal-body small">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <div className="dsa-info-box">
                      <div className="text-muted">Jenis Aktivitas</div>
                      <div className="fw-semibold">{detailLog.type}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="dsa-info-box">
                      <div className="text-muted">Tanggal</div>
                      <div className="fw-semibold">
                        {String(detailLog.rawDate || "-")
                          .replace("T", " ")
                          .slice(0, 19)}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="dsa-info-box">
                      <div className="text-muted">Ringkasan</div>
                      <div className="fw-semibold">{detailLog.summary}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="dsa-modal-foot">
                <button
                  type="button"
                  className="btn btn-primary rounded-3 px-4 fw-semibold"
                  onClick={() => setDetailLog(null)}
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

export default DashboardAdmin;