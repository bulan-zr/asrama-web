import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./Gedung.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const ADMIN_API = "http://localhost:3000/api/admin";

const PAGE_SIZE = 5;

function Gedung() {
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

  const myAdminId = String(currentUser?.id ?? currentUser?.id_admin ?? "");

  const [gedungList, setGedungList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [pemesananList, setPemesananList] = useState([]);
  const [adminList, setAdminList] = useState([]);

  // Search & filter tipe
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTipe, setFilterTipe] = useState("ALL");
  const [page, setPage] = useState(1);

  // Modal Buat / Edit Gedung
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGedung, setEditingGedung] = useState(null);
  const [formData, setFormData] = useState({
    kode_gedung: "",
    kategori_gedung: "L",
    kapasitas_kamar: 20,
    tarif: 750000,
    alamat: "",
    fasilitas_text: "Kasur, Lemari, Meja Belajar",
  });

  // Modal Detail Gedung
  const [detailGedung, setDetailGedung] = useState(null);

  // Pop-up peringatan saat Edit/Hapus diklik pada gedung yang masih dihuni
  const [lockedPopup, setLockedPopup] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const fetchData = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resGed, resKmr, resPesan, resAdmin] = await Promise.all([
        fetch(GEDUNG_API, { headers }),
        fetch(KAMAR_API, { headers }).catch(() => null),
        fetch(PEMESANAN_API, { headers }).catch(() => null),
        fetch(ADMIN_API, { headers }).catch(() => null),
      ]);

      if (!resGed.ok) {
        throw new Error(
          resGed.status === 401 || resGed.status === 403
            ? "Akses ditolak (403). Silakan login ulang."
            : "Tidak dapat terhubung ke server"
        );
      }

      const dGed = await resGed.json();
      setGedungList(Array.isArray(dGed) ? dGed : dGed.data || []);

      if (resKmr && resKmr.ok) {
        const dKmr = await resKmr.json();
        setKamarList(Array.isArray(dKmr) ? dKmr : dKmr.data || []);
      }

      if (resPesan && resPesan.ok) {
        const dPesan = await resPesan.json();
        setPemesananList(Array.isArray(dPesan) ? dPesan : dPesan.data || []);
      }

      if (resAdmin && resAdmin.ok) {
        const dAdmin = await resAdmin.json();
        setAdminList(Array.isArray(dAdmin) ? dAdmin : dAdmin.data || []);
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text:
          err.message === "Failed to fetch"
            ? "Tidak dapat terhubung ke server"
            : err.message || "Gagal memuat data gedung",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getGedungStats = (gdg) => {
    const idG = String(gdg.id_gedung ?? gdg.id ?? "");
    const kapasitas = Number(gdg.kapasitas_kamar ?? gdg.jumlah_kamar ?? 0);

    const roomsInGedung = kamarList.filter(
      (k) => String(k.id_gedung) === idG
    );
    const roomIds = new Set(
      roomsInGedung.map((k) => String(k.id_kamar ?? k.id))
    );

    const activeOrdersInGedung = pemesananList.filter((p) => {
      const statusP = String(p.status_pemesanan || "").toUpperCase();
      const isActive = statusP === "AKTIF" || statusP === "TERJADWAL";
      return isActive && roomIds.has(String(p.id_kamar));
    });

    const occupiedRoomIds = new Set(
      roomsInGedung
        .filter((k) => String(k.status_kamar || "").toUpperCase() === "TERISI")
        .map((k) => String(k.id_kamar ?? k.id))
    );

    activeOrdersInGedung.forEach((p) => {
      occupiedRoomIds.add(String(p.id_kamar));
    });

    const terhuni = occupiedRoomIds.size;
    const basisTotal =
      roomsInGedung.length > 0
        ? Math.max(kapasitas, roomsInGedung.length)
        : kapasitas;
    const sisa = Math.max(0, basisTotal - terhuni);
    const punyaPenghuni = terhuni > 0 || activeOrdersInGedung.length > 0;

    const adminObj = adminList.find(
      (a) => String(a.id_admin ?? a.id) === String(gdg.id_admin)
    );
    const namaAdmin =
      adminObj?.nama ||
      (String(gdg.id_admin) === myAdminId ? currentUser?.nama : "") ||
      `Admin #${gdg.id_admin}`;

    return {
      kapasitas,
      terhuni,
      sisa,
      punyaPenghuni,
      namaAdmin,
      roomsInGedung,
    };
  };

  const myGedungList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gedungList.filter((g) => {
      if (String(g.id_admin) !== myAdminId) return false;
      if (filterTipe !== "ALL" && g.kategori_gedung !== filterTipe) {
        return false;
      }
      if (!q) return true;
      const kode = String(g.kode_gedung || "").toLowerCase();
      const alamat = String(g.alamat || "").toLowerCase();
      const tipeLabel = g.kategori_gedung === "P" ? "putri perempuan" : "putra laki";
      return kode.includes(q) || alamat.includes(q) || tipeLabel.includes(q);
    });
  }, [gedungList, myAdminId, searchQuery, filterTipe]);

  const totalPages = Math.max(1, Math.ceil(myGedungList.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visibleGedung = myGedungList.slice(startIdx, startIdx + PAGE_SIZE);

  const openCreateModal = () => {
    setEditingGedung(null);
    setFormData({
      kode_gedung: "",
      kategori_gedung: "L",
      kapasitas_kamar: 20,
      tarif: 750000,
      alamat: "",
      fasilitas_text: "Kasur, Lemari, Meja Belajar",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (gdg) => {
    const stats = getGedungStats(gdg);
    if (stats.punyaPenghuni) {
      setLockedPopup({
        kode: gdg.kode_gedung,
        terhuni: stats.terhuni,
        aksi: "mengedit",
      });
      return;
    }

    setEditingGedung(gdg);
    setFormData({
      kode_gedung: gdg.kode_gedung || "",
      kategori_gedung: gdg.kategori_gedung || "L",
      kapasitas_kamar: gdg.kapasitas_kamar ?? gdg.jumlah_kamar ?? 20,
      tarif: Number(gdg.tarif ?? gdg.tarif_kamar ?? gdg.harga_bulanan ?? 750000),
      alamat: gdg.alamat || "",
      fasilitas_text: "",
    });
    setIsModalOpen(true);
  };

  const handleSubmitGedung = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlertMsg(null);

    const kapasitasNum = Number(formData.kapasitas_kamar) || 0;
    const tarifNum = Number(formData.tarif) || 0;
    const adminIdNum = Number(myAdminId) || Number(editingGedung?.id_admin) || 1;

    const fasilitasArr = String(formData.fasilitas_text || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editingGedung) {
        const idG = editingGedung.id_gedung ?? editingGedung.id;
        const payloadUpdate = {
          kode_gedung: formData.kode_gedung.trim(),
          kategori_gedung: formData.kategori_gedung,
          kapasitas_kamar: kapasitasNum,
          tarif: tarifNum,
          alamat: formData.alamat.trim(),
          id_admin: adminIdNum,
        };

        const res = await fetch(`${GEDUNG_API}/${idG}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify(payloadUpdate),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || data.error || "Gagal memperbarui gedung");
        }

        setAlertMsg({
          type: "success",
          text: `Gedung ${payloadUpdate.kode_gedung} berhasil diperbarui.`,
        });
      } else {
        const payloadCreate = {
          kode_gedung: formData.kode_gedung.trim(),
          kategori_gedung: formData.kategori_gedung,
          kapasitas_kamar: kapasitasNum,
          tarif: tarifNum,
          alamat: formData.alamat.trim(),
          id_admin: adminIdNum,
          fasilitas: fasilitasArr,
        };

        const res = await fetch(GEDUNG_API, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify(payloadCreate),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || data.error || "Gagal membuat gedung");
        }

        setAlertMsg({
          type: "success",
          text:
            data.message ||
            `Gedung ${payloadCreate.kode_gedung} berhasil dibuat & di-generate.`,
        });
      }

      setIsModalOpen(false);
      setEditingGedung(null);
      await fetchData();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menyimpan gedung",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteGedung = async (gdg) => {
    const stats = getGedungStats(gdg);
    if (stats.punyaPenghuni) {
      setLockedPopup({
        kode: gdg.kode_gedung,
        terhuni: stats.terhuni,
        aksi: "menghapus",
      });
      return;
    }

    const idG = gdg.id_gedung ?? gdg.id;
    if (!idG) return;

    setBusyId(idG);
    setAlertMsg(null);
    try {
      const res = await fetch(`${GEDUNG_API}/${idG}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal menghapus gedung");
      }

      setAlertMsg({
        type: "success",
        text: `Gedung ${gdg.kode_gedung} berhasil dihapus.`,
      });
      await fetchData();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal menghapus gedung",
      });
    } finally {
      setBusyId(null);
    }
  };

  const buildPageItems = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 3) {
      return [1, 2, 3, "...", totalPages];
    }
    if (currentPage >= totalPages - 2) {
      return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
  };

  const detailStats = detailGedung ? getGedungStats(detailGedung) : null;

  return (
    <motion.div
      className="gdg-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Rata Kiri */}
      <div className="gdg-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="text-start">
            <div className="gdg-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Kelola Gedung</h3>
            <p className="gdg-hero-sub small mb-0">
              Menampilkan gedung yang Anda pegang beserta kapasitas, sisa kamar,
              dan generate kamar/fasilitas.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-light fw-bold text-primary px-4 py-2 rounded-3"
            onClick={openCreateModal}
          >
            + Buat Gedung &amp; Generate
          </button>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="gdg-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h6 className="fw-bold mb-0">Gedung yang Anda Pegang</h6>
            <div className="text-muted small">
              Hanya gedung yang ditugaskan kepada akun Anda
            </div>
          </div>
          <span className="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill">
            {myGedungList.length} Gedung
          </span>
        </div>

        {/* Search & Filter Tipe */}
        <div className="gdg-toolbar mb-4">
          <div className="gdg-search-wrap">
            <input
              type="text"
              className="form-control gdg-input"
              placeholder="Cari kode gedung atau lokasi..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="gdg-filter-wrap">
            <select
              className="form-select gdg-input"
              value={filterTipe}
              onChange={(e) => {
                setFilterTipe(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Tipe</option>
              <option value="L">Laki-laki / Putra (L)</option>
              <option value="P">Perempuan / Putri (P)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-muted small py-3">Memuat data gedung...</div>
        ) : visibleGedung.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Tidak ada gedung yang cocok dengan filter Anda.
          </div>
        ) : (
          <>
            <div className="d-flex flex-column gap-3">
              {visibleGedung.map((gdg, idx) => {
                const idG = gdg.id_gedung ?? gdg.id ?? idx;
                const stats = getGedungStats(gdg);
                const isPutri = gdg.kategori_gedung === "P";
                const tipeLabel = isPutri ? "Perempuan (Putri)" : "Laki-laki (Putra)";

                return (
                  <div
                    key={idG}
                    className={`gdg-item-card ${isPutri ? "is-putri" : ""}`}
                  >
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <span className="fw-bold text-dark fs-6">
                          Gedung {gdg.kode_gedung}
                        </span>
                        <span
                          className={`badge rounded-pill px-3 py-2 ${
                            isPutri
                              ? "bg-danger-subtle text-danger"
                              : "bg-primary-subtle text-primary"
                          }`}
                        >
                          {tipeLabel}
                        </span>
                        <span
                          className={`badge rounded-pill px-3 py-2 ${
                            stats.sisa > 0
                              ? "bg-success-subtle text-success"
                              : "bg-secondary-subtle text-secondary"
                          }`}
                        >
                          Sisa {stats.sisa} kamar
                        </span>
                      </div>

                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <button
                          type="button"
                          className="btn btn-sm gdg-btn-detail"
                          onClick={() => setDetailGedung(gdg)}
                        >
                          Detail
                        </button>

                        {stats.punyaPenghuni ? (
                          <button
                            type="button"
                            className="gdg-locked-trigger"
                            onClick={() =>
                              setLockedPopup({
                                kode: gdg.kode_gedung,
                                terhuni: stats.terhuni,
                                aksi: "mengedit / menghapus",
                              })
                            }
                          >
                            Terkunci (Ada Penghuni)
                          </button>
                        ) : null}

                        <button
                          type="button"
                          className="btn btn-sm gdg-btn-edit"
                          disabled={stats.punyaPenghuni}
                          onClick={() => openEditModal(gdg)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm gdg-btn-delete"
                          disabled={busyId === idG || stats.punyaPenghuni}
                          onClick={() => handleDeleteGedung(gdg)}
                        >
                          {busyId === idG ? "Menghapus..." : "Hapus"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {myGedungList.length > PAGE_SIZE && (
              <div className="gdg-pagination-wrap">
                <div className="gdg-pagination">
                  <button
                    type="button"
                    className="gdg-page-btn"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(1)}
                    aria-label="Halaman pertama"
                  >
                    «
                  </button>
                  <button
                    type="button"
                    className="gdg-page-btn"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Halaman sebelumnya"
                  >
                    ‹
                  </button>

                  {buildPageItems().map((item, i) =>
                    item === "..." ? (
                      <span key={`dots-${i}`} className="gdg-page-dots">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        className={`gdg-page-btn ${
                          currentPage === item ? "is-active" : ""
                        }`}
                        onClick={() => setPage(item)}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    className="gdg-page-btn"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Halaman berikutnya"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    className="gdg-page-btn"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(totalPages)}
                    aria-label="Halaman terakhir"
                  >
                    »
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pop-up Peringatan Terkunci (Edit / Hapus) */}
      <AnimatePresence>
        {lockedPopup && (
          <motion.div
            className="gdg-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLockedPopup(null)}
          >
            <motion.div
              className="gdg-modal gdg-modal-sm"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="gdg-modal-head is-warning">
                <div className="fw-bold">Aksi Dinonaktifkan</div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setLockedPopup(null)}
                />
              </div>
              <div className="p-4 small">
                <p className="mb-2 fw-semibold text-dark">
                  Ada kamar yang sedang dihuni — Edit &amp; Hapus dinonaktifkan.
                </p>
                <p className="text-muted mb-0">
                  Gedung <strong>{lockedPopup.kode}</strong> masih memiliki{" "}
                  <strong>{lockedPopup.terhuni} kamar terhuni</strong>, sehingga
                  tidak dapat {lockedPopup.aksi}.
                </p>
              </div>
              <div className="gdg-modal-foot">
                <button
                  type="button"
                  className="btn btn-warning text-white fw-semibold rounded-3 px-4"
                  onClick={() => setLockedPopup(null)}
                >
                  Mengerti
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Detail Gedung */}
      <AnimatePresence>
        {detailGedung && detailStats && (
          <motion.div
            className="gdg-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailGedung(null)}
          >
            <motion.div
              className="gdg-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="gdg-modal-head">
                <div>
                  <h6 className="fw-bold mb-0">
                    Detail Gedung {detailGedung.kode_gedung}
                  </h6>
                  <div className="small opacity-90">
                    Tipe:{" "}
                    {detailGedung.kategori_gedung === "P"
                      ? "Perempuan (Putri)"
                      : "Laki-laki (Putra)"}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailGedung(null)}
                />
              </div>

              <div className="p-4 small">
                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <div className="gdg-spec-card">
                      <div className="text-muted">Admin Pemantau</div>
                      <strong className="text-dark">{detailStats.namaAdmin}</strong>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="gdg-spec-card">
                      <div className="text-muted">Tarif</div>
                      <strong className="text-success">
                        Rp{" "}
                        {Number(detailGedung.tarif || 0).toLocaleString("id-ID")}
                      </strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="gdg-spec-card">
                      <div className="text-muted">Kapasitas</div>
                      <strong className="text-dark">{detailStats.kapasitas}</strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="gdg-spec-card">
                      <div className="text-muted">Terhuni</div>
                      <strong className="text-danger">{detailStats.terhuni}</strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="gdg-spec-card">
                      <div className="text-muted">Sisa</div>
                      <strong className="text-primary">{detailStats.sisa}</strong>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="gdg-spec-card">
                      <div className="text-muted">Alamat Lengkap</div>
                      <strong className="text-dark">
                        {detailGedung.alamat || "-"}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="fw-bold mb-2">Daftar Kamar di Gedung Ini</div>
                {detailStats.roomsInGedung.length === 0 ? (
                  <div className="text-muted">Belum ada data kamar.</div>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {detailStats.roomsInGedung.map((km) => {
                      const st = String(km.status_kamar || "KOSONG").toUpperCase();
                      const isTerisi = st === "TERISI";
                      return (
                        <span
                          key={km.id_kamar ?? km.id}
                          className={`badge px-3 py-2 rounded-pill ${
                            isTerisi
                              ? "bg-danger-subtle text-danger"
                              : "bg-success-subtle text-success"
                          }`}
                        >
                          {km.no_kamar} • {st}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="gdg-modal-foot mx-n4 mb-n4 mt-4">
                  <button
                    type="button"
                    className="btn gdg-btn-detail px-4"
                    onClick={() => setDetailGedung(null)}
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Buat / Edit Gedung */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="gdg-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && setIsModalOpen(false)}
          >
            <motion.div
              className="gdg-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="gdg-modal-head">
                <div className="d-flex align-items-center gap-3">
                  <div className="gdg-modal-icon">+</div>
                  <div>
                    <h6 className="fw-bold mb-0">
                      {editingGedung
                        ? `Edit Gedung ${editingGedung.kode_gedung}`
                        : "Buat Gedung & Generate"}
                    </h6>
                    <div className="small opacity-90">
                      {editingGedung
                        ? "Perbarui informasi gedung yang Anda pegang"
                        : "Buat gedung baru serta otomatis generate kamar & fasilitas"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  disabled={submitting}
                  onClick={() => setIsModalOpen(false)}
                />
              </div>

              <form onSubmit={handleSubmitGedung} className="p-4 small">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label className="gdg-label">Kode Gedung</label>
                    <input
                      type="text"
                      className="form-control gdg-input"
                      placeholder="Contoh: GD-A / GP-A"
                      value={formData.kode_gedung}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          kode_gedung: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="gdg-label">Tipe / Kategori</label>
                    <select
                      className="form-select gdg-input"
                      value={formData.kategori_gedung}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          kategori_gedung: e.target.value,
                        })
                      }
                    >
                      <option value="L">Laki-laki / Putra (L)</option>
                      <option value="P">Perempuan / Putri (P)</option>
                    </select>
                  </div>

                  <div className="col-sm-6">
                    <label className="gdg-label">Kapasitas Kamar</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control gdg-input"
                      value={formData.kapasitas_kamar}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          kapasitas_kamar: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="gdg-label">Tarif (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control gdg-input"
                      value={formData.tarif}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tarif: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="col-12">
                    <label className="gdg-label">Alamat / Lokasi</label>
                    <input
                      type="text"
                      className="form-control gdg-input"
                      placeholder="Alamat atau lokasi gedung"
                      value={formData.alamat}
                      onChange={(e) =>
                        setFormData({ ...formData, alamat: e.target.value })
                      }
                      required
                    />
                  </div>

                  {!editingGedung && (
                    <div className="col-12">
                      <label className="gdg-label">
                        Fasilitas Gedung (Pisahkan koma — otomatis ke semua kamar)
                      </label>
                      <input
                        type="text"
                        className="form-control gdg-input"
                        placeholder="Contoh: Kasur, Lemari, Meja Belajar"
                        value={formData.fasilitas_text}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            fasilitas_text: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="gdg-modal-foot mx-n4 mb-n4 mt-4">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3 fw-semibold"
                    disabled={submitting}
                    onClick={() => setIsModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn gdg-btn-detail px-4"
                    disabled={submitting}
                  >
                    {submitting
                      ? "Memproses..."
                      : editingGedung
                      ? "Simpan Perubahan"
                      : "Buat Gedung & Generate"}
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

export default Gedung;