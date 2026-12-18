import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./PembayaranMahasiswa.css";

const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";

const PAGE_SIZE = 6;
const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const pad2 = (n) => String(n).padStart(2, "0");
const toDateKey = (d) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function PembayaranMahasiswa() {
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

  const [riwayatList, setRiwayatList] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [activeKamar, setActiveKamar] = useState(null);
  const [activeGedung, setActiveGedung] = useState(null);

  const [showReminder, setShowReminder] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showAllDates, setShowAllDates] = useState(true);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [page, setPage] = useState(1);

  const [showExtendModal, setShowExtendModal] = useState(false);
  const [payTarget, setPayTarget] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);

  const [formData, setFormData] = useState({
    periode_tagihan: toDateKey(new Date()),
    nominal: "",
    metode_pembayaran: "TRANSFER",
    bukti_bayar: "",
    catatan: "",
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

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};
    const myNim = currentUser?.nim;

    try {
      const [resPay, resOrd, resKam, resGed] = await Promise.all([
        fetch(PEMBAYARAN_API, { headers }).catch(() => null),
        fetch(PEMESANAN_API, { headers }).catch(() => null),
        fetch(KAMAR_API, { headers }).catch(() => null),
        fetch(GEDUNG_API, { headers }).catch(() => null),
      ]);

      const parseArr = async (res) => {
        if (!res?.ok) return [];
        const d = await res.json().catch(() => []);
        return Array.isArray(d) ? d : d.data || [];
      };

      const [rowsPay, rowsOrd, rowsKam, rowsGed] = await Promise.all([
        parseArr(resPay),
        parseArr(resOrd),
        parseArr(resKam),
        parseArr(resGed),
      ]);

      const myOrders = rowsOrd.filter(
        (o) => !myNim || String(o.nim) === String(myNim)
      );
      const currentOrd =
        myOrders.find((o) =>
          ["AKTIF", "TERJADWAL", "MENUNGGU_PEMBAYARAN"].includes(
            String(o.status_pemesanan || o.status || "").toUpperCase()
          )
        ) ||
        myOrders[0] ||
        null;

      setActiveOrder(currentOrd);

      if (currentOrd?.id_kamar) {
        const kam =
          rowsKam.find(
            (k) => String(k.id_kamar ?? k.id) === String(currentOrd.id_kamar)
          ) || null;
        setActiveKamar(kam);

        if (kam?.id_gedung) {
          const ged =
            rowsGed.find(
              (g) => String(g.id_gedung ?? g.id) === String(kam.id_gedung)
            ) || null;
          setActiveGedung(ged);
        }
      }

      const myOrderIds = new Set(
        myOrders.map((o) => String(o.id_pemesanan ?? o.id))
      );
      const myPays = rowsPay.filter(
        (p) =>
          (myNim && String(p.nim) === String(myNim)) ||
          myOrderIds.has(String(p.id_pemesanan))
      );
      setRiwayatList(myPays);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pembayaran",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const orderStatus = String(
    activeOrder?.status_pemesanan || activeOrder?.status || "BELUM_ADA"
  ).toUpperCase();
  const isApprovedForBilling = orderStatus === "AKTIF";

  const tarifSemester = Number(
    activeOrder?.tarif ?? activeKamar?.tarif ?? activeGedung?.tarif ?? 0
  );

  const dueInfo = useMemo(() => {
    const rawDue =
      activeOrder?.tanggal_selesai || activeOrder?.batas_waktu_bayar || null;
    if (!rawDue) return { label: "-", daysLeft: null, isOverdue: false };
    const dueDate = new Date(rawDue);
    if (Number.isNaN(dueDate.getTime())) {
      return { label: String(rawDue).slice(0, 10), daysLeft: null, isOverdue: false };
    }
    const diffDays = Math.ceil(
      (dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    return {
      label: dueDate.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      daysLeft: diffDays,
      isOverdue: diffDays < 0,
    };
  }, [activeOrder]);

  const enrichedRiwayat = useMemo(() => {
    const now = Date.now();
    return riwayatList.map((item) => {
      const rawStatus = String(
        item.status_pembayaran || "BELUM_BAYAR"
      ).toUpperCase();
      const batasRaw =
        item.batas_waktu_bayar || activeOrder?.batas_waktu_bayar || null;
      const batasTs = batasRaw ? new Date(batasRaw).getTime() : 0;
      const isOverdue =
        rawStatus !== "LUNAS" && batasTs > 0 && now > batasTs;
      const status = isOverdue ? "TERLAMBAT" : rawStatus;

      const dateKey =
        extractDateKey(item.tanggal_bayar) ||
        extractDateKey(item.periode_tagihan);

      return {
        ...item,
        _id: item.id_pembayaran ?? item.id,
        _status: status,
        _isOverdue: isOverdue || status === "TERLAMBAT",
        _dateKey: dateKey,
        _bukti: item.bukti_bayar || item.bukti_pembayaran || "",
      };
    });
  }, [riwayatList, activeOrder]);

  const filteredRiwayat = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRiwayat.filter((item) => {
      if (
        !showAllDates &&
        selectedDate &&
        item._dateKey &&
        item._dateKey !== selectedDate
      ) {
        return false;
      }
      if (statusFilter !== "ALL" && item._status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.metode_pembayaran || "").toLowerCase().includes(q) ||
        String(item._status || "").toLowerCase().includes(q) ||
        String(item._bukti || "").toLowerCase().includes(q) ||
        String(item.periode_tagihan || "").toLowerCase().includes(q)
      );
    });
  }, [enrichedRiwayat, showAllDates, selectedDate, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRiwayat.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredRiwayat.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

  // Buat tagihan perpanjangan baru (dari modal)
  const handleCreateExtension = async (e) => {
    e.preventDefault();
    const idOrd = activeOrder?.id_pemesanan ?? activeOrder?.id;
    const nominalNum = Number(formData.nominal);
    const periodeVal = String(formData.periode_tagihan || "").trim();
    const buktiBayar = String(formData.bukti_bayar || "").trim();
    const periodeDate = new Date(`${periodeVal}T00:00:00`);
    const validPeriode =
      /^\d{4}-\d{2}-\d{2}$/.test(periodeVal) &&
      !Number.isNaN(periodeDate.getTime()) &&
      toDateKey(periodeDate) === periodeVal;

    if (
      idOrd == null ||
      !String(idOrd).trim() ||
      !Number.isFinite(Number(idOrd)) ||
      Number(idOrd) <= 0
    ) {
      setAlertMsg({
        type: "danger",
        text: "id_pemesanan tidak ditemukan. Pastikan pemesanan aktif tersedia.",
      });
      return;
    }
    if (!validPeriode) {
      setAlertMsg({
        type: "danger",
        text: "periode_tagihan wajib diisi.",
      });
      return;
    }
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setAlertMsg({
        type: "danger",
        text: "nominal wajib diisi dan lebih dari 0.",
      });
      return;
    }
    if (!String(formData.metode_pembayaran || "").trim() || !buktiBayar) {
      setAlertMsg({
        type: "danger",
        text: "Metode pembayaran dan bukti bayar wajib diisi.",
      });
      return;
    }

    setSubmitting(true);
    setAlertMsg(null);

    try {
      const res = await fetch(PEMBAYARAN_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          id_pemesanan: Number(idOrd),
          nim: currentUser?.nim,
          periode_tagihan: periodeVal,
          nominal: nominalNum,
          metode_pembayaran: formData.metode_pembayaran,
          bukti_bayar: buktiBayar,
          catatan: formData.catatan.trim() || null,
          status_pembayaran: "MENUNGGU_VERIFIKASI",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal membuat tagihan perpanjangan"
        );
      }

      setShowExtendModal(false);
      setFormData({
        periode_tagihan: toDateKey(new Date()),
        nominal: "",
        metode_pembayaran: "TRANSFER",
        bukti_bayar: "",
        catatan: "",
      });
      setAlertMsg({
        type: "success",
        text: "Tagihan perpanjangan berhasil diajukan dan menunggu verifikasi admin.",
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat membuat tagihan",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Bayar tagihan yang sudah ada (dari modal Bayar)
  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    setAlertMsg(null);

    try {
      const res = await fetch(`${PEMBAYARAN_API}/${payTarget._id}/bayar`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          metode_pembayaran: formData.metode_pembayaran,
          bukti_bayar: formData.bukti_bayar.trim(),
          catatan: formData.catatan.trim(),
          status_pembayaran: "MENUNGGU_VERIFIKASI",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal mengirim bukti bayar");
      }

      setPayTarget(null);
      setFormData({
        periode_tagihan: toDateKey(new Date()),
        nominal: "",
        metode_pembayaran: "TRANSFER",
        bukti_bayar: "",
        catatan: "",
      });
      setAlertMsg({
        type: "success",
        text: `Bukti pembayaran #${payTarget._id} terkirim. Menunggu verifikasi admin.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat mengirim pembayaran",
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
    if (st === "LUNAS") return "bg-success-subtle text-success";
    if (st === "MENUNGGU_VERIFIKASI")
      return "bg-warning-subtle text-warning-emphasis";
    if (st === "TERLAMBAT") return "bg-danger-subtle text-danger";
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
      <div className="bym-pagination-wrap">
        <div className="bym-pagination">
          <button
            type="button"
            className="bym-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="bym-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="bym-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`bym-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="bym-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="bym-page-btn"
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
      className="bym-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri */}
      <div className="bym-hero mb-3">
        <div className="bym-hero-row">
          <div>
            <div className="bym-hero-badge">
              Mahasiswa : {currentUser?.nama || "MAHASISWA"}
              {currentUser?.nim ? ` • NIM ${currentUser.nim}` : ""}
            </div>
            <h3 className="fw-bold mb-1">Pembayaran &amp; Perpanjangan Semester</h3>
            <p className="bym-hero-sub small mb-0">
              Siklus hunian 6 bulan (1 semester). Ajukan tagihan perpanjangan
              setelah pemesanan disetujui admin.
            </p>
          </div>

          <div className="bym-date-pill">
            <div className="bym-date-label">Hari Ini</div>
            <div className="bym-date-val">{todayFormatted}</div>
          </div>
        </div>
      </div>

      {/* Bar Aksi + Tombol Modal Perpanjangan */}
      <div className="bym-action-bar mb-3">
        <div className="small text-muted">
          Siklus hunian 6 bulan (1 semester).
        </div>

        <button
          type="button"
          className="bym-add-btn"
          disabled={!isApprovedForBilling}
          onClick={() => {
            const defaultPeriode =
              extractDateKey(activeOrder?.tanggal_selesai) ||
              extractDateKey(activeOrder?.batas_waktu_bayar) ||
              toDateKey(new Date());
            setFormData({
              periode_tagihan: defaultPeriode,
              nominal: tarifSemester > 0 ? String(tarifSemester) : "",
              metode_pembayaran: "TRANSFER",
              bukti_bayar: "",
              catatan: "",
            });
            setShowExtendModal(true);
          }}
        >
          Ajukan Tagihan Perpanjangan Semester
        </button>
      </div>

      {showReminder && dueInfo.daysLeft !== null && (
        <div
          className={`alert ${
            dueInfo.isOverdue ? "alert-danger" : "alert-info"
          } rounded-4 small d-flex justify-content-between align-items-center mb-4`}
        >
          <div>
            <strong>Pengingat Perpanjangan Semester:</strong> Jatuh tempo{" "}
            <strong>{dueInfo.label}</strong> (
            {dueInfo.isOverdue
              ? "sudah lewat batas waktu"
              : `${dueInfo.daysLeft} hari lagi`}
            ).
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={() => setShowReminder(false)}
          />
        </div>
      )}

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Ringkasan Hunian & Tarif */}
      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <div className="bym-summary-box">
            <div className="text-muted small">Hitungan Mundur Perpanjangan</div>
            <div className="fs-4 fw-bold text-primary mt-1">
              {dueInfo.daysLeft === null
                ? "-"
                : dueInfo.isOverdue
                ? "Lewat Jatuh Tempo"
                : `${dueInfo.daysLeft} hari lagi`}
            </div>
            <div className="small text-muted mt-1">
              Jatuh tempo: <strong>{dueInfo.label}</strong>
            </div>
            <div className="small mt-2">
              Tarif per 6 Bulan:{" "}
              <strong className="text-primary">
                Rp {tarifSemester.toLocaleString("id-ID")}
              </strong>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="bym-summary-box">
            <div className="text-muted small">Informasi Kamar Aktif</div>
            <div className="fw-semibold fs-6 mt-1">
              {activeKamar?.no_kamar
                ? `Kamar ${activeKamar.no_kamar}`
                : "Belum ada kamar aktif"}
              {activeGedung?.kode_gedung ? ` (${activeGedung.kode_gedung})` : ""}
            </div>
            <div className="small text-muted mt-2">
              Status Pemesanan: <strong className="text-dark">{orderStatus}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Riwayat Tagihan & Pembayaran (Maks 6 Data/Halaman) */}
      <div className="bym-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h5 className="fw-bold mb-0">Riwayat Tagihan &amp; Pembayaran</h5>
          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
            {filteredRiwayat.length} Data
          </span>
        </div>

        <div className="row g-2 mb-4">
          <div className="col-md-5">
            <input
              type="text"
              className="bym-input"
              placeholder="Cari periode, metode, bukti bayar, atau status..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-3">
            <select
              className="bym-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Status</option>
              <option value="BELUM_BAYAR">Belum Bayar</option>
              <option value="MENUNGGU_VERIFIKASI">Menunggu Verifikasi</option>
              <option value="LUNAS">Lunas</option>
              <option value="TERLAMBAT">Terlambat</option>
            </select>
          </div>

          <div className="col-md-4" ref={calRef}>
            <div className="bym-calendar-wrap">
              <button
                type="button"
                className="bym-calendar-btn"
                onClick={() => setCalOpen((prev) => !prev)}
              >
                <span>
                  {showAllDates ? "Semua Tanggal" : `Tanggal: ${selectedDate}`}
                </span>
                <span>📅</span>
              </button>

              {calOpen && (
                <div className="bym-calendar-popover">
                  <div className="bym-cal-head">
                    <button
                      type="button"
                      className="bym-cal-nav"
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
                      className="bym-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="bym-cal-grid mb-2">
                    {DOW.map((d) => (
                      <div key={d} className="bym-cal-dow">
                        {d}
                      </div>
                    ))}
                    {calendarCells.map((cell) => {
                      const active = !showAllDates && cell.key === selectedDate;
                      return (
                        <button
                          key={cell.key}
                          type="button"
                          className={`bym-cal-day ${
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
          <div className="text-muted small py-3">Memuat riwayat pembayaran...</div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Belum ada riwayat tagihan atau pembayaran.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table bym-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Periode</th>
                    <th>Nominal</th>
                    <th>Metode</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((item) => {
                    const canPay =
                      !item._isOverdue && item._status === "BELUM_BAYAR";
                    return (
                      <tr key={item._id}>
                        <td>{String(item.periode_tagihan || "-").slice(0, 10)}</td>
                        <td className="fw-semibold text-primary">
                          Rp {Number(item.nominal || 0).toLocaleString("id-ID")}
                        </td>
                        <td>{item.metode_pembayaran || "-"}</td>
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
                          <div className="bym-actions">
                            {canPay ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-success rounded-3 px-3"
                                onClick={() => {
                                  setFormData({
                                    periode_tagihan:
                                      extractDateKey(item.periode_tagihan) ||
                                      toDateKey(new Date()),
                                    nominal: String(
                                      item.nominal ?? tarifSemester ?? ""
                                    ),
                                    metode_pembayaran:
                                      item.metode_pembayaran || "TRANSFER",
                                    bukti_bayar: item._bukti || "",
                                    catatan: item.catatan || "",
                                  });
                                  setPayTarget(item);
                                }}
                              >
                                Bayar
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary rounded-3 px-3"
                                onClick={() => setDetailTarget(item)}
                              >
                                Detail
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

      {/* Modal Ajukan Tagihan Perpanjangan Semester */}
      <AnimatePresence>
        {showExtendModal && (
          <motion.div
            className="bym-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowExtendModal(false)}
          >
            <motion.div
              className="bym-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bym-modal-head">
                <h6 className="fw-semibold mb-0">
                  Ajukan Tagihan Perpanjangan Semester
                </h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowExtendModal(false)}
                />
              </div>

              <form
                onSubmit={handleCreateExtension}
                className="d-flex flex-column flex-grow-1 overflow-hidden"
              >
                <div className="bym-modal-body small">
                  <div className="row g-3 mb-3">
                    <div className="col-sm-4">
                      <div className="bym-info-box">
                        <div className="text-muted">ID Pemesanan</div>
                        <div className="fw-semibold">
                          #{activeOrder?.id_pemesanan ?? activeOrder?.id ?? "-"}
                        </div>
                      </div>
                    </div>
                    <div className="col-sm-4">
                      <div className="bym-info-box">
                        <div className="text-muted">Periode Tagihan</div>
                        <div className="fw-semibold">
                          {formData.periode_tagihan || "-"}
                        </div>
                      </div>
                    </div>
                    <div className="col-sm-4">
                      <div className="bym-info-box">
                        <div className="text-muted">Nominal (6 Bulan)</div>
                        <div className="fw-bold text-primary">
                          Rp{" "}
                          {Number(
                            formData.nominal || tarifSemester || 0
                          ).toLocaleString("id-ID")}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">
                        Metode Pembayaran
                      </label>
                      <select
                        className="bym-select"
                        value={formData.metode_pembayaran}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            metode_pembayaran: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="TRANSFER">TRANSFER</option>
                        <option value="QRIS">QRIS</option>
                        <option value="TUNAI">TUNAI</option>
                      </select>
                    </div>

                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">
                        Link / No. Bukti Bayar
                      </label>
                      <input
                        type="text"
                        className="bym-input"
                        placeholder="https://... atau TRF-202612-01"
                        value={formData.bukti_bayar}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            bukti_bayar: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label fw-semibold">
                        Catatan{" "}
                        <span className="text-muted fw-normal">(opsional)</span>
                      </label>
                      <textarea
                        rows={3}
                        className="bym-input"
                        placeholder="Opsional..."
                        value={formData.catatan}
                        onChange={(e) =>
                          setFormData({ ...formData, catatan: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="bym-modal-foot">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3"
                    onClick={() => setShowExtendModal(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary rounded-3 px-4 fw-semibold"
                    disabled={submitting}
                  >
                    {submitting ? "Mengirim..." : "Kirim Tagihan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Bayar Tagihan */}
      <AnimatePresence>
        {payTarget && (
          <motion.div
            className="bym-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPayTarget(null)}
          >
            <motion.div
              className="bym-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bym-modal-head">
                <h6 className="fw-semibold mb-0">
                  Bayar Tagihan #{payTarget._id}
                </h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setPayTarget(null)}
                />
              </div>

              <form
                onSubmit={handleSubmitPayment}
                className="d-flex flex-column flex-grow-1 overflow-hidden"
              >
                <div className="bym-modal-body small">
                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">
                        Metode Pembayaran
                      </label>
                      <select
                        className="bym-select"
                        value={formData.metode_pembayaran}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            metode_pembayaran: e.target.value,
                          })
                        }
                      >
                        <option value="TRANSFER">TRANSFER</option>
                        <option value="QRIS">QRIS</option>
                        <option value="TUNAI">TUNAI</option>
                      </select>
                    </div>

                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">
                        Link / No. Bukti Bayar
                      </label>
                      <input
                        type="text"
                        className="bym-input"
                        placeholder="https://... atau TRF-202612-01"
                        value={formData.bukti_bayar}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            bukti_bayar: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label fw-semibold">Catatan</label>
                      <textarea
                        rows={3}
                        className="bym-input"
                        placeholder="Catatan pembayaran..."
                        value={formData.catatan}
                        onChange={(e) =>
                          setFormData({ ...formData, catatan: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="bym-modal-foot">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3"
                    onClick={() => setPayTarget(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-success rounded-3 px-4 fw-semibold"
                    disabled={submitting}
                  >
                    {submitting ? "Mengirim..." : "Konfirmasi Bayar"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Detail Riwayat */}
      <AnimatePresence>
        {detailTarget && (
          <motion.div
            className="bym-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailTarget(null)}
          >
            <motion.div
              className="bym-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bym-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">
                    Detail Pembayaran #{detailTarget._id}
                  </h6>
                  <div className="small opacity-85">
                    Status: {detailTarget._status}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailTarget(null)}
                />
              </div>

              <div className="bym-modal-body small">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <div className="bym-info-box">
                      <div className="text-muted">Periode Tagihan</div>
                      <div className="fw-semibold">
                        {String(detailTarget.periode_tagihan || "-").slice(0, 10)}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="bym-info-box">
                      <div className="text-muted">Nominal</div>
                      <div className="fw-semibold text-primary">
                        Rp{" "}
                        {Number(detailTarget.nominal || 0).toLocaleString("id-ID")}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="bym-info-box">
                      <div className="text-muted">Metode Pembayaran</div>
                      <div className="fw-semibold">
                        {detailTarget.metode_pembayaran || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="bym-info-box">
                      <div className="text-muted">Tanggal Bayar</div>
                      <div className="fw-semibold">
                        {detailTarget.tanggal_bayar
                          ? String(detailTarget.tanggal_bayar)
                              .replace("T", " ")
                              .slice(0, 16)
                          : "Belum dibayar"}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="bym-info-box">
                      <div className="text-muted">Bukti Pembayaran / Link</div>
                      <div className="fw-semibold text-break mt-1">
                        {detailTarget._bukti ? (
                          /^https?:\/\//i.test(detailTarget._bukti) ? (
                            <a
                              href={detailTarget._bukti}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {detailTarget._bukti}
                            </a>
                          ) : (
                            detailTarget._bukti
                          )
                        ) : (
                          "-"
                        )}
                      </div>
                    </div>
                  </div>
                  {detailTarget.catatan && (
                    <div className="col-12">
                      <div className="bym-info-box">
                        <div className="text-muted">Catatan</div>
                        <div className="fw-medium mt-1">
                          {detailTarget.catatan}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bym-modal-foot">
                <button
                  type="button"
                  className="btn btn-primary rounded-3 px-4 fw-semibold"
                  onClick={() => setDetailTarget(null)}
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

export default PembayaranMahasiswa;