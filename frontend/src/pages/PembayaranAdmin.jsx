import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./PembayaranAdmin.css";

const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";

const PAGE_SIZE = 6;
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const pad2 = (n) => String(n).padStart(2, "0");
const toDateKey = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const extractDateKey = (raw) => {
  if (!raw) return "";
  const m = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? "" : toDateKey(d);
};

function PembayaranAdmin() {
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

  const [transaksiList, setTransaksiList] = useState([]);
  const [pemesananMap, setPemesananMap] = useState({});
  const [kamarMap, setKamarMap] = useState({});
  const [gedungMap, setGedungMap] = useState({});

  const [activeTab, setActiveTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showAllDates, setShowAllDates] = useState(true);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const calRef = useRef(null);

  const [detailItem, setDetailItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, []);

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

  const isUrl = (val) => /^https?:\/\//i.test(String(val || "").trim());
  const isImageProof = (val) => {
    const s = String(val || "").trim().toLowerCase();
    return (
      s.startsWith("data:image/") ||
      /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/.test(s)
    );
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resPay, resOrd, resKam, resGed] = await Promise.all([
        fetch(PEMBAYARAN_API, { headers }),
        fetch(PEMESANAN_API, { headers }).catch(() => null),
        fetch(KAMAR_API, { headers }).catch(() => null),
        fetch(GEDUNG_API, { headers }).catch(() => null),
      ]);

      const dataPay = await resPay.json();
      if (!resPay.ok) {
        throw new Error(
          dataPay.message || dataPay.error || "Gagal memuat data pembayaran"
        );
      }
      setTransaksiList(Array.isArray(dataPay) ? dataPay : dataPay.data || []);

      if (resOrd?.ok) {
        const dOrd = await resOrd.json();
        const rowsOrd = Array.isArray(dOrd) ? dOrd : dOrd.data || [];
        const pMap = {};
        rowsOrd.forEach((o) => {
          pMap[String(o.id_pemesanan ?? o.id)] = o;
        });
        setPemesananMap(pMap);
      }

      if (resKam?.ok) {
        const dKam = await resKam.json();
        const rowsKam = Array.isArray(dKam) ? dKam : dKam.data || [];
        const kMap = {};
        rowsKam.forEach((k) => {
          kMap[String(k.id_kamar ?? k.id)] = k;
        });
        setKamarMap(kMap);
      }

      if (resGed?.ok) {
        const dGed = await resGed.json();
        const rowsGed = Array.isArray(dGed) ? dGed : dGed.data || [];
        const gMap = {};
        rowsGed.forEach((g) => {
          gMap[String(g.id_gedung ?? g.id)] = g;
        });
        setGedungMap(gMap);
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Tidak dapat terhubung ke server",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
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

  const enrichedList = useMemo(() => {
    const now = Date.now();
    return transaksiList.map((item) => {
      const ord = pemesananMap[String(item.id_pemesanan)] || {};
      const kamar = kamarMap[String(item.id_kamar ?? ord.id_kamar)] || {};
      const gedung =
        gedungMap[String(item.id_gedung ?? kamar.id_gedung)] || {};

      const rawStatus = String(
        item.status_pembayaran || "BELUM_BAYAR"
      ).toUpperCase();
      const batasRaw = ord.batas_waktu_bayar || item.batas_waktu_bayar || null;
      const batasDate = batasRaw ? new Date(batasRaw) : null;
      const isOverdue =
        rawStatus !== "LUNAS" &&
        batasDate &&
        !Number.isNaN(batasDate.getTime()) &&
        now > batasDate.getTime();

      // Otomatis dianggap TERLAMBAT jika sudah melewati batas waktu bayar
      const effectiveStatus = isOverdue ? "TERLAMBAT" : rawStatus;

      return {
        ...item,
        _id: item.id_pembayaran ?? item.id,
        _rawStatus: rawStatus,
        _status: effectiveStatus,
        _isOverdue: Boolean(isOverdue || rawStatus === "TERLAMBAT"),
        _batasWaktu: batasRaw,
        _kodeGedung: item.kode_gedung || gedung.kode_gedung || "-",
        _noKamar: item.no_kamar || kamar.no_kamar || ord.id_kamar || "-",
        _bukti: item.bukti_bayar || item.bukti_pembayaran || "",
      };
    });
  }, [transaksiList, pemesananMap, kamarMap, gedungMap]);

  const handleVerifikasiLunas = async (item) => {
    if (item._isOverdue) {
      setAlertMsg({
        type: "danger",
        text: `Pembayaran #${item._id} sudah melewati batas waktu dan berstatus TERLAMBAT.`,
      });
      return;
    }

    if (
      !window.confirm(
        `Verifikasi pembayaran #${item._id} (${
          item.nama_mahasiswa || item.nim
        }) menjadi LUNAS?`
      )
    ) {
      return;
    }

    setUpdatingId(item._id);
    setAlertMsg(null);
    const adminId = currentUser?.id_admin ?? currentUser?.id ?? null;

    try {
      const res = await fetch(`${PEMBAYARAN_API}/${item._id}/verifikasi`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          status_pembayaran: "LUNAS",
          id_admin: adminId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal memverifikasi pembayaran"
        );
      }

      setAlertMsg({
        type: "success",
        text: `Pembayaran #${item._id} berhasil diverifikasi menjadi LUNAS.`,
      });
      setDetailItem(null);
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat verifikasi pembayaran",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const stats = useMemo(() => {
    const semua = enrichedList.length;
    const menunggu = enrichedList.filter(
      (i) => i._status === "MENUNGGU_VERIFIKASI"
    ).length;
    const belum = enrichedList.filter((i) => i._status === "BELUM_BAYAR").length;
    const lunas = enrichedList.filter((i) => i._status === "LUNAS").length;
    const terlambat = enrichedList.filter(
      (i) => i._status === "TERLAMBAT"
    ).length;
    return { semua, menunggu, belum, lunas, terlambat };
  }, [enrichedList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedList.filter((item) => {
      const cocokTab = activeTab === "ALL" || item._status === activeTab;
      const itemDate =
        extractDateKey(item.tanggal_bayar) ||
        extractDateKey(item.periode_tagihan);
      if (
        !showAllDates &&
        selectedDate &&
        itemDate &&
        itemDate !== selectedDate
      ) {
        return false;
      }
      const cocokCari =
        !q ||
        String(item.nama_mahasiswa || "").toLowerCase().includes(q) ||
        String(item.nim || "").toLowerCase().includes(q) ||
        String(item._noKamar || "").toLowerCase().includes(q) ||
        String(item._kodeGedung || "").toLowerCase().includes(q) ||
        String(item._bukti || "").toLowerCase().includes(q);
      return cocokTab && cocokCari;
    });
  }, [enrichedList, activeTab, searchQuery, showAllDates, selectedDate]);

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

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredList.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

  const getBadgeStatus = (s) => {
    if (s === "LUNAS") return "bg-success-subtle text-success";
    if (s === "MENUNGGU_VERIFIKASI")
      return "bg-warning-subtle text-warning-emphasis";
    if (s === "TERLAMBAT") return "bg-danger-subtle text-danger";
    return "bg-secondary-subtle text-secondary";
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
      <div className="byr-pagination-wrap">
        <div className="byr-pagination">
          <button
            type="button"
            className="byr-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="byr-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="byr-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`byr-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="byr-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="byr-page-btn"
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
      className="byr-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri + Tanggal Hari Ini di Kanan */}
      <div className="byr-hero mb-4">
        <div className="byr-hero-row">
          <div>
            <div className="byr-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Verifikasi Pembayaran</h3>
            <p className="byr-hero-sub small mb-0">
              Periksa bukti pembayaran di menu detail. Transaksi yang melewati
              batas waktu otomatis berstatus TERLAMBAT.
            </p>
          </div>

          <div className="byr-date-pill">
            <div className="byr-date-label">Hari Ini</div>
            <div className="byr-date-val">{todayFormatted}</div>
          </div>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="byr-card p-4">
        {/* Tabs Status */}
        <div className="d-flex flex-wrap gap-2 mb-3">
          {[
            ["ALL", "Semua", stats.semua],
            ["MENUNGGU_VERIFIKASI", "Menunggu Verifikasi", stats.menunggu],
            ["BELUM_BAYAR", "Belum Bayar", stats.belum],
            ["LUNAS", "Lunas", stats.lunas],
            ["TERLAMBAT", "Terlambat", stats.terlambat],
          ].map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              className={`byr-tab-btn ${activeTab === key ? "is-active" : ""}`}
              onClick={() => {
                setActiveTab(key);
                setPage(1);
              }}
            >
              {label} <span className="byr-tab-count">{count}</span>
            </button>
          ))}
        </div>

        {/* Search Manual + Kalender */}
        <div className="row g-2 mb-4">
          <div className="col-md-8">
            <input
              type="text"
              className="form-control byr-input"
              placeholder="Cari NIM, nama mahasiswa, atau kamar..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-4" ref={calRef}>
            <div className="byr-calendar-wrap">
              <button
                type="button"
                className="byr-calendar-btn"
                onClick={() => setCalOpen((prev) => !prev)}
              >
                <span>
                  {showAllDates ? "Semua Tanggal" : `Tanggal: ${selectedDate}`}
                </span>
                <span>📅</span>
              </button>

              {calOpen && (
                <div className="byr-calendar-popover">
                  <div className="byr-cal-head">
                    <button
                      type="button"
                      className="byr-cal-nav"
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
                      className="byr-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="byr-cal-grid mb-2">
                    {DOW.map((d) => (
                      <div key={d} className="byr-cal-dow">{d}</div>
                    ))}
                    {calendarCells.map((cell) => (
                      <button
                        key={cell.key}
                        type="button"
                        className={`byr-cal-day ${cell.muted ? "is-muted" : ""} ${
                          !showAllDates && cell.key === selectedDate
                            ? "is-selected"
                            : ""
                        }`}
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
                    ))}
                  </div>

                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary w-50 rounded-3"
                      onClick={() => {
                        const now = new Date();
                        const todayKey = toDateKey(now);
                        setShowAllDates(false);
                        setSelectedDate(todayKey);
                        setCalMonth(
                          new Date(now.getFullYear(), now.getMonth(), 1)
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

        {/* Tabel Ringkas: NIM | Nama | Kamar | Nominal | Metode | Status | Aksi */}
        {loading ? (
          <div className="text-muted small py-3">
            Memuat transaksi pembayaran...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Tidak ada transaksi pembayaran yang sesuai.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table byr-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>NIM</th>
                    <th>Nama</th>
                    <th>Kamar</th>
                    <th>Nominal</th>
                    <th>Metode</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((item) => (
                    <tr key={item._id}>
                      <td>{item.nim || "-"}</td>
                      <td className="byr-name-text">
                        {item.nama_mahasiswa || "-"}
                      </td>
                      <td>
                        {item._noKamar !== "-"
                          ? `${item._noKamar}`
                          : "-"}
                      </td>
                      <td className="fw-semibold text-primary">
                        Rp {Number(item.nominal || 0).toLocaleString("id-ID")}
                      </td>
                      <td>{item.metode_pembayaran || "-"}</td>
                      <td>
                        <span
                          className={`badge rounded-pill px-3 py-1 ${getBadgeStatus(
                            item._status
                          )}`}
                        >
                          {item._status}
                        </span>
                      </td>
                      <td className="text-center">
                        <div className="byr-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary rounded-3 px-3"
                            onClick={() => setDetailItem(item)}
                          >
                            Detail
                          </button>
                          {item._status !== "LUNAS" && !item._isOverdue && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success rounded-3 px-3"
                              disabled={updatingId === item._id}
                              onClick={() => handleVerifikasiLunas(item)}
                            >
                              {updatingId === item._id ? "..." : "Verifikasi"}
                            </button>
                          )}
                        </div>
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

      {/* Modal Detail Pembayaran + Bukti Bayar (Link / Foto) */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            className="byr-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              className="byr-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="byr-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">
                    Detail Pembayaran #{detailItem._id}
                  </h6>
                  <div className="small opacity-85">
                    {detailItem.nama_mahasiswa || "-"} • NIM:{" "}
                    {detailItem.nim || "-"}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailItem(null)}
                />
              </div>

              <div className="byr-modal-body small">
                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Mahasiswa</div>
                      <div className="fw-semibold">
                        {detailItem.nama_mahasiswa || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">NIM</div>
                      <div className="fw-semibold">{detailItem.nim || "-"}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Gedung &amp; Kamar</div>
                      <div className="fw-semibold">
                        Gedung {detailItem._kodeGedung} • Kamar{" "}
                        {detailItem._noKamar}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Nominal</div>
                      <div className="fw-semibold text-primary">
                        Rp{" "}
                        {Number(detailItem.nominal || 0).toLocaleString("id-ID")}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Periode Tagihan</div>
                      <div className="fw-semibold">
                        {formatTanggalIndo(detailItem.periode_tagihan)}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Batas Waktu Bayar</div>
                      <div className="fw-semibold">
                        {detailItem._batasWaktu
                          ? formatTanggalIndo(detailItem._batasWaktu)
                          : "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Tanggal Bayar</div>
                      <div className="fw-semibold">
                        {detailItem.tanggal_bayar
                          ? String(detailItem.tanggal_bayar)
                              .replace("T", " ")
                              .slice(0, 16)
                          : "Belum dibayar"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="byr-info-box">
                      <div className="text-muted">Metode &amp; Status</div>
                      <div className="fw-semibold">
                        {detailItem.metode_pembayaran || "-"} •{" "}
                        {detailItem._status}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bukti Bayar (Link / Foto / Teks) */}
                <div className="byr-proof-box">
                  <div className="fw-semibold text-dark mb-1">
                    Bukti Pembayaran
                  </div>
                  {!detailItem._bukti ? (
                    <div className="text-muted">
                      Belum ada bukti pembayaran yang dikirim mahasiswa.
                    </div>
                  ) : isImageProof(detailItem._bukti) ? (
                    <div>
                      <a
                        href={detailItem._bukti}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary fw-semibold"
                      >
                        Buka Foto Bukti di Tab Baru →
                      </a>
                      <div>
                        <img
                          src={detailItem._bukti}
                          alt="Bukti Pembayaran"
                          className="byr-proof-img"
                        />
                      </div>
                    </div>
                  ) : isUrl(detailItem._bukti) ? (
                    <a
                      href={detailItem._bukti}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary fw-semibold text-break"
                    >
                      {detailItem._bukti}
                    </a>
                  ) : (
                    <div className="text-dark text-break">
                      {detailItem._bukti}
                    </div>
                  )}
                </div>
              </div>

              <div className="byr-modal-foot">
                {detailItem._status !== "LUNAS" && !detailItem._isOverdue && (
                  <button
                    type="button"
                    className="btn btn-success rounded-3 px-4 fw-semibold"
                    disabled={updatingId === detailItem._id}
                    onClick={() => handleVerifikasiLunas(detailItem)}
                  >
                    {updatingId === detailItem._id
                      ? "Memverifikasi..."
                      : "Verifikasi Lunas"}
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

export default PembayaranAdmin;