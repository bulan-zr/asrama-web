import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./Gedung.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";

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
  const [page, setPage] = useState(1);

  // Modal Buat Gedung & Generate (juga bisa edit gedung milik sendiri)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGedung, setEditingGedung] = useState(null);
  const [formData, setFormData] = useState({
    kode_gedung: "",
    kategori_gedung: "L",
    jumlah_kamar: 20,
    tarif_kamar: 750000,
    alamat: "",
    fasilitas_text: "Kasur, Lemari, Meja Belajar",
  });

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
      const [resGed, resKmr] = await Promise.all([
        fetch(GEDUNG_API, { headers }),
        fetch(KAMAR_API, { headers }).catch(() => null),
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

  // Hanya gedung yang dipegang admin ini
  const myGedungList = gedungList.filter(
    (g) => String(g.id_admin) === myAdminId
  );

  const totalPages = Math.max(1, Math.ceil(myGedungList.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visibleGedung = myGedungList.slice(startIdx, startIdx + PAGE_SIZE);

  const openCreateModal = () => {
    setEditingGedung(null);
    setFormData({
      kode_gedung: "",
      kategori_gedung: "L",
      jumlah_kamar: 20,
      tarif_kamar: 750000,
      alamat: "",
      fasilitas_text: "Kasur, Lemari, Meja Belajar",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (gdg) => {
    setEditingGedung(gdg);
    setFormData({
      kode_gedung: gdg.kode_gedung || "",
      kategori_gedung: gdg.kategori_gedung || "L",
      jumlah_kamar: gdg.jumlah_kamar ?? gdg.kapasitas_kamar ?? 20,
      tarif_kamar: gdg.tarif_kamar ?? gdg.harga_bulanan ?? 750000,
      alamat: gdg.alamat || "",
      fasilitas_text: "",
    });
    setIsModalOpen(true);
  };

  // Generate kamar otomatis jika kamar di gedung tersebut belum ada
  const generateKamarDanFasilitasIfNeeded = async (
    idGedung,
    kodeGedung,
    jumlahKamar,
    fasilitasText
  ) => {
    const numKamar = Math.max(0, Number(jumlahKamar) || 0);
    if (!idGedung || numKamar === 0) return;

    const existingRooms = kamarList.filter(
      (k) => String(k.id_gedung) === String(idGedung)
    );
    if (existingRooms.length > 0) return;

    const fasilitasArr = String(fasilitasText || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    for (let i = 1; i <= numKamar; i += 1) {
      const noKamar = `${kodeGedung || "GD"}-${String(i).padStart(2, "0")}`;
      const resK = await fetch(KAMAR_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          id_gedung: Number(idGedung),
          no_kamar: noKamar,
          kapasitas: 1,
          status_kamar: "KOSONG",
        }),
      });

      if (resK.ok && fasilitasArr.length > 0) {
        const dK = await resK.json().catch(() => ({}));
        const newKamarId =
          dK.id_kamar ?? dK.data?.id_kamar ?? dK.insertId ?? null;

        if (newKamarId) {
          for (const namaFas of fasilitasArr) {
            await fetch(FASILITAS_API, {
              method: "POST",
              headers: authHeaders,
              body: JSON.stringify({
                id_kamar: Number(newKamarId),
                id_gedung: Number(idGedung),
                nama_fasilitas: namaFas,
                kondisi: "BAIK",
              }),
            }).catch(() => {});
          }
        }
      }
    }
  };

  const handleSubmitGedung = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlertMsg(null);

    const payload = {
      kode_gedung: formData.kode_gedung.trim(),
      kategori_gedung: formData.kategori_gedung,
      jumlah_kamar: Number(formData.jumlah_kamar) || 0,
      tarif_kamar: Number(formData.tarif_kamar) || 0,
      alamat: formData.alamat.trim(),
      ...(myAdminId ? { id_admin: Number(myAdminId) } : {}),
    };

    try {
      if (editingGedung) {
        const idG = editingGedung.id_gedung ?? editingGedung.id;
        const res = await fetch(`${GEDUNG_API}/${idG}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            ...editingGedung,
            ...payload,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || data.error || "Gagal memperbarui gedung");
        }
        setAlertMsg({
          type: "success",
          text: `Gedung ${payload.kode_gedung} berhasil diperbarui.`,
        });
      } else {
        const res = await fetch(GEDUNG_API, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || data.error || "Gagal membuat gedung");
        }

        const createdId =
          data.id_gedung ?? data.data?.id_gedung ?? data.insertId ?? null;

        if (createdId) {
          await generateKamarDanFasilitasIfNeeded(
            createdId,
            payload.kode_gedung,
            payload.jumlah_kamar,
            formData.fasilitas_text
          );
        }

        setAlertMsg({
          type: "success",
          text: `Gedung ${payload.kode_gedung} berhasil dibuat & di-generate.`,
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

  return (
    <motion.div
      className="gdg-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Utama */}
      <div className="gdg-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              GEDUNG SAYA • {currentUser?.nama || "ADMIN"}
            </span>
            <h3 className="fw-bold mb-1">Kelola Gedung</h3>
            <p className="gdg-hero-sub small mb-0">
              Menampilkan gedung yang Anda pegang beserta pembuatan gedung dan
              generate kamar/fasilitas.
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

      {/* Daftar Gedung Milik Admin Ini (Maks. 5 per halaman + Tombol Geser Kiri/Kanan) */}
      <div className="gdg-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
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

        {loading ? (
          <div className="text-muted small py-3">Memuat data gedung...</div>
        ) : visibleGedung.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Belum ada gedung yang ditugaskan ke akun Anda. Klik{" "}
            <strong>+ Buat Gedung &amp; Generate</strong> untuk membuat gedung
            baru.
          </div>
        ) : (
          <>
            <div className="d-flex flex-column gap-3">
              {visibleGedung.map((gdg, idx) => {
                const idG = gdg.id_gedung ?? gdg.id ?? idx;
                const jmlKamar = gdg.jumlah_kamar ?? gdg.kapasitas_kamar ?? 0;
                const tarif = Number(
                  gdg.tarif_kamar ?? gdg.harga_bulanan ?? 0
                );
                const kategoriLabel =
                  gdg.kategori_gedung === "P" ? "Putri (P)" : "Putra (L)";

                return (
                  <div key={idG} className="gdg-item-card small">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                      <div>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span className="fw-bold text-dark fs-6">
                            Gedung {gdg.kode_gedung}
                          </span>
                          <span className="badge bg-primary-subtle text-primary rounded-pill">
                            {kategoriLabel}
                          </span>
                        </div>

                        <div className="d-flex flex-wrap gap-2 mt-2">
                          <span className="gdg-pill">
                            Kamar: <strong>{jmlKamar}</strong>
                          </span>
                          <span className="gdg-pill">
                            Tarif:{" "}
                            <strong className="text-success">
                              Rp {tarif.toLocaleString("id-ID")}
                            </strong>
                          </span>
                          <span className="gdg-pill">
                            Lokasi: <strong>{gdg.alamat || "-"}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="d-flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary rounded-3"
                          onClick={() => openEditModal(gdg)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger rounded-3"
                          disabled={busyId === idG}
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
          </>
        )}
      </div>

      {/* Pop-up Modal Buat Gedung & Generate */}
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
                    <h6 className="fw-bold text-dark mb-0">
                      {editingGedung
                        ? `Edit Gedung ${editingGedung.kode_gedung}`
                        : "Buat Gedung & Generate"}
                    </h6>
                    <div className="text-muted small">
                      {editingGedung
                        ? "Perbarui informasi gedung yang Anda pegang"
                        : "Buat gedung baru serta otomatis generate kamar & fasilitas"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close"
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
                    <label className="gdg-label">Kategori</label>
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
                      <option value="L">Putra (L)</option>
                      <option value="P">Putri (P)</option>
                    </select>
                  </div>

                  <div className="col-sm-6">
                    <label className="gdg-label">Jumlah / Maksimal Kamar</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control gdg-input"
                      value={formData.jumlah_kamar}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          jumlah_kamar: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="gdg-label">Tarif / Harga (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control gdg-input"
                      value={formData.tarif_kamar}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tarif_kamar: e.target.value,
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
                    className="btn btn-primary fw-semibold rounded-3 px-4"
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