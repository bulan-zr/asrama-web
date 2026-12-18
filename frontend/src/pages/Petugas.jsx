import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./Petugas.css";

const PETUGAS_API = "http://localhost:3000/api/petugas";
const PENUGASAN_API = "http://localhost:3000/api/petugas-pengaduan";

const PAGE_SIZE = 6;

const INITIAL_FORM = {
  nama: "",
  tipe_petugas: "TEKNISI",
  jenis_kelamin: "L",
  email: "",
  no_hp: "",
  alamat: "",
  password: "",
  status_petugas: "TERSEDIA",
};

function Petugas() {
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

  const [petugasList, setPetugasList] = useState([]);
  const [penugasanList, setPenugasanList] = useState([]);

  const [activeTab, setActiveTab] = useState("ALL"); // ALL | AKTIF | NONAKTIF
  const [tipeFilter, setTipeFilter] = useState("ALL"); // ALL | TEKNISI | NON-TEKNISI
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [detailPetugas, setDetailPetugas] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const getPetugasId = (p) => p.id_petugas ?? p.id;

  const getStatusDb = (p) =>
    String(p.status_petugas || p.status || "TERSEDIA").toUpperCase();

  const isAktifPetugas = (p) => getStatusDb(p) !== "NONAKTIF";

  const isSedangBertugas = (p) => {
    if (getStatusDb(p) === "BERTUGAS") return true;
    const id = String(getPetugasId(p));
    return penugasanList.some((t) => {
      const sameId = String(t.id_petugas ?? t.petugas_id ?? "") === id;
      const tStatus = String(t.status_penugasan || t.status || "").toUpperCase();
      return (
        sameId &&
        !["SELESAI", "BATAL", "DIBATALKAN", "DONE"].includes(tStatus)
      );
    });
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resP, resT] = await Promise.all([
        fetch(PETUGAS_API, { headers }),
        fetch(PENUGASAN_API, { headers }).catch(() => null),
      ]);

      if (!resP.ok) throw new Error("Gagal memuat data petugas");
      const dP = await resP.json();
      setPetugasList(Array.isArray(dP) ? dP : dP.data || []);

      if (resT?.ok) {
        const dT = await resT.json();
        setPenugasanList(Array.isArray(dT) ? dT : dT.data || []);
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memuat petugas",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const stats = useMemo(() => {
    const semua = petugasList.length;
    const aktif = petugasList.filter((p) => isAktifPetugas(p)).length;
    const nonaktif = semua - aktif;
    return { semua, aktif, nonaktif };
  }, [petugasList, penugasanList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return petugasList.filter((p) => {
      const aktif = isAktifPetugas(p);
      if (activeTab === "AKTIF" && !aktif) return false;
      if (activeTab === "NONAKTIF" && aktif) return false;

      const tipe = String(p.tipe_petugas || "").toUpperCase();
      if (tipeFilter !== "ALL" && tipe !== tipeFilter) return false;

      if (!q) return true;
      const nama = String(p.nama || "").toLowerCase();
      const email = String(p.email || "").toLowerCase();
      const hp = String(p.no_hp || "").toLowerCase();
      const alamat = String(p.alamat || "").toLowerCase();
      const status = getStatusDb(p).toLowerCase();
      return (
        nama.includes(q) ||
        tipe.toLowerCase().includes(q) ||
        email.includes(q) ||
        hp.includes(q) ||
        alamat.includes(q) ||
        status.includes(q)
      );
    });
  }, [petugasList, activeTab, tipeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleRows = filteredList.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

  const handleTambahPetugas = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlertMsg(null);
    try {
      const payload = {
        ...formData,
        status_petugas: "TERSEDIA",
      };
      const res = await fetch(PETUGAS_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal menambah petugas");
      }
      setShowAddModal(false);
      setFormData(INITIAL_FORM);
      setAlertMsg({ type: "success", text: "Petugas baru berhasil ditambahkan." });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menambah petugas",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNonaktifkan = async (p) => {
    if (isSedangBertugas(p)) {
      setAlertMsg({
        type: "warning",
        text: `Petugas ${p.nama} tidak bisa dinonaktifkan karena sedang BERTUGAS.`,
      });
      return;
    }

    const id = getPetugasId(p);
    if (!window.confirm(`Nonaktifkan petugas ${p.nama}?`)) return;

    setUpdatingId(id);
    setAlertMsg(null);
    try {
      const res = await fetch(`${PETUGAS_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...p,
          status_petugas: "NONAKTIF",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal menonaktifkan petugas"
        );
      }
      setAlertMsg({
        type: "success",
        text: `Petugas ${p.nama} berhasil diubah menjadi NONAKTIF.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menonaktifkan petugas",
      });
    } finally {
      setUpdatingId(null);
    }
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
      <div className="ptg-pagination-wrap">
        <div className="ptg-pagination">
          <button
            type="button"
            className="ptg-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="ptg-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="ptg-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`ptg-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="ptg-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="ptg-page-btn"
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
      className="ptg-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri */}
      <div className="ptg-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <div className="ptg-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Kelola Petugas</h3>
            <p className="ptg-hero-sub small mb-0">
              Kelola petugas asrama (TEKNISI &amp; NON-TEKNISI), pantau status
              BERTUGAS, dan lihat detail lengkap.
            </p>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="ptg-stat-pill">
              <div className="small opacity-75">Semua</div>
              <div className="fs-5 fw-bold">{stats.semua}</div>
            </div>
            <div className="ptg-stat-pill">
              <div className="small opacity-75">Aktif</div>
              <div className="fs-5 fw-bold">{stats.aktif}</div>
            </div>
            <div className="ptg-stat-pill">
              <div className="small opacity-75">Nonaktif</div>
              <div className="fs-5 fw-bold">{stats.nonaktif}</div>
            </div>
            <button
              type="button"
              className="btn btn-light fw-semibold text-primary rounded-3 px-3 py-2 ms-1"
              onClick={() => {
                setFormData(INITIAL_FORM);
                setShowAddModal(true);
              }}
            >
              + Tambah Petugas
            </button>
          </div>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="ptg-card p-4">
        {/* Tabs: Semua | Aktif | Nonaktif */}
        <div className="d-flex flex-wrap gap-2 mb-3">
          <button
            type="button"
            className={`ptg-tab-btn ${activeTab === "ALL" ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab("ALL");
              setPage(1);
            }}
          >
            Semua <span className="badge bg-light text-dark">{stats.semua}</span>
          </button>
          <button
            type="button"
            className={`ptg-tab-btn ${activeTab === "AKTIF" ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab("AKTIF");
              setPage(1);
            }}
          >
            Aktif <span className="badge bg-light text-dark">{stats.aktif}</span>
          </button>
          <button
            type="button"
            className={`ptg-tab-btn ${
              activeTab === "NONAKTIF" ? "is-active" : ""
            }`}
            onClick={() => {
              setActiveTab("NONAKTIF");
              setPage(1);
            }}
          >
            Nonaktif{" "}
            <span className="badge bg-light text-dark">{stats.nonaktif}</span>
          </button>
        </div>

        {/* Search Ketik + Dropdown Tipe (TEKNISI / NON-TEKNISI) */}
        <div className="row g-2 mb-4">
          <div className="col-md-8">
            <input
              type="text"
              className="form-control ptg-input"
              placeholder="Cari nama, tipe, status, email, HP, atau alamat..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-4">
            <select
              className="form-select ptg-input"
              value={tipeFilter}
              onChange={(e) => {
                setTipeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Tipe</option>
              <option value="TEKNISI">TEKNISI</option>
              <option value="NON-TEKNISI">NON-TEKNISI</option>
            </select>
          </div>
        </div>

        {/* Tabel: Nama | Tipe | Status | Aksi */}
        {loading ? (
          <div className="text-muted small py-3">Memuat data petugas...</div>
        ) : visibleRows.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Tidak ada petugas yang sesuai.
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table ptg-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Nama</th>
                    <th>Tipe</th>
                    <th>Status</th>
                    <th className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((p) => {
                    const id = getPetugasId(p);
                    const aktif = isAktifPetugas(p);
                    const sedangBertugas = isSedangBertugas(p);
                    const statusDb = getStatusDb(p);
                    const statusLabel = sedangBertugas ? "BERTUGAS" : statusDb;

                    return (
                      <tr key={id}>
                        <td className="ptg-name-text">{p.nama}</td>
                        <td>
                          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-1">
                            {p.tipe_petugas || "-"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge rounded-pill px-3 py-1 ${
                              statusLabel === "NONAKTIF"
                                ? "bg-secondary-subtle text-secondary"
                                : statusLabel === "BERTUGAS"
                                ? "bg-warning-subtle text-warning-emphasis"
                                : "bg-success-subtle text-success"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary rounded-3 px-3 me-2"
                            onClick={() =>
                              setDetailPetugas({
                                ...p,
                                _statusLabel: statusLabel,
                                _sedangBertugas: sedangBertugas,
                              })
                            }
                          >
                            Detail
                          </button>
                          {aktif && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-3 px-3"
                              disabled={updatingId === id || sedangBertugas}
                              title={
                                sedangBertugas
                                  ? "Tidak bisa dinonaktifkan saat BERTUGAS"
                                  : "Nonaktifkan petugas"
                              }
                              onClick={() => handleNonaktifkan(p)}
                            >
                              {updatingId === id ? "..." : "Nonaktifkan"}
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

      {/* Modal Detail Petugas */}
      <AnimatePresence>
        {detailPetugas && (
          <motion.div
            className="ptg-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailPetugas(null)}
          >
            <motion.div
              className="ptg-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ptg-modal-head">
                <div>
                  <h6 className="fw-semibold mb-0">{detailPetugas.nama}</h6>
                  <div className="small opacity-85">
                    ID: {getPetugasId(detailPetugas)} •{" "}
                    {detailPetugas.tipe_petugas || "-"}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailPetugas(null)}
                />
              </div>

              <div className="ptg-modal-body small">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <div className="ptg-info-box">
                      <div className="text-muted">Nama Lengkap</div>
                      <div className="fw-semibold">{detailPetugas.nama}</div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="ptg-info-box">
                      <div className="text-muted">Tipe Petugas</div>
                      <div className="fw-semibold">
                        {detailPetugas.tipe_petugas || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="ptg-info-box">
                      <div className="text-muted">Jenis Kelamin</div>
                      <div className="fw-semibold">
                        {detailPetugas.jenis_kelamin === "P"
                          ? "Perempuan (P)"
                          : "Laki-laki (L)"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="ptg-info-box">
                      <div className="text-muted">Status Petugas</div>
                      <div className="fw-semibold">
                        {detailPetugas._statusLabel}
                        {detailPetugas._sedangBertugas
                          ? " (Tidak bisa dinonaktifkan)"
                          : ""}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="ptg-info-box">
                      <div className="text-muted">Email</div>
                      <div className="fw-semibold">
                        {detailPetugas.email || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="ptg-info-box">
                      <div className="text-muted">No. HP</div>
                      <div className="fw-semibold">
                        {detailPetugas.no_hp || "-"}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="ptg-info-box">
                      <div className="text-muted">Alamat</div>
                      <div className="fw-semibold">
                        {detailPetugas.alamat || "-"}
                      </div>
                    </div>
                  </div>
                  {detailPetugas.created_at && (
                    <div className="col-12">
                      <div className="ptg-info-box">
                        <div className="text-muted">Terdaftar Sejak</div>
                        <div className="fw-semibold">
                          {String(detailPetugas.created_at)
                            .replace("T", " ")
                            .slice(0, 19)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="ptg-modal-foot">
                <button
                  type="button"
                  className="btn btn-primary rounded-3 px-4 fw-semibold"
                  onClick={() => setDetailPetugas(null)}
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tambah Petugas */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            className="ptg-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              className="ptg-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ptg-modal-head">
                <h6 className="fw-semibold mb-0">Tambah Petugas Baru</h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowAddModal(false)}
                />
              </div>

              <form
                onSubmit={handleTambahPetugas}
                className="d-flex flex-column flex-grow-1 overflow-hidden"
              >
                <div className="ptg-modal-body small">
                  <div className="row g-3">
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">Nama Lengkap</label>
                      <input
                        type="text"
                        className="form-control ptg-input"
                        value={formData.nama}
                        onChange={(e) =>
                          setFormData({ ...formData, nama: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">Tipe Petugas</label>
                      <select
                        className="form-select ptg-input"
                        value={formData.tipe_petugas}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            tipe_petugas: e.target.value,
                          })
                        }
                      >
                        <option value="TEKNISI">TEKNISI</option>
                        <option value="NON-TEKNISI">NON-TEKNISI</option>
                      </select>
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">Jenis Kelamin</label>
                      <select
                        className="form-select ptg-input"
                        value={formData.jenis_kelamin}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            jenis_kelamin: e.target.value,
                          })
                        }
                      >
                        <option value="L">L</option>
                        <option value="P">P</option>
                      </select>
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">No. HP</label>
                      <input
                        type="text"
                        maxLength={15}
                        className="form-control ptg-input"
                        value={formData.no_hp}
                        onChange={(e) =>
                          setFormData({ ...formData, no_hp: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">Email</label>
                      <input
                        type="email"
                        maxLength={100}
                        className="form-control ptg-input"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label fw-semibold">Password</label>
                      <input
                        type="password"
                        className="form-control ptg-input"
                        value={formData.password}
                        onChange={(e) =>
                          setFormData({ ...formData, password: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold">Alamat</label>
                      <textarea
                        rows={2}
                        className="form-control ptg-input"
                        value={formData.alamat}
                        onChange={(e) =>
                          setFormData({ ...formData, alamat: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="ptg-modal-foot">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3"
                    onClick={() => setShowAddModal(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary rounded-3 px-4 fw-semibold"
                    disabled={submitting}
                  >
                    {submitting ? "Menyimpan..." : "Simpan Petugas"}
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

export default Petugas;