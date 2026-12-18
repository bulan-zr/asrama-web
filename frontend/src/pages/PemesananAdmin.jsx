import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import "./PemesananAdmin.css";

const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";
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

function PemesananAdmin() {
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

  const [pemesananList, setPemesananList] = useState([]);
  const [mahasiswaMap, setMahasiswaMap] = useState({});
  const [kamarMap, setKamarMap] = useState({});
  const [gedungMap, setGedungMap] = useState({});

  const [activeTab, setActiveTab] = useState("ALL"); // ALL | TERJADWAL | AKTIF | DIBATALKAN
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showAllDates, setShowAllDates] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const calRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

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

  // 1 semester = 6 bulan (batas maksimal semester 4; semester 5+ melebihi batas)
  const hitungSemester = (m) => {
    if (!m) return null;
    const raw = m.tahun_masuk ?? m.angkatan ?? null;
    if (!raw) return null;

    const match = String(raw).trim().match(/^(\d{4})/);
    const thn = match ? Number(match[1]) : new Date(raw).getFullYear();
    if (!thn || Number.isNaN(thn)) return null;

    const now = new Date();
    const selisihBulan = (now.getFullYear() - thn) * 12 + (now.getMonth() + 1);
    return Math.max(1, Math.ceil(selisihBulan / 6));
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resP, resM, resK, resG] = await Promise.all([
        fetch(PEMESANAN_API, { headers }),
        fetch(MAHASISWA_API, { headers }),
        fetch(KAMAR_API, { headers }),
        fetch(GEDUNG_API, { headers }),
      ]);

      const dataP = await resP.json();
      const dataM = await resM.json();
      const dataK = await resK.json();
      const dataG = await resG.json();

      const listP = Array.isArray(dataP) ? dataP : dataP.data || [];
      const listM = Array.isArray(dataM) ? dataM : dataM.data || [];
      const listK = Array.isArray(dataK) ? dataK : dataK.data || [];
      const listG = Array.isArray(dataG) ? dataG : dataG.data || [];

      const mMap = {};
      listM.forEach((m) => {
        mMap[String(m.nim)] = m;
      });

      const kMap = {};
      listK.forEach((k) => {
        kMap[String(k.id_kamar ?? k.id)] = k;
      });

      const gMap = {};
      listG.forEach((g) => {
        gMap[String(g.id_gedung ?? g.id)] = g;
      });

      setPemesananList(listP);
      setMahasiswaMap(mMap);
      setKamarMap(kMap);
      setGedungMap(gMap);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pemesanan",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const getOrderId = (ord) => ord.id_pemesanan ?? ord.id;
  const getOrderStatus = (ord) =>
    String(ord.status_pemesanan || ord.status || "TERJADWAL").toUpperCase();

  const handleKonfirmasi = async (ord) => {
    const id = getOrderId(ord);
    if (!id) return;
    if (!window.confirm(`Konfirmasi pemesanan #${id} dan siapkan tagihan?`)) {
      return;
    }

    setUpdatingId(id);
    setAlertMsg(null);
    try {
      const adminId = currentUser?.id_admin ?? currentUser?.id ?? null;
      const res = await fetch(`${PEMESANAN_API}/${id}/konfirmasi`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ id_admin: adminId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal mengonfirmasi");
      }
      setAlertMsg({
        type: "success",
        text: data.message || `Pemesanan #${id} dikonfirmasi.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat konfirmasi",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleBatalkan = async (ord) => {
    const id = getOrderId(ord);
    if (!id) return;
    if (
      !window.confirm(
        `Batalkan pemesanan #${id} dan kembalikan kamar menjadi KOSONG?`
      )
    ) {
      return;
    }

    setUpdatingId(id);
    setAlertMsg(null);
    try {
      const res = await fetch(`${PEMESANAN_API}/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal membatalkan");
      }
      setAlertMsg({
        type: "success",
        text: data.message || `Pemesanan #${id} dibatalkan.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat membatalkan",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const enrichedOrders = useMemo(() => {
    return pemesananList.map((ord) => {
      const mhs = mahasiswaMap[String(ord.nim)] || {};
      const kamar = kamarMap[String(ord.id_kamar)] || {};
      const gedung = gedungMap[String(kamar.id_gedung)] || {};
      const semester = hitungSemester(mhs);
      const melebihiSemester = semester !== null && semester >= 5;
      const status = getOrderStatus(ord);
      const tarif = Number(ord.tarif ?? kamar.tarif ?? gedung.tarif ?? 0);

      return {
        ...ord,
        _id: getOrderId(ord),
        _status: status,
        _namaMhs: mhs.nama || ord.nama_mahasiswa || `Mahasiswa (${ord.nim})`,
        _semester: semester,
        _melebihiSemester: melebihiSemester,
        _noKamar: kamar.no_kamar || ord.no_kamar || `#${ord.id_kamar}`,
        _kodeGedung: gedung.kode_gedung || ord.kode_gedung || "-",
        _tarif: tarif,
      };
    });
  }, [pemesananList, mahasiswaMap, kamarMap, gedungMap]);

  const stats = useMemo(() => {
    const semua = enrichedOrders.length;
    const terjadwal = enrichedOrders.filter(
      (o) => o._status === "TERJADWAL" || o._status.includes("MENUNGGU")
    ).length;
    const aktif = enrichedOrders.filter((o) => o._status === "AKTIF").length;
    const batal = enrichedOrders.filter((o) =>
      o._status.includes("BATAL")
    ).length;
    return { semua, terjadwal, aktif, batal };
  }, [enrichedOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedOrders.filter((item) => {
      const cocokTab =
        activeTab === "ALL" ||
        (activeTab === "TERJADWAL" &&
          (item._status === "TERJADWAL" || item._status.includes("MENUNGGU"))) ||
        (activeTab === "AKTIF" && item._status === "AKTIF") ||
        (activeTab === "DIBATALKAN" && item._status.includes("BATAL"));

      const itemDate =
        extractDateKey(item.tanggal_mulai) ||
        extractDateKey(item.created_at);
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
        String(item.nim || "").toLowerCase().includes(q) ||
        String(item._namaMhs || "").toLowerCase().includes(q) ||
        String(item._noKamar || "").toLowerCase().includes(q) ||
        String(item._kodeGedung || "").toLowerCase().includes(q);

      return cocokTab && cocokCari;
    });
  }, [enrichedOrders, activeTab, searchQuery, showAllDates, selectedDate]);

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

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredOrders.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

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
      <div className="pms-pagination-wrap">
        <div className="pms-pagination">
          <button
            type="button"
            className="pms-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="pms-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="pms-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`pms-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="pms-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="pms-page-btn"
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
      className="pms-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri */}
      <div className="pms-hero mb-4">
        <div className="pms-hero-row">
          <div>
            <div className="pms-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Data Pemesanan Kamar</h3>
            <p className="pms-hero-sub small mb-0">
              Pantau pemesanan kamar berdasarkan tanggal dan status.
            </p>
          </div>

          <div className="pms-date-pill">
            <div className="pms-date-label">Hari Ini</div>
            <div className="pms-date-val">{todayFormatted}</div>
          </div>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="pms-card p-4">
        {/* Tabs */}
        <div className="d-flex flex-wrap gap-2 mb-3">
          {[
            ["ALL", "Semua", stats.semua],
            ["TERJADWAL", "Terjadwal", stats.terjadwal],
            ["AKTIF", "Aktif", stats.aktif],
            ["DIBATALKAN", "Dibatalkan", stats.batal],
          ].map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              className={`pms-tab-btn ${activeTab === key ? "is-active" : ""}`}
              onClick={() => {
                setActiveTab(key);
                setPage(1);
              }}
            >
              {label} <span className="pms-tab-count">{count}</span>
            </button>
          ))}
        </div>

        {/* Search + Kalender */}
        <div className="row g-2 mb-4">
          <div className="col-md-8">
            <input
              type="text"
              className="form-control pms-input"
              placeholder="Cari nama mahasiswa, NIM, gedung, atau nomor kamar..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-4" ref={calRef}>
            <div className="pms-calendar-wrap">
              <button
                type="button"
                className="pms-calendar-btn"
                onClick={() => setCalOpen((prev) => !prev)}
              >
                <span>
                  {showAllDates ? "Semua Tanggal" : `Tanggal: ${selectedDate}`}
                </span>
                <span>📅</span>
              </button>

              {calOpen && (
                <div className="pms-calendar-popover">
                  <div className="pms-cal-head">
                    <button
                      type="button"
                      className="pms-cal-nav"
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
                      className="pms-cal-nav"
                      onClick={() =>
                        setCalMonth(
                          (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>

                  <div className="pms-cal-grid mb-2">
                    {DOW.map((d) => (
                      <div key={d} className="pms-cal-dow">{d}</div>
                    ))}
                    {calendarCells.map((cell) => (
                      <button
                        key={cell.key}
                        type="button"
                        className={`pms-cal-day ${cell.muted ? "is-muted" : ""} ${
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

        {/* Tabel */}
        {loading ? (
          <div className="text-muted small py-3">Memuat data pemesanan...</div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Belum ada data pemesanan yang sesuai.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table pms-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Mahasiswa &amp; Semester</th>
                    <th>Gedung &amp; Kamar</th>
                    <th>Periode &amp; Tarif</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((ord) => {
                    const isBatal = ord._status.includes("BATAL");
                    const isAktif = ord._status === "AKTIF";

                    return (
                      <tr key={ord._id}>
                        <td>
                          <div className="pms-name-text">{ord._namaMhs}</div>
                          <div className="text-muted small mt-1">
                            NIM: {ord.nim} •{" "}
                            <span
                              className={`badge rounded-pill ${
                                ord._melebihiSemester
                                  ? "bg-danger"
                                  : "bg-primary-subtle text-primary"
                              }`}
                            >
                              {ord._semester
                                ? `Semester ${ord._semester}`
                                : "Semester -"}
                            </span>
                          </div>
                          {ord._melebihiSemester && (
                            <div className="text-danger small fw-semibold mt-1">
                              Semester 5+ (Melebihi batas asrama)
                            </div>
                          )}
                        </td>

                        <td className="small">
                          <div className="fw-medium">
                            Gedung {ord._kodeGedung} — Kamar {ord._noKamar}
                          </div>
                        </td>

                        <td className="small">
                          <div>
                            {String(ord.tanggal_mulai || "").slice(0, 10)} s/d{" "}
                            {String(ord.tanggal_selesai || "").slice(0, 10)}
                          </div>
                          <div className="fw-semibold text-primary">
                            Rp {Number(ord._tarif || 0).toLocaleString("id-ID")}
                          </div>
                        </td>

                        <td>
                          <span
                            className={`badge rounded-pill px-3 py-1 ${
                              isBatal
                                ? "bg-danger-subtle text-danger"
                                : isAktif
                                ? "bg-success-subtle text-success"
                                : "bg-warning-subtle text-warning-emphasis"
                            }`}
                          >
                            {ord._status}
                          </span>
                        </td>

                        <td className="text-center">
                          {!isBatal && (
                            <>
                              {!isAktif && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-success rounded-3 px-3 me-2"
                                  disabled={updatingId === ord._id}
                                  onClick={() => handleKonfirmasi(ord)}
                                >
                                  Konfirmasi
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger rounded-3 px-3"
                                disabled={updatingId === ord._id}
                                onClick={() => handleBatalkan(ord)}
                              >
                                Batalkan
                              </button>
                            </>
                          )}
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
    </motion.div>
  );
}

export default PemesananAdmin;