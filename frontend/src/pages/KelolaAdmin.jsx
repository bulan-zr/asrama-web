import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./KelolaAdmin.css";

const ADMIN_API = "http://localhost:3000/api/admin";
const GEDUNG_API = "http://localhost:3000/api/gedung";
const PETUGAS_API = "http://localhost:3000/api/petugas";
const PENGADUAN_API = "http://localhost:3000/api/pengaduan";

const PAGE_SIZE = 5;

function KelolaAdmin() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token");

  const getCurrentUser = () => {
    try {
      const s = sessionStorage.getItem("user");
      if (s) return JSON.parse(s);
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  };

  const currentUser = getCurrentUser();

  const [activeTab, setActiveTab] = useState("ADMIN");
  const [adminList, setAdminList] = useState([]);
  const [gedungList, setGedungList] = useState([]);
  const [petugasList, setPetugasList] = useState([]);
  const [pengaduanList, setPengaduanList] = useState([]);

  // Filter & Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [tanggalFilter, setTanggalFilter] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [filterTipePetugas, setFilterTipePetugas] = useState("ALL");
  const [expandedAdminId, setExpandedAdminId] = useState(null);
  const [expandedPetugasId, setExpandedPetugasId] = useState(null);
  const [page, setPage] = useState(1);

  // Modal Tambah Akun (ADMIN atau PETUGAS)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formAkun, setFormAkun] = useState({
    nama: "",
    email: "",
    password: "",
    jenis_kelamin: "L",
    no_hp: "",
    alamat: "",
    peran_akun: "ADMIN",
    tipe_petugas: "TEKNISI",
    id_gedung: "",
  });

  // Modal Atur / Pindah Gedung untuk Admin
  const [assignAdminTarget, setAssignAdminTarget] = useState(null);
  const [selectedGedungId, setSelectedGedungId] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyKey, setBusyKey] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resAdm, resGed, resPtg, resPgd] = await Promise.all([
        fetch(ADMIN_API, { headers }),
        fetch(GEDUNG_API, { headers }),
        fetch(PETUGAS_API, { headers }),
        fetch(PENGADUAN_API, { headers }),
      ]);

      const dAdm = resAdm.ok ? await resAdm.json() : [];
      const dGed = resGed.ok ? await resGed.json() : [];
      const dPtg = resPtg.ok ? await resPtg.json() : [];
      const dPgd = resPgd.ok ? await resPgd.json() : [];

      setAdminList(Array.isArray(dAdm) ? dAdm : dAdm.data || []);
      setGedungList(Array.isArray(dGed) ? dGed : dGed.data || []);
      setPetugasList(Array.isArray(dPtg) ? dPtg : dPtg.data || []);
      setPengaduanList(Array.isArray(dPgd) ? dPgd : dPgd.data || []);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const gedungKosongAdmin = gedungList.filter(
    (g) => g.id_admin === null || g.id_admin === undefined || g.id_admin === ""
  );

  const handleCreateAkun = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlertMsg(null);

    const isPetugas = formAkun.peran_akun === "PETUGAS";

    try {
      if (isPetugas) {
        const res = await fetch(PETUGAS_API, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            nama: formAkun.nama.trim(),
            email: formAkun.email.trim(),
            password: formAkun.password,
            jenis_kelamin: formAkun.jenis_kelamin,
            no_hp: formAkun.no_hp.trim(),
            alamat: formAkun.alamat.trim(),
            tipe_petugas: formAkun.tipe_petugas,
            status_petugas: "TERSEDIA",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.message || data.error || "Gagal menambah akun petugas"
          );
        }

        setAlertMsg({
          type: "success",
          text: `Akun petugas "${formAkun.nama.trim()}" (${formAkun.tipe_petugas}) berhasil dibuat.`,
        });
        setActiveTab("PETUGAS");
      } else {
        const res = await fetch(ADMIN_API, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            nama: formAkun.nama.trim(),
            email: formAkun.email.trim(),
            password: formAkun.password,
            jenis_kelamin: formAkun.jenis_kelamin,
            no_hp: formAkun.no_hp.trim(),
            alamat: formAkun.alamat.trim(),
            jabatan_admin: "ADMIN",
            status_admin: "AKTIF",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.message || data.error || "Gagal menambah akun admin"
          );
        }

        const createdId =
          data.id_admin ?? data.data?.id_admin ?? data.insertId ?? null;

        if (formAkun.id_gedung && createdId) {
          const targetGedung = gedungList.find(
            (g) => String(g.id_gedung) === String(formAkun.id_gedung)
          );
          if (targetGedung) {
            await fetch(`${GEDUNG_API}/${targetGedung.id_gedung}`, {
              method: "PUT",
              headers: authHeaders,
              body: JSON.stringify({
                ...targetGedung,
                id_admin: Number(createdId),
              }),
            }).catch(() => {});
          }
        }

        setAlertMsg({
          type: "success",
          text: `Akun admin "${formAkun.nama.trim()}" berhasil dibuat.`,
        });
        setActiveTab("ADMIN");
      }

      setFormAkun({
        nama: "",
        email: "",
        password: "",
        jenis_kelamin: "L",
        no_hp: "",
        alamat: "",
        peran_akun: "ADMIN",
        tipe_petugas: "TEKNISI",
        id_gedung: "",
      });
      setPage(1);
      setIsAddModalOpen(false);
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menyimpan akun",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAdmin = async (adm) => {
    const id = adm.id_admin ?? adm.id;
    if (!id) return;

    const currentStatus = String(adm.status_admin || "AKTIF").toUpperCase();
    const nextStatus = currentStatus === "AKTIF" ? "NONAKTIF" : "AKTIF";

    setBusyKey(`adm-${id}`);
    setAlertMsg(null);
    try {
      const res = await fetch(`${ADMIN_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...adm,
          status_admin: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mengubah status admin"
        );
      }

      setAlertMsg({
        type: "success",
        text: `Admin "${adm.nama}" kini berstatus ${nextStatus}.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memperbarui status admin",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleAssignOrMoveGedung = async (e) => {
    e.preventDefault();
    if (!assignAdminTarget) return;

    const adminIdNum = Number(assignAdminTarget.id_admin ?? assignAdminTarget.id);
    setSubmitting(true);
    setAlertMsg(null);

    try {
      const previousGedungList = gedungList.filter(
        (g) =>
          String(g.id_admin) === String(adminIdNum) &&
          String(g.id_gedung) !== String(selectedGedungId)
      );

      for (const oldG of previousGedungList) {
        await fetch(`${GEDUNG_API}/${oldG.id_gedung}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            ...oldG,
            id_admin: null,
          }),
        }).catch(() => {});
      }

      if (selectedGedungId) {
        const targetGedung = gedungList.find(
          (g) => String(g.id_gedung) === String(selectedGedungId)
        );
        if (targetGedung) {
          const res = await fetch(`${GEDUNG_API}/${targetGedung.id_gedung}`, {
            method: "PUT",
            headers: authHeaders,
            body: JSON.stringify({
              ...targetGedung,
              id_admin: adminIdNum,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(
              data.message || data.error || "Gagal memindahkan admin ke gedung"
            );
          }
        }
      }

      const tujuanLabel = selectedGedungId
        ? `Gedung ${
            gedungList.find(
              (g) => String(g.id_gedung) === String(selectedGedungId)
            )?.kode_gedung || ""
          }`
        : "tanpa gedung (dilepas)";

      setAssignAdminTarget(null);
      setSelectedGedungId("");
      setAlertMsg({
        type: "success",
        text: `Penugasan "${assignAdminTarget.nama}" diperbarui ke ${tujuanLabel}.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal mengatur/memindahkan gedung",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePetugas = async (ptg) => {
    const id = ptg.id_petugas ?? ptg.id;
    if (!id) return;

    const currentStatus = String(
      ptg.status_petugas || "TERSEDIA"
    ).toUpperCase();
    const nextStatus = currentStatus === "NONAKTIF" ? "TERSEDIA" : "NONAKTIF";

    setBusyKey(`ptg-${id}`);
    setAlertMsg(null);
    try {
      const res = await fetch(`${PETUGAS_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...ptg,
          status_petugas: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mengubah status petugas"
        );
      }

      setAlertMsg({
        type: "success",
        text: `Petugas "${ptg.nama}" kini berstatus ${nextStatus}.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memperbarui status petugas",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const getPetugasStats = (ptg) => {
    const idPtg = String(ptg.id_petugas ?? ptg.id ?? "");
    const tugas = pengaduanList.filter(
      (pg) => String(pg.id_petugas) === idPtg
    );

    const tugasTanggal = tugas.filter((pg) => {
      const rawDate = pg.updated_at || pg.tanggal_selesai || pg.created_at;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      const tglStr = Number.isNaN(d.getTime())
        ? String(rawDate).slice(0, 10)
        : d.toISOString().slice(0, 10);
      return tglStr === tanggalFilter;
    });

    const selesaiTanggal = tugasTanggal.filter(
      (pg) => String(pg.status_pengaduan || "").toUpperCase() === "SELESAI"
    ).length;

    const diprosesTanggal = tugasTanggal.filter(
      (pg) => String(pg.status_pengaduan || "").toUpperCase() === "DIPROSES"
    ).length;

    const totalSelesai = tugas.filter(
      (pg) => String(pg.status_pengaduan || "").toUpperCase() === "SELESAI"
    ).length;

    return {
      selesaiTanggal,
      diprosesTanggal,
      totalSelesai,
    };
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredAdmins = adminList.filter((adm) => {
    if (!q) return true;
    return (
      String(adm.nama || "").toLowerCase().includes(q) ||
      String(adm.email || "").toLowerCase().includes(q) ||
      String(adm.jabatan_admin || "").toLowerCase().includes(q)
    );
  });

  const filteredPetugas = petugasList.filter((ptg) => {
    const tipe = String(ptg.tipe_petugas || "TEKNISI").toUpperCase();
    const cocokTipe =
      filterTipePetugas === "ALL" || tipe === filterTipePetugas;
    const cocokCari =
      !q ||
      String(ptg.nama || "").toLowerCase().includes(q) ||
      tipe.toLowerCase().includes(q);
    return cocokTipe && cocokCari;
  });

  const activeData = activeTab === "ADMIN" ? filteredAdmins : filteredPetugas;
  const totalPages = Math.max(1, Math.ceil(activeData.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visibleData = activeData.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <motion.div
      className="sa-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Utama */}
      <div className="sa-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              SUPER_ADMIN • KONTROL MASTER
            </span>
            <h3 className="fw-bold mb-1">Kelola Admin &amp; Petugas</h3>
            <p className="sa-hero-sub small mb-0">
              Tambah akun admin atau petugas, atur gedung admin, dan pantau
              status serta kinerja harian petugas.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-light fw-bold text-primary px-4 py-2 rounded-3"
            onClick={() => setIsAddModalOpen(true)}
          >
            + Tambah Akun Baru
          </button>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Info Gedung Baru yang Belum Punya Admin */}
      {activeTab === "ADMIN" && gedungKosongAdmin.length > 0 && (
        <div className="sa-unassigned-strip mb-4 small">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <div className="fw-bold text-dark">
                {gedungKosongAdmin.length} Gedung Belum Memiliki Admin
              </div>
              <div className="text-muted mt-1">
                {gedungKosongAdmin
                  .map(
                    (g) =>
                      `Gedung ${g.kode_gedung} (${
                        g.kategori_gedung === "P" ? "Putri" : "Putra"
                      })`
                  )
                  .join(", ")}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-warning fw-semibold rounded-3"
              onClick={() => {
                const firstAktifAdmin = adminList.find(
                  (a) =>
                    String(a.jabatan_admin || "ADMIN").toUpperCase() !==
                      "SUPER_ADMIN" &&
                    String(a.status_admin || "AKTIF").toUpperCase() === "AKTIF"
                );
                if (firstAktifAdmin) {
                  setAssignAdminTarget(firstAktifAdmin);
                  setSelectedGedungId(String(gedungKosongAdmin[0].id_gedung));
                }
              }}
            >
              Tugaskan Admin
            </button>
          </div>
        </div>
      )}

      {/* Tab & Filter Bar */}
      <div className="sa-surface p-3 p-md-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="sa-tabs">
            <button
              type="button"
              className={`sa-tab ${activeTab === "ADMIN" ? "is-active" : ""}`}
              onClick={() => {
                setActiveTab("ADMIN");
                setPage(1);
              }}
            >
              Kelola Admin &amp; Gedung
            </button>
            <button
              type="button"
              className={`sa-tab ${activeTab === "PETUGAS" ? "is-active" : ""}`}
              onClick={() => {
                setActiveTab("PETUGAS");
                setPage(1);
              }}
            >
              Kontrol &amp; Kinerja Petugas
            </button>
          </div>

          <div className="d-flex flex-wrap gap-2">
            {activeTab === "PETUGAS" && (
              <>
                <input
                  type="date"
                  className="form-control form-control-sm rounded-3"
                  value={tanggalFilter}
                  onChange={(e) => setTanggalFilter(e.target.value)}
                />
                <select
                  className="form-select form-select-sm rounded-3"
                  value={filterTipePetugas}
                  onChange={(e) => {
                    setFilterTipePetugas(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="ALL">Semua Tipe Petugas</option>
                  <option value="TEKNISI">TEKNISI</option>
                  <option value="NON_TEKNISI">NON_TEKNISI</option>
                </select>
              </>
            )}

            <input
              type="text"
              className="form-control form-control-sm rounded-3"
              style={{ minWidth: "220px" }}
              placeholder={
                activeTab === "ADMIN" ? "Cari admin..." : "Cari petugas..."
              }
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* Daftar Utama */}
      <div className="sa-surface p-4">
        {loading ? (
          <div className="text-muted small py-3">Memuat data...</div>
        ) : visibleData.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Tidak ada data yang ditampilkan.
          </div>
        ) : activeTab === "ADMIN" ? (
          <div className="d-flex flex-column gap-3">
            {visibleData.map((adm) => {
              const idAdm = adm.id_admin ?? adm.id;
              const jabatan = String(
                adm.jabatan_admin || "ADMIN"
              ).toUpperCase();
              const status = String(adm.status_admin || "AKTIF").toUpperCase();
              const isAktif = status === "AKTIF";
              const isSelf =
                String(currentUser?.id ?? currentUser?.id_admin) ===
                String(idAdm);

              const gedungMilikAdmin = gedungList.filter(
                (g) => String(g.id_admin) === String(idAdm)
              );
              const isOpen = expandedAdminId === idAdm;

              return (
                <div
                  key={idAdm}
                  className={`sa-row-card ${
                    !isAktif
                      ? "is-off"
                      : jabatan === "SUPER_ADMIN"
                      ? "is-master"
                      : ""
                  } small`}
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <span className="fw-bold text-dark fs-6">
                          {adm.nama}
                        </span>
                        <span
                          className={`badge rounded-pill ${
                            jabatan === "SUPER_ADMIN"
                              ? "bg-primary text-white"
                              : "bg-secondary-subtle text-dark"
                          }`}
                        >
                          {jabatan}
                        </span>
                        <span
                          className={`badge rounded-pill ${
                            isAktif
                              ? "bg-success-subtle text-success"
                              : "bg-danger-subtle text-danger"
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      <div className="d-flex flex-wrap gap-2 mt-2">
                        <span className="sa-mini-stat">
                          Gedung:{" "}
                          <strong className="text-primary">
                            {gedungMilikAdmin.length > 0
                              ? gedungMilikAdmin
                                  .map((g) => `Gedung ${g.kode_gedung}`)
                                  .join(", ")
                              : jabatan === "SUPER_ADMIN"
                              ? "Akses Master"
                              : "Belum ada"}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary rounded-3"
                        onClick={() =>
                          setExpandedAdminId(isOpen ? null : idAdm)
                        }
                      >
                        {isOpen ? "Tutup Detail" : "Detail"}
                      </button>

                      {jabatan !== "SUPER_ADMIN" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary rounded-3"
                          onClick={() => {
                            setAssignAdminTarget(adm);
                            setSelectedGedungId(
                              gedungMilikAdmin[0]?.id_gedung
                                ? String(gedungMilikAdmin[0].id_gedung)
                                : gedungKosongAdmin[0]?.id_gedung
                                ? String(gedungKosongAdmin[0].id_gedung)
                                : gedungList[0]?.id_gedung
                                ? String(gedungList[0].id_gedung)
                                : ""
                            );
                          }}
                        >
                          {gedungMilikAdmin.length > 0
                            ? "Pindah Gedung"
                            : "Atur Gedung"}
                        </button>
                      )}

                      {!isSelf && (
                        <button
                          type="button"
                          className={`btn btn-sm rounded-3 ${
                            isAktif
                              ? "btn-outline-danger"
                              : "btn-outline-success"
                          }`}
                          disabled={busyKey === `adm-${idAdm}`}
                          onClick={() => handleToggleAdmin(adm)}
                        >
                          {busyKey === `adm-${idAdm}`
                            ? "Proses..."
                            : isAktif
                            ? "Nonaktifkan"
                            : "Aktifkan"}
                        </button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="sa-detail-box">
                      <div className="row g-3">
                        <div className="col-sm-4">
                          <div className="text-muted">Email &amp; Kontak</div>
                          <div className="fw-semibold text-dark">
                            {adm.email || "-"}
                          </div>
                          <div className="text-muted">
                            HP: {adm.no_hp || "-"}
                          </div>
                        </div>
                        <div className="col-sm-4">
                          <div className="text-muted">
                            Jenis Kelamin &amp; Jabatan
                          </div>
                          <div className="fw-semibold text-dark">
                            {adm.jenis_kelamin === "P"
                              ? "Perempuan (P)"
                              : adm.jenis_kelamin === "L"
                              ? "Laki-laki (L)"
                              : "-"}{" "}
                            • {jabatan}
                          </div>
                          <div className="text-muted">Status: {status}</div>
                        </div>
                        <div className="col-sm-4">
                          <div className="text-muted">Alamat &amp; Gedung</div>
                          <div className="fw-semibold text-dark">
                            {adm.alamat || "-"}
                          </div>
                          <div className="text-primary fw-semibold mt-1">
                            {gedungMilikAdmin.length > 0
                              ? gedungMilikAdmin
                                  .map(
                                    (g) =>
                                      `Gedung ${g.kode_gedung} (${
                                        g.kategori_gedung === "P"
                                          ? "Putri"
                                          : "Putra"
                                      })`
                                  )
                                  .join(", ")
                              : "Belum ditugaskan ke gedung"}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {visibleData.map((ptg) => {
              const idPtg = ptg.id_petugas ?? ptg.id;
              const statusPtg = String(
                ptg.status_petugas || "TERSEDIA"
              ).toUpperCase();
              const isNonaktif = statusPtg === "NONAKTIF";
              const stats = getPetugasStats(ptg);
              const isOpen = expandedPetugasId === idPtg;

              return (
                <div
                  key={idPtg}
                  className={`sa-row-card ${isNonaktif ? "is-off" : ""} small`}
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <span className="fw-bold text-dark fs-6">
                          {ptg.nama}
                        </span>
                        <span className="badge bg-primary-subtle text-primary rounded-pill">
                          {ptg.tipe_petugas || "TEKNISI"}
                        </span>
                        <span
                          className={`badge rounded-pill ${
                            isNonaktif
                              ? "bg-danger-subtle text-danger"
                              : "bg-success-subtle text-success"
                          }`}
                        >
                          {statusPtg}
                        </span>
                      </div>

                      <div className="d-flex flex-wrap gap-2 mt-2">
                        <span className="sa-mini-stat">
                          Selesai ({tanggalFilter}):{" "}
                          <strong className="text-success">
                            {stats.selesaiTanggal}
                          </strong>
                        </span>
                        <span className="sa-mini-stat">
                          Diproses ({tanggalFilter}):{" "}
                          <strong className="text-primary">
                            {stats.diprosesTanggal}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary rounded-3"
                        onClick={() =>
                          setExpandedPetugasId(isOpen ? null : idPtg)
                        }
                      >
                        {isOpen ? "Tutup Detail" : "Detail"}
                      </button>

                      <button
                        type="button"
                        className={`btn btn-sm rounded-3 ${
                          isNonaktif
                            ? "btn-outline-success"
                            : "btn-outline-danger"
                        }`}
                        disabled={busyKey === `ptg-${idPtg}`}
                        onClick={() => handleTogglePetugas(ptg)}
                      >
                        {busyKey === `ptg-${idPtg}`
                          ? "Proses..."
                          : isNonaktif
                          ? "Aktifkan"
                          : "Nonaktifkan"}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="sa-detail-box">
                      <div className="row g-3">
                        <div className="col-sm-4">
                          <div className="text-muted">Email &amp; Kontak</div>
                          <div className="fw-semibold text-dark">
                            {ptg.email || "-"}
                          </div>
                          <div className="text-muted">
                            HP: {ptg.no_hp || "-"}
                          </div>
                        </div>
                        <div className="col-sm-4">
                          <div className="text-muted">
                            Total Perbaikan Selesai
                          </div>
                          <div className="fw-bold text-success fs-6">
                            {stats.totalSelesai} Kerusakan
                          </div>
                        </div>
                        <div className="col-sm-4">
                          <div className="text-muted">Status Akun</div>
                          <div className="fw-semibold text-dark">
                            {statusPtg}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeData.length > PAGE_SIZE && (
          <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm px-3"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Sebelumnya
            </button>

            <span className="small fw-semibold text-muted">
              Halaman {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              className="btn btn-outline-primary btn-sm px-3"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya →
            </button>
          </div>
        )}
      </div>

      {/* Modal 1: Tambah Akun Baru (Hanya ADMIN atau PETUGAS) */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div
            className="sa-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && setIsAddModalOpen(false)}
          >
            <motion.div
              className="sa-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sa-modal-head">
                <div className="d-flex align-items-center gap-3">
                  <div className="sa-modal-icon">+</div>
                  <div>
                    <h6 className="fw-bold text-dark mb-0">
                      Tambah Akun Baru
                    </h6>
                    <div className="text-muted small">
                      Buat akun {formAkun.peran_akun === "PETUGAS" ? "petugas" : "admin"} baru langsung ke sistem
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  disabled={submitting}
                  onClick={() => setIsAddModalOpen(false)}
                />
              </div>

              <form onSubmit={handleCreateAkun} className="p-4 small">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label className="sa-field-label">Jabatan / Peran</label>
                    <select
                      className="form-select sa-input"
                      value={formAkun.peran_akun}
                      onChange={(e) =>
                        setFormAkun({
                          ...formAkun,
                          peran_akun: e.target.value,
                          id_gedung:
                            e.target.value === "PETUGAS" ? "" : formAkun.id_gedung,
                        })
                      }
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="PETUGAS">PETUGAS</option>
                    </select>
                  </div>

                  {formAkun.peran_akun === "PETUGAS" ? (
                    <div className="col-sm-6">
                      <label className="sa-field-label">Tipe Petugas</label>
                      <select
                        className="form-select sa-input"
                        value={formAkun.tipe_petugas}
                        onChange={(e) =>
                          setFormAkun({
                            ...formAkun,
                            tipe_petugas: e.target.value,
                          })
                        }
                      >
                        <option value="TEKNISI">TEKNISI</option>
                        <option value="NON_TEKNISI">NON_TEKNISI</option>
                      </select>
                    </div>
                  ) : (
                    <div className="col-sm-6">
                      <label className="sa-field-label">
                        Tugaskan ke Gedung (Opsional)
                      </label>
                      <select
                        className="form-select sa-input"
                        value={formAkun.id_gedung}
                        onChange={(e) =>
                          setFormAkun({
                            ...formAkun,
                            id_gedung: e.target.value,
                          })
                        }
                      >
                        <option value="">-- Pilih gedung nanti --</option>
                        {gedungList.map((g) => (
                          <option key={g.id_gedung} value={g.id_gedung}>
                            Gedung {g.kode_gedung} (
                            {g.kategori_gedung === "P" ? "Putri" : "Putra"})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="col-sm-6">
                    <label className="sa-field-label">Nama Lengkap</label>
                    <input
                      type="text"
                      className="form-control sa-input"
                      placeholder="Nama lengkap"
                      value={formAkun.nama}
                      onChange={(e) =>
                        setFormAkun({ ...formAkun, nama: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="sa-field-label">Email</label>
                    <input
                      type="email"
                      className="form-control sa-input"
                      placeholder="nama@asrama.ac.id"
                      value={formAkun.email}
                      onChange={(e) =>
                        setFormAkun({ ...formAkun, email: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="sa-field-label">Password</label>
                    <input
                      type="password"
                      className="form-control sa-input"
                      placeholder="Minimal 6 karakter"
                      value={formAkun.password}
                      onChange={(e) =>
                        setFormAkun({ ...formAkun, password: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="sa-field-label">Jenis Kelamin</label>
                    <select
                      className="form-select sa-input"
                      value={formAkun.jenis_kelamin}
                      onChange={(e) =>
                        setFormAkun({
                          ...formAkun,
                          jenis_kelamin: e.target.value,
                        })
                      }
                    >
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                  </div>

                  <div className="col-sm-6">
                    <label className="sa-field-label">No. HP</label>
                    <input
                      type="text"
                      className="form-control sa-input"
                      placeholder="0812xxxxxxxx"
                      value={formAkun.no_hp}
                      onChange={(e) =>
                        setFormAkun({ ...formAkun, no_hp: e.target.value })
                      }
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="sa-field-label">Alamat</label>
                    <input
                      type="text"
                      className="form-control sa-input"
                      placeholder="Alamat domisili"
                      value={formAkun.alamat}
                      onChange={(e) =>
                        setFormAkun({ ...formAkun, alamat: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="sa-modal-foot mx-n4 mb-n4 mt-4">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3 fw-semibold"
                    disabled={submitting}
                    onClick={() => setIsAddModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary fw-semibold rounded-3 px-4"
                    disabled={submitting}
                  >
                    {submitting ? "Menyimpan..." : "Simpan Akun"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal 2: Atur / Pindah Gedung */}
      <AnimatePresence>
        {assignAdminTarget && (
          <motion.div
            className="sa-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && setAssignAdminTarget(null)}
          >
            <motion.div
              className="sa-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sa-modal-head">
                <div>
                  <h6 className="fw-bold text-dark mb-0">
                    Atur / Pindah Gedung Admin
                  </h6>
                  <div className="text-muted small">
                    {assignAdminTarget.nama}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  disabled={submitting}
                  onClick={() => setAssignAdminTarget(null)}
                />
              </div>

              <form onSubmit={handleAssignOrMoveGedung} className="p-4 small">
                <div className="mb-2">
                  <label className="sa-field-label">
                    Pilih Gedung Tujuan (Bisa Pindah dari Gedung A ke Gedung B)
                  </label>
                  <select
                    className="form-select sa-input"
                    value={selectedGedungId}
                    onChange={(e) => setSelectedGedungId(e.target.value)}
                  >
                    <option value="">-- Lepas Penugasan Gedung --</option>
                    {gedungList.map((g) => (
                      <option key={g.id_gedung} value={g.id_gedung}>
                        Gedung {g.kode_gedung} (
                        {g.kategori_gedung === "P" ? "Putri" : "Putra"})
                        {!g.id_admin ? " — Kosong" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sa-modal-foot mx-n4 mb-n4 mt-4">
                  <button
                    type="button"
                    className="btn btn-light border rounded-3 px-3 fw-semibold"
                    disabled={submitting}
                    onClick={() => setAssignAdminTarget(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary fw-semibold rounded-3 px-4"
                    disabled={submitting}
                  >
                    {submitting ? "Menyimpan..." : "Simpan Penugasan"}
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

export default KelolaAdmin;