import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./Mahasiswa.css";

const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";

const PAGE_SIZE = 6;

function Mahasiswa() {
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

  const [mahasiswaList, setMahasiswaList] = useState([]);
  const [pemesananList, setPemesananList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [gedungList, setGedungList] = useState([]);

  // Tab: ALL | AKTIF | L | P
  const [activeTab, setActiveTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [detailMhs, setDetailMhs] = useState(null);
  const [showRoomInModal, setShowRoomInModal] = useState(false);

  const [loading, setLoading] = useState(true);
  const [updatingNim, setUpdatingNim] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const hitungSemester = (rawTahun) => {
    if (!rawTahun) return null;
    const match = String(rawTahun).trim().match(/^(\d{4})/);
    const thn = match ? Number(match[1]) : new Date(rawTahun).getFullYear();
    if (!thn || Number.isNaN(thn)) return null;

    const now = new Date();
    const selisihBulan = (now.getFullYear() - thn) * 12 + (now.getMonth() + 1);
    return Math.max(1, Math.ceil(selisihBulan / 6));
  };

  const extractYear = (rawTahun) => {
    if (!rawTahun) return "-";
    const m = String(rawTahun).trim().match(/^(\d{4})/);
    if (m) return m[1];
    const d = new Date(rawTahun);
    return Number.isNaN(d.getTime()) ? "-" : String(d.getFullYear());
  };

  const isAktifStatus = (m) =>
    String(m.status_penghuni || "AKTIF").toUpperCase() === "AKTIF";

  const normalizeGender = (m) => {
    const raw = String(m.jenis_kelamin || "").trim().toUpperCase();
    if (raw === "P" || raw.startsWith("PEREMPUAN") || raw === "PUTRI") return "P";
    return "L";
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resM, resP, resK, resG] = await Promise.all([
        fetch(MAHASISWA_API, { headers }),
        fetch(PEMESANAN_API, { headers }).catch(() => null),
        fetch(KAMAR_API, { headers }).catch(() => null),
        fetch(GEDUNG_API, { headers }).catch(() => null),
      ]);

      if (!resM.ok) throw new Error("Gagal memuat data mahasiswa");

      const dM = await resM.json();
      setMahasiswaList(Array.isArray(dM) ? dM : dM.data || []);

      if (resP?.ok) {
        const dP = await resP.json();
        setPemesananList(Array.isArray(dP) ? dP : dP.data || []);
      }
      if (resK?.ok) {
        const dK = await resK.json();
        setKamarList(Array.isArray(dK) ? dK : dK.data || []);
      }
      if (resG?.ok) {
        const dG = await resG.json();
        setGedungList(Array.isArray(dG) ? dG : dG.data || []);
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memuat mahasiswa",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const stats = useMemo(() => {
    const semua = mahasiswaList.length;
    const aktif = mahasiswaList.filter((m) => isAktifStatus(m)).length;
    const laki = mahasiswaList.filter((m) => normalizeGender(m) === "L").length;
    const perempuan = mahasiswaList.filter((m) => normalizeGender(m) === "P").length;
    return { semua, aktif, laki, perempuan };
  }, [mahasiswaList]);

  const getRoomInfoByNim = (nim) => {
    const orders = pemesananList.filter((p) => String(p.nim) === String(nim));
    if (!orders.length) return null;

    const activeOrder =
      orders.find((p) =>
        ["AKTIF", "TERJADWAL"].includes(
          String(p.status_pemesanan || "").toUpperCase()
        )
      ) || orders[0];

    const kamar = kamarList.find(
      (k) => String(k.id_kamar ?? k.id) === String(activeOrder.id_kamar)
    );
    const gedung = kamar
      ? gedungList.find(
          (g) => String(g.id_gedung ?? g.id) === String(kamar.id_gedung)
        )
      : null;

    return { order: activeOrder, kamar, gedung };
  };

  const handleNonaktifkan = async (m) => {
    if (
      !window.confirm(
        `Nonaktifkan mahasiswa ${m.nama} (${m.nim}) dan kosongkan kamar terkait?`
      )
    ) {
      return;
    }

    setUpdatingNim(m.nim);
    setAlertMsg(null);
    try {
      const res = await fetch(`${MAHASISWA_API}/${m.nim}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...m,
          status_penghuni: "KELUAR",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal menonaktifkan mahasiswa"
        );
      }

      const relatedOrders = pemesananList.filter(
        (p) =>
          String(p.nim) === String(m.nim) &&
          ["AKTIF", "TERJADWAL"].includes(
            String(p.status_pemesanan || "").toUpperCase()
          )
      );

      for (const ord of relatedOrders) {
        const kamar = kamarList.find(
          (k) => String(k.id_kamar ?? k.id) === String(ord.id_kamar)
        );
        if (kamar) {
          await fetch(`${KAMAR_API}/${kamar.id_kamar ?? kamar.id}`, {
            method: "PUT",
            headers: authHeaders,
            body: JSON.stringify({
              ...kamar,
              status_kamar: "KOSONG",
            }),
          }).catch(() => null);
        }
      }

      setAlertMsg({
        type: "success",
        text: `${m.nama} dinonaktifkan dan status kamar terkait dikembalikan ke KOSONG.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menonaktifkan mahasiswa",
      });
    } finally {
      setUpdatingNim(null);
    }
  };

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mahasiswaList.filter((m) => {
      if (activeTab === "AKTIF" && !isAktifStatus(m)) return false;
      if (activeTab === "L" && normalizeGender(m) !== "L") return false;
      if (activeTab === "P" && normalizeGender(m) !== "P") return false;

      const sem = hitungSemester(m.tahun_masuk);
      if (semesterFilter !== "ALL" && String(sem) !== String(semesterFilter)) {
        return false;
      }

      if (!q) return true;
      const nim = String(m.nim || "").toLowerCase();
      const nama = String(m.nama || "").toLowerCase();
      const semText = sem ? `semester ${sem}` : "";
      return nim.includes(q) || nama.includes(q) || semText.includes(q);
    });
  }, [mahasiswaList, activeTab, semesterFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredList.slice(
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
      <div className="mhs-pagination-wrap">
        <div className="mhs-pagination">
          <button
            type="button"
            className="mhs-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="mhs-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="mhs-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`mhs-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="mhs-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="mhs-page-btn"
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
      className="mhs-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri */}
      <div className="mhs-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <div className="mhs-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Data Mahasiswa</h3>
            <p className="mhs-hero-sub small mb-0">
              Data mahasiswa aktif, pembagian laki-laki &amp; perempuan, dan
              batas semester 1–4.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <div className="mhs-stat-pill">
              <div className="small opacity-75">Semua</div>
              <div className="fs-5 fw-bold">{stats.semua}</div>
            </div>
            <div className="mhs-stat-pill">
              <div className="small opacity-75">Aktif</div>
              <div className="fs-5 fw-bold">{stats.aktif}</div>
            </div>
            <div className="mhs-stat-pill">
              <div className="small opacity-75">Laki-laki</div>
              <div className="fs-5 fw-bold">{stats.laki}</div>
            </div>
            <div className="mhs-stat-pill">
              <div className="small opacity-75">Perempuan</div>
              <div className="fs-5 fw-bold">{stats.perempuan}</div>
            </div>
          </div>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="mhs-card p-4">
        {/* Tabs: Semua | Aktif | Laki-laki | Perempuan */}
        <div className="d-flex flex-wrap gap-2 mb-3">
          <button
            type="button"
            className={`mhs-tab-btn ${activeTab === "ALL" ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab("ALL");
              setPage(1);
            }}
          >
            Semua <span className="badge bg-light text-dark">{stats.semua}</span>
          </button>
          <button
            type="button"
            className={`mhs-tab-btn ${activeTab === "AKTIF" ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab("AKTIF");
              setPage(1);
            }}
          >
            Aktif <span className="badge bg-light text-dark">{stats.aktif}</span>
          </button>
          <button
            type="button"
            className={`mhs-tab-btn ${activeTab === "L" ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab("L");
              setPage(1);
            }}
          >
            Laki-laki <span className="badge bg-light text-dark">{stats.laki}</span>
          </button>
          <button
            type="button"
            className={`mhs-tab-btn ${activeTab === "P" ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab("P");
              setPage(1);
            }}
          >
            Perempuan{" "}
            <span className="badge bg-light text-dark">{stats.perempuan}</span>
          </button>
        </div>

        {/* Search Ketik + Dropdown Semester 1-4 */}
        <div className="row g-2 mb-4">
          <div className="col-md-8">
            <input
              type="text"
              className="form-control mhs-input"
              placeholder="Cari NIM, nama, atau semester..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-4">
            <select
              className="form-select mhs-input"
              value={semesterFilter}
              onChange={(e) => {
                setSemesterFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Semester</option>
              <option value="1">Semester 1</option>
              <option value="2">Semester 2</option>
              <option value="3">Semester 3</option>
              <option value="4">Semester 4</option>
            </select>
          </div>
        </div>

        {/* Tabel: NIM | Nama | Semester | Status | Aksi */}
        {loading ? (
          <div className="text-muted small py-3">Memuat data mahasiswa...</div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Tidak ada mahasiswa yang sesuai.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table mhs-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>NIM</th>
                    <th>Nama</th>
                    <th>Semester</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((m) => {
                    const aktif = isAktifStatus(m);
                    const sem = hitungSemester(m.tahun_masuk);
                    return (
                      <tr key={m.nim}>
                        <td>{m.nim}</td>
                        <td className="mhs-name-text">{m.nama}</td>
                        <td>
                          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-1">
                            {sem ? `Semester ${sem}` : "-"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge rounded-pill px-3 py-1 ${
                              aktif
                                ? "bg-success-subtle text-success"
                                : "bg-secondary-subtle text-secondary"
                            }`}
                          >
                            {aktif ? "AKTIF" : "NONAKTIF"}
                          </span>
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary rounded-3 px-3 me-2"
                            onClick={() => {
                              setShowRoomInModal(false);
                              setDetailMhs({
                                mhs: m,
                                roomInfo: getRoomInfoByNim(m.nim),
                              });
                            }}
                          >
                            Detail
                          </button>
                          {aktif && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-3 px-3"
                              disabled={updatingNim === m.nim}
                              onClick={() => handleNonaktifkan(m)}
                            >
                              {updatingNim === m.nim ? "..." : "Nonaktifkan"}
                            </button>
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

      {/* Modal Detail Mahasiswa (Scrollable di .mhs-modal-body) */}
      <AnimatePresence>
        {detailMhs && (
          <motion.div
            className="mhs-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailMhs(null)}
          >
            <motion.div
              className="mhs-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mhs-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">{detailMhs.mhs.nama}</h6>
                  <div className="small opacity-85">NIM: {detailMhs.mhs.nim}</div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailMhs(null)}
                />
              </div>

              <div className="mhs-modal-body small">
                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">NIM</div>
                      <div className="fw-semibold">{detailMhs.mhs.nim}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">Nama Lengkap</div>
                      <div className="fw-semibold">{detailMhs.mhs.nama}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">Jenis Kelamin</div>
                      <div className="fw-semibold">
                        {normalizeGender(detailMhs.mhs) === "P"
                          ? "Perempuan (P)"
                          : "Laki-laki (L)"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">Tahun Masuk &amp; Semester</div>
                      <div className="fw-semibold">
                        {extractYear(detailMhs.mhs.tahun_masuk)} • Semester{" "}
                        {hitungSemester(detailMhs.mhs.tahun_masuk) ?? "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">No. HP</div>
                      <div className="fw-semibold">
                        {detailMhs.mhs.no_hp || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">Email</div>
                      <div className="fw-semibold">
                        {detailMhs.mhs.email || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">Wali</div>
                      <div className="fw-semibold">
                        {detailMhs.mhs.nama_wali || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="mhs-info-box">
                      <div className="text-muted">No. HP Wali</div>
                      <div className="fw-semibold">
                        {detailMhs.mhs.no_hp_wali || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="mhs-info-box">
                      <div className="text-muted">Alamat Asal</div>
                      <div className="fw-semibold">
                        {detailMhs.mhs.alamat || "-"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-semibold text-dark">Informasi Kamar</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary rounded-3"
                    onClick={() => setShowRoomInModal((prev) => !prev)}
                  >
                    {showRoomInModal ? "Sembunyikan Data Kamar" : "Lihat Data Kamar"}
                  </button>
                </div>

                {showRoomInModal && (
                  <div className="mhs-room-box">
                    {detailMhs.roomInfo ? (
                      <div className="row g-2">
                        <div className="col-sm-6">
                          <div className="text-muted">Gedung</div>
                          <div className="fw-semibold">
                            {detailMhs.roomInfo.gedung?.kode_gedung || "-"}
                          </div>
                        </div>
                        <div className="col-sm-6">
                          <div className="text-muted">No. Kamar</div>
                          <div className="fw-semibold">
                            Kamar {detailMhs.roomInfo.kamar?.no_kamar || "-"}
                          </div>
                        </div>
                        <div className="col-sm-6">
                          <div className="text-muted">Status Kamar</div>
                          <div className="fw-semibold">
                            {detailMhs.roomInfo.kamar?.status_kamar || "-"}
                          </div>
                        </div>
                        <div className="col-sm-6">
                          <div className="text-muted">Status Pemesanan</div>
                          <div className="fw-semibold">
                            {detailMhs.roomInfo.order?.status_pemesanan || "-"}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-muted">
                        Mahasiswa ini belum memiliki data pemesanan kamar.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mhs-modal-foot">
                <button
                  type="button"
                  className="btn btn-primary rounded-3 px-4 fw-semibold"
                  onClick={() => setDetailMhs(null)}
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

export default Mahasiswa;