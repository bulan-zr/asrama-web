import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./Fasilitas.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";

const PAGE_SIZE = 6;

function Fasilitas() {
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
  const [fasilitasList, setFasilitasList] = useState([]);

  // Filter & paging
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGedungId, setSelectedGedungId] = useState("ALL");
  const [page, setPage] = useState(1);

  // Drawer / toggle kerusakan
  const [showIssuesDrawer, setShowIssuesDrawer] = useState(false);

  // Modal detail fasilitas
  const [detailFasilitas, setDetailFasilitas] = useState(null);

  // Modal tambah fasilitas
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    id_gedung: "",
    nama_fasilitas: "",
    status_kondisi: "BAIK",
    target_kamar: "ALL", // ALL = semua kamar gedung terpilih
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resG, resK, resF] = await Promise.all([
        fetch(GEDUNG_API, { headers }),
        fetch(KAMAR_API, { headers }),
        fetch(FASILITAS_API, { headers }),
      ]);

      if (!resG.ok || !resK.ok || !resF.ok) {
        throw new Error("Gagal memuat data fasilitas");
      }

      const dG = await resG.json();
      const dK = await resK.json();
      const dF = await resF.json();

      const gArr = Array.isArray(dG) ? dG : dG.data || [];
      const kArr = Array.isArray(dK) ? dK : dK.data || [];
      const fArr = Array.isArray(dF) ? dF : dF.data || [];

      setGedungList(gArr);
      setKamarList(kArr);
      setFasilitasList(fArr);

      if (gArr.length > 0 && !addForm.id_gedung) {
        setAddForm((prev) => ({
          ...prev,
          id_gedung: String(gArr[0].id_gedung ?? gArr[0].id),
        }));
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memuat fasilitas",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const kamarMap = useMemo(() => {
    const map = new Map();
    kamarList.forEach((k) => {
      map.set(String(k.id_kamar ?? k.id), k);
    });
    return map;
  }, [kamarList]);

  const gedungMap = useMemo(() => {
    const map = new Map();
    gedungList.forEach((g) => {
      map.set(String(g.id_gedung ?? g.id), g);
    });
    return map;
  }, [gedungList]);

  const isIssueCondition = (kondisi) => {
    const k = String(kondisi || "").toUpperCase();
    return k.includes("PERLU") || k.includes("RUSAK") || k.includes("GANTI");
  };

  const enrichedFasilitas = useMemo(() => {
    return fasilitasList
      .filter((f) => String(f.status_aktif || "AKTIF").toUpperCase() !== "DIAFKIRKAN")
      .map((f) => {
        const km = kamarMap.get(String(f.id_kamar));
        const gd = km ? gedungMap.get(String(km.id_gedung)) : null;
        return {
          ...f,
          no_kamar: km?.no_kamar || "-",
          status_kamar: km?.status_kamar || "KOSONG",
          id_gedung: gd?.id_gedung ?? km?.id_gedung ?? null,
          kode_gedung: gd?.kode_gedung || "-",
          kategori_gedung: gd?.kategori_gedung || "L",
          alamat_gedung: gd?.alamat || "-",
          is_issue: isIssueCondition(f.status_kondisi),
        };
      });
  }, [fasilitasList, kamarMap, gedungMap]);

  const issueItems = useMemo(
    () => enrichedFasilitas.filter((f) => f.is_issue),
    [enrichedFasilitas]
  );

  const groupedFasilitas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups = new Map();

    enrichedFasilitas.forEach((item) => {
      if (
        selectedGedungId !== "ALL" &&
        String(item.id_gedung) !== String(selectedGedungId)
      ) {
        return;
      }

      const key = String(item.nama_fasilitas || "").trim().toLowerCase();
      if (!key) return;

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          nama_fasilitas: item.nama_fasilitas,
          total: 0,
          issueCount: 0,
          items: [],
          gedungBreakdown: new Map(),
        });
      }

      const grp = groups.get(key);
      grp.total += 1;
      if (item.is_issue) grp.issueCount += 1;
      grp.items.push(item);

      const gKey = String(item.id_gedung ?? item.kode_gedung);
      if (!grp.gedungBreakdown.has(gKey)) {
        grp.gedungBreakdown.set(gKey, {
          id_gedung: item.id_gedung,
          kode_gedung: item.kode_gedung,
          kategori_gedung: item.kategori_gedung,
          alamat_gedung: item.alamat_gedung,
          jumlah: 0,
          rusak: 0,
        });
      }
      const gInfo = grp.gedungBreakdown.get(gKey);
      gInfo.jumlah += 1;
      if (item.is_issue) gInfo.rusak += 1;
    });

    const list = Array.from(groups.values()).map((grp) => ({
      ...grp,
      breakdownList: Array.from(grp.gedungBreakdown.values()),
    }));

    // Fasilitas yang perlu perbaikan/ganti otomatis naik ke atas
    list.sort((a, b) => {
      if (b.issueCount !== a.issueCount) return b.issueCount - a.issueCount;
      return a.nama_fasilitas.localeCompare(b.nama_fasilitas);
    });

    if (!q) return list;
    return list.filter((grp) => {
      const matchNama = grp.nama_fasilitas.toLowerCase().includes(q);
      const matchGedung = grp.breakdownList.some((b) =>
        String(b.kode_gedung || "").toLowerCase().includes(q)
      );
      return matchNama || matchGedung;
    });
  }, [enrichedFasilitas, selectedGedungId, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(groupedFasilitas.length / PAGE_SIZE));
  const curPage = Math.min(page, totalPages);
  const visibleGroups = groupedFasilitas.slice(
    (curPage - 1) * PAGE_SIZE,
    curPage * PAGE_SIZE
  );

  const roomsForAddGedung = useMemo(() => {
    if (!addForm.id_gedung) return [];
    return kamarList.filter(
      (k) => String(k.id_gedung) === String(addForm.id_gedung)
    );
  }, [kamarList, addForm.id_gedung]);

  const occupiedRoomsCountInAddGedung = useMemo(
    () =>
      roomsForAddGedung.filter(
        (k) => String(k.status_kamar || "").toUpperCase() === "TERISI"
      ).length,
    [roomsForAddGedung]
  );

  const handleTambahFasilitas = async (e) => {
    e.preventDefault();
    if (!addForm.id_gedung || !addForm.nama_fasilitas.trim()) return;

    setSubmitting(true);
    setAlertMsg(null);

    try {
      const targetRooms =
        addForm.target_kamar === "ALL"
          ? roomsForAddGedung
          : roomsForAddGedung.filter(
              (k) => String(k.id_kamar ?? k.id) === String(addForm.target_kamar)
            );

      if (targetRooms.length === 0) {
        throw new Error("Tidak ada kamar pada gedung yang dipilih.");
      }

      for (const rm of targetRooms) {
        const res = await fetch(FASILITAS_API, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            id_kamar: Number(rm.id_kamar ?? rm.id),
            nama_fasilitas: addForm.nama_fasilitas.trim(),
            status_kondisi: addForm.status_kondisi,
            status_aktif: "AKTIF",
          }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d.message || "Gagal menambahkan fasilitas");
        }
      }

      setAlertMsg({
        type: "success",
        text: `Fasilitas "${addForm.nama_fasilitas.trim()}" berhasil ditambahkan ke ${targetRooms.length} kamar.`,
      });
      setIsAddOpen(false);
      setAddForm((prev) => ({ ...prev, nama_fasilitas: "", target_kamar: "ALL" }));
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal menambah fasilitas",
      });
    } finally {
      setSubmitting(false);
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
      <div className="fas-pagination-wrap">
        <div className="fas-pagination">
          <button
            type="button"
            className="fas-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage(1)}
          >
            «
          </button>
          <button
            type="button"
            className="fas-page-btn"
            disabled={curPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {items.map((it, i) =>
            it === "..." ? (
              <span key={`d-${i}`} className="fas-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`fas-page-btn ${curPage === it ? "is-active" : ""}`}
                onClick={() => setPage(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="fas-page-btn"
            disabled={curPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
          <button
            type="button"
            className="fas-page-btn"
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
      className="fas-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Biru Rata Kiri */}
      <div className="fas-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <div className="fas-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Fasilitas</h3>
            <p className="fas-hero-sub small mb-0">
              Fasilitas yang tersedia beserta sebaran gedung dan status
              perbaikan/ganti.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-light fw-bold text-primary px-4 py-2 rounded-3"
            onClick={() => setIsAddOpen(true)}
          >
            + Tambah Fasilitas
          </button>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      <div className="fas-card p-4">
        {/* Toolbar: Search Ketik + Filter Gedung + Tombol Status Kerusakan */}
        <div className="fas-toolbar mb-4">
          <div className="fas-search">
            <input
              type="text"
              className="form-control fas-input"
              placeholder="Cari nama fasilitas atau kode gedung..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="fas-select">
            <select
              className="form-select fas-input"
              value={selectedGedungId}
              onChange={(e) => {
                setSelectedGedungId(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Gedung</option>
              {gedungList.map((g) => (
                <option
                  key={g.id_gedung ?? g.id}
                  value={String(g.id_gedung ?? g.id)}
                >
                  {g.kode_gedung} ({g.kategori_gedung === "P" ? "Putri" : "Putra"})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`fas-alert-btn ${
              issueItems.length > 0 ? "is-danger" : "is-safe"
            }`}
            onClick={() => setShowIssuesDrawer((prev) => !prev)}
          >
            {issueItems.length > 0
              ? `Perlu Perbaikan / Ganti (${issueItems.length})`
              : "Semua Kondisi Aman"}
          </button>
        </div>

        {/* Panel Kerusakan (Muncul saat tombol diklik) */}
        <AnimatePresence>
          {showIssuesDrawer && (
            <motion.div
              className="fas-issue-drawer mb-4 small"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="fw-bold text-danger">
                  Daftar Fasilitas Perlu Perbaikan / Ganti
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowIssuesDrawer(false)}
                />
              </div>

              {issueItems.length === 0 ? (
                <div className="text-muted">
                  Tidak ada fasilitas yang perlu perbaikan atau diganti.
                </div>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {issueItems.map((it) => (
                    <span
                      key={it.id_fasilitas ?? it.id}
                      className="badge bg-danger-subtle text-danger px-3 py-2 rounded-pill"
                    >
                      {it.nama_fasilitas} • {it.kode_gedung} (
                      {it.kategori_gedung === "P" ? "Putri" : "Putra"}) • Kamar{" "}
                      {it.no_kamar} • {it.status_kondisi}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Grid Fasilitas (Maks 6 per halaman, 3x2) */}
        {loading ? (
          <div className="text-muted small py-3">Memuat fasilitas...</div>
        ) : visibleGroups.length === 0 ? (
          <div className="text-center text-muted small py-4">
            Tidak ada fasilitas yang cocok.
          </div>
        ) : (
          <>
            <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-3">
              {visibleGroups.map((grp) => (
                <div key={grp.key} className="col">
                  <div
                    className={`fas-tile ${
                      grp.issueCount > 0 ? "is-issue" : ""
                    }`}
                  >
                    <div>
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <h6 className="fw-bold text-dark mb-0">
                          {grp.nama_fasilitas}
                        </h6>
                        <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                          {grp.total}
                        </span>
                      </div>

                      {grp.issueCount > 0 ? (
                        <span className="badge bg-danger-subtle text-danger rounded-pill mb-3">
                          {grp.issueCount} perlu perbaikan / ganti
                        </span>
                      ) : (
                        <span className="badge bg-success-subtle text-success rounded-pill mb-3">
                          Kondisi baik
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm fas-btn-detail w-100"
                      onClick={() => setDetailFasilitas(grp)}
                    >
                      Detail
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {renderPagination()}
          </>
        )}
      </div>

      {/* Modal Detail Fasilitas + Tipe Gedung */}
      <AnimatePresence>
        {detailFasilitas && (
          <motion.div
            className="fas-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailFasilitas(null)}
          >
            <motion.div
              className="fas-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="fas-modal-head">
                <div>
                  <h6 className="fw-bold mb-0">
                    Detail Fasilitas: {detailFasilitas.nama_fasilitas}
                  </h6>
                  <div className="small opacity-85">
                    Total {detailFasilitas.total} unit terpasang
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDetailFasilitas(null)}
                />
              </div>

              <div className="p-4 small">
                <div className="fw-bold text-dark mb-2">
                  Sebaran per Gedung &amp; Tipe
                </div>
                <div className="d-flex flex-column gap-2">
                  {detailFasilitas.breakdownList.map((b, idx) => (
                    <div
                      key={`${b.kode_gedung}-${idx}`}
                      className="fas-info-row d-flex justify-content-between align-items-center gap-2"
                    >
                      <div>
                        <div className="fw-bold text-dark">
                          Gedung {b.kode_gedung}
                        </div>
                        <div className="text-muted">
                          Tipe:{" "}
                          {b.kategori_gedung === "P"
                            ? "Perempuan (Putri)"
                            : "Laki-laki (Putra)"}{" "}
                          • {b.alamat_gedung}
                        </div>
                      </div>

                      <div className="text-end">
                        <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                          {b.jumlah} unit
                        </span>
                        {b.rusak > 0 && (
                          <div className="text-danger fw-semibold mt-1">
                            {b.rusak} bermasalah
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="fas-modal-foot">
                <button
                  type="button"
                  className="btn fas-btn-detail px-4"
                  onClick={() => setDetailFasilitas(null)}
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tambah Fasilitas */}
      <AnimatePresence>
        {isAddOpen && (
          <motion.div
            className="fas-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && setIsAddOpen(false)}
          >
            <motion.div
              className="fas-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="fas-modal-head">
                <h6 className="fw-bold mb-0">Tambah Fasilitas</h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  disabled={submitting}
                  onClick={() => setIsAddOpen(false)}
                />
              </div>

              <form onSubmit={handleTambahFasilitas} className="p-4 small">
                <div className="mb-3">
                  <label className="form-label fw-semibold">Pilih Gedung</label>
                  <select
                    className="form-select fas-input"
                    value={addForm.id_gedung}
                    onChange={(e) =>
                      setAddForm({
                        ...addForm,
                        id_gedung: e.target.value,
                        target_kamar: "ALL",
                      })
                    }
                    required
                  >
                    {gedungList.map((g) => (
                      <option
                        key={g.id_gedung ?? g.id}
                        value={String(g.id_gedung ?? g.id)}
                      >
                        {g.kode_gedung} (
                        {g.kategori_gedung === "P" ? "Putri" : "Putra"})
                      </option>
                    ))}
                  </select>
                  {occupiedRoomsCountInAddGedung > 0 && (
                    <div className="text-warning-emphasis mt-1">
                      Catatan: Gedung ini memiliki{" "}
                      <strong>{occupiedRoomsCountInAddGedung} kamar terisi</strong>
                      .
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Target Kamar</label>
                  <select
                    className="form-select fas-input"
                    value={addForm.target_kamar}
                    onChange={(e) =>
                      setAddForm({ ...addForm, target_kamar: e.target.value })
                    }
                  >
                    <option value="ALL">
                      Semua Kamar di Gedung ({roomsForAddGedung.length} kamar)
                    </option>
                    {roomsForAddGedung.map((k) => (
                      <option
                        key={k.id_kamar ?? k.id}
                        value={String(k.id_kamar ?? k.id)}
                      >
                        Kamar {k.no_kamar} ({k.status_kamar})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Nama Fasilitas</label>
                  <input
                    type="text"
                    className="form-control fas-input"
                    placeholder="Contoh: AC, Dipan, Cermin"
                    value={addForm.nama_fasilitas}
                    onChange={(e) =>
                      setAddForm({ ...addForm, nama_fasilitas: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Status Kondisi</label>
                  <select
                    className="form-select fas-input"
                    value={addForm.status_kondisi}
                    onChange={(e) =>
                      setAddForm({ ...addForm, status_kondisi: e.target.value })
                    }
                  >
                    <option value="BAIK">BAIK</option>
                    <option value="PERLU DIPERBAIKI">PERLU DIPERBAIKI</option>
                    <option value="PERLU DIGANTI">PERLU DIGANTI</option>
                  </select>
                </div>

                <div className="fas-modal-foot mx-n4 mb-n4 mt-4">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3 fw-semibold"
                    disabled={submitting}
                    onClick={() => setIsAddOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn fas-btn-detail px-4"
                    disabled={submitting}
                  >
                    {submitting ? "Menyimpan..." : "Simpan Fasilitas"}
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

export default Fasilitas;