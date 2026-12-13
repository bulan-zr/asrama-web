import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";

function Fasilitas() {
  const token = localStorage.getItem("token");

  const [gedungList, setGedungList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [fasilitasList, setFasilitasList] = useState([]);

  const [filterGedungId, setFilterGedungId] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  // State pop-up tambah / edit fasilitas
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedGedungForm, setSelectedGedungForm] = useState("");
  const [targetKamarId, setTargetKamarId] = useState("ALL");
  const [namaFasilitas, setNamaFasilitas] = useState("");
  const [statusKondisi, setStatusKondisi] = useState("BAIK");

  // State pop-up rincian jumlah per gedung untuk fasilitas terpilih
  const [detailFasilitasNama, setDetailFasilitasNama] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [resG, resK, resF] = await Promise.all([
        fetch(GEDUNG_API, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(KAMAR_API, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(FASILITAS_API, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const dataG = await resG.json();
      const dataK = await resK.json();
      const dataF = await resF.json();

      const listG = dataG.data || [];
      const listK = dataK.data || [];
      const listF = dataF.data || [];

      setGedungList(listG);
      setKamarList(listK);
      setFasilitasList(listF);

      if (listG.length > 0 && !selectedGedungForm) {
        setSelectedGedungForm(String(listG[0].id_gedung));
      }
    } catch (err) {
      setAlertMsg({ type: "danger", text: "Gagal memuat data fasilitas" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const kamarMap = {};
  kamarList.forEach((k) => {
    kamarMap[k.id_kamar] = k;
  });

  const gedungMap = {};
  gedungList.forEach((g) => {
    gedungMap[g.id_gedung] = g;
  });

  const enrichedFasilitas = fasilitasList.map((f) => {
    const kamar = kamarMap[f.id_kamar] || {};
    const gedung = gedungMap[kamar.id_gedung] || {};
    return {
      ...f,
      id_gedung: kamar.id_gedung || null,
      no_kamar: kamar.no_kamar || `Kamar #${f.id_kamar}`,
      kode_gedung: gedung.kode_gedung || "Tanpa Gedung",
    };
  });

  // Hitung total keseluruhan per nama fasilitas + rincian per gedung
  const ringkasanPerFasilitas = (() => {
    const map = {};
    enrichedFasilitas.forEach((item) => {
      const nama = String(item.nama_fasilitas || "").trim();
      if (!nama) return;

      if (!map[nama]) {
        map[nama] = {
          nama,
          total: 0,
          byGedung: {},
        };
      }

      map[nama].total += 1;
      const kodeG = item.kode_gedung || "Tanpa Gedung";
      map[nama].byGedung[kodeG] = (map[nama].byGedung[kodeG] || 0) + 1;
    });

    return Object.values(map);
  })();

  // Jika ada filter gedung aktif, tampilkan total sesuai gedung itu (atau tetap tunjukkan jumlahnya)
  const fasilitasTersediaList = ringkasanPerFasilitas
    .map((entry) => {
      if (filterGedungId === "ALL") {
        return {
          ...entry,
          tampilJumlah: entry.total,
        };
      }
      const gedungObj = gedungMap[filterGedungId];
      const kodeFilter = gedungObj?.kode_gedung;
      const jumlahDiGedung = kodeFilter ? entry.byGedung[kodeFilter] || 0 : 0;
      return {
        ...entry,
        tampilJumlah: jumlahDiGedung,
      };
    })
    .filter((entry) =>
      filterGedungId === "ALL" ? true : entry.tampilJumlah > 0
    );

  // Hanya yang perlu perbaikan atau ganti
  const perluPerbaikanAtauGanti = enrichedFasilitas.filter((i) => {
    const cocokGedung =
      filterGedungId === "ALL" ||
      String(i.id_gedung) === String(filterGedungId);
    const k = String(i.status_kondisi || "").toUpperCase();
    return cocokGedung && k !== "BAIK";
  });

  const kamarDiGedungForm = kamarList.filter(
    (k) => String(k.id_gedung) === String(selectedGedungForm)
  );

  const openTambahModal = () => {
    setEditingItem(null);
    const defaultGedung =
      filterGedungId !== "ALL"
        ? String(filterGedungId)
        : gedungList[0]?.id_gedung
        ? String(gedungList[0].id_gedung)
        : "";
    setSelectedGedungForm(defaultGedung);
    setTargetKamarId("ALL");
    setNamaFasilitas("");
    setStatusKondisi("BAIK");
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    if (item.id_gedung) {
      setSelectedGedungForm(String(item.id_gedung));
    }
    setTargetKamarId(String(item.id_kamar));
    setNamaFasilitas(item.nama_fasilitas || "");
    setStatusKondisi(item.status_kondisi || "BAIK");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    setAlertMsg(null);

    if (!namaFasilitas.trim()) {
      setAlertMsg({ type: "danger", text: "Nama fasilitas wajib diisi" });
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        const res = await fetch(`${FASILITAS_API}/${editingItem.id_fasilitas}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            nama_fasilitas: namaFasilitas.trim(),
            status_kondisi: statusKondisi,
            id_kamar:
              targetKamarId !== "ALL"
                ? Number(targetKamarId)
                : editingItem.id_kamar,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Gagal memperbarui fasilitas");
        }
        setAlertMsg({ type: "success", text: "Fasilitas berhasil diperbarui" });
      } else {
        const targets =
          targetKamarId === "ALL"
            ? kamarDiGedungForm
            : kamarDiGedungForm.filter(
                (k) => String(k.id_kamar) === String(targetKamarId)
              );

        if (targets.length === 0) {
          throw new Error("Tidak ada kamar pada gedung yang dipilih");
        }

        await Promise.all(
          targets.map((km) =>
            fetch(FASILITAS_API, {
              method: "POST",
              headers: authHeaders,
              body: JSON.stringify({
                nama_fasilitas: namaFasilitas.trim(),
                status_kondisi: statusKondisi,
                id_kamar: km.id_kamar,
              }),
            })
          )
        );

        setAlertMsg({
          type: "success",
          text: `Fasilitas "${namaFasilitas.trim()}" ditambahkan`,
        });
      }

      closeModal();
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menyimpan",
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedDetailFasilitas = ringkasanPerFasilitas.find(
    (f) => f.nama === detailFasilitasNama
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header + Filter Gedung di Samping + Tombol Pop-Up Tambah */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Fasilitas</h3>
          <p className="text-muted small mb-0">
            Fasilitas yang tersedia beserta jumlahnya dan daftar yang perlu
            perbaikan atau ganti.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <select
            className="form-select"
            style={{ width: "auto", minWidth: "180px" }}
            value={filterGedungId}
            onChange={(e) => setFilterGedungId(e.target.value)}
          >
            <option value="ALL">Semua Gedung</option>
            {gedungList.map((g) => (
              <option key={g.id_gedung} value={g.id_gedung}>
                Gedung {g.kode_gedung}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-primary"
            onClick={openTambahModal}
          >
            + Tambah Fasilitas
          </button>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} py-2 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {loading ? (
        <div className="text-muted small">Memuat data fasilitas...</div>
      ) : (
        <div className="row g-4">
          {/* Fasilitas yang Tersedia + Total di Samping + Tombol Detail */}
          <div className="col-lg-5">
            <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
              <h6 className="fw-bold mb-3">Fasilitas yang Tersedia</h6>

              {fasilitasTersediaList.length === 0 ? (
                <div className="text-muted small">
                  Belum ada fasilitas tercatat.
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {fasilitasTersediaList.map((item) => (
                    <div
                      key={item.nama}
                      className="d-flex justify-content-between align-items-center border rounded-3 px-3 py-2"
                    >
                      <div className="d-flex align-items-center gap-2">
                        <span className="fw-semibold">{item.nama}</span>
                        <span className="badge bg-primary-subtle text-primary">
                          {item.tampilJumlah}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => setDetailFasilitasNama(item.nama)}
                      >
                        Detail
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Fasilitas Perlu Perbaikan / Ganti (Aksi hanya Edit) */}
          <div className="col-lg-7">
            <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
              <h6 className="fw-bold mb-3">Perlu Perbaikan / Ganti</h6>

              {perluPerbaikanAtauGanti.length === 0 ? (
                <div className="text-muted small">
                  Tidak ada fasilitas yang perlu perbaikan atau diganti.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Gedung</th>
                        <th>Kamar</th>
                        <th>Fasilitas</th>
                        <th>Status</th>
                        <th className="text-end">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perluPerbaikanAtauGanti.map((item) => (
                        <tr key={item.id_fasilitas}>
                          <td className="fw-semibold">{item.kode_gedung}</td>
                          <td>{item.no_kamar}</td>
                          <td>{item.nama_fasilitas}</td>
                          <td>
                            <span className="badge bg-danger-subtle text-danger">
                              {item.status_kondisi}
                            </span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => openEditModal(item)}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* POP-UP RINCIAN JUMLAH FASILITAS PER GEDUNG */}
      <AnimatePresence>
        {selectedDetailFasilitas && (
          <motion.div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "rgba(7, 25, 55, 0.55)", zIndex: 1050 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDetailFasilitasNama(null)}
          >
            <motion.div
              className="bg-white rounded-4 shadow-lg p-4 w-100"
              style={{ maxWidth: "420px" }}
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">
                  Detail {selectedDetailFasilitas.nama}
                </h5>
                <span className="badge bg-primary">
                  Total: {selectedDetailFasilitas.total}
                </span>
              </div>

              <div className="list-group mb-4">
                {Object.entries(selectedDetailFasilitas.byGedung).map(
                  ([kodeGedung, jumlah]) => (
                    <div
                      key={kodeGedung}
                      className="list-group-item d-flex justify-content-between align-items-center"
                    >
                      <span className="fw-semibold">Gedung {kodeGedung}</span>
                      <span className="badge bg-primary-subtle text-primary fs-6">
                        {jumlah}
                      </span>
                    </div>
                  )
                )}
              </div>

              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={() => setDetailFasilitasNama(null)}
              >
                Tutup
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* POP-UP TAMBAH / EDIT FASILITAS */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "rgba(7, 25, 55, 0.55)", zIndex: 1050 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeModal}
          >
            <motion.div
              className="bg-white rounded-4 shadow-lg p-4 w-100"
              style={{ maxWidth: "460px" }}
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h5 className="fw-bold mb-3">
                {editingItem ? "Edit Fasilitas" : "Tambah Fasilitas"}
              </h5>

              <form onSubmit={handleSaveModal}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Gedung</label>
                  <select
                    className="form-select"
                    value={selectedGedungForm}
                    onChange={(e) => {
                      setSelectedGedungForm(e.target.value);
                      setTargetKamarId("ALL");
                    }}
                    disabled={Boolean(editingItem)}
                  >
                    {gedungList.map((g) => (
                      <option key={g.id_gedung} value={g.id_gedung}>
                        Gedung {g.kode_gedung}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Kamar</label>
                  <select
                    className="form-select"
                    value={targetKamarId}
                    onChange={(e) => setTargetKamarId(e.target.value)}
                  >
                    {!editingItem && (
                      <option value="ALL">
                        Semua Kamar di Gedung ({kamarDiGedungForm.length})
                      </option>
                    )}
                    {kamarDiGedungForm.map((km) => (
                      <option key={km.id_kamar} value={km.id_kamar}>
                        Kamar {km.no_kamar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Nama Fasilitas
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Contoh: Kasur, Lemari, Meja"
                    value={namaFasilitas}
                    onChange={(e) => setNamaFasilitas(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">Kondisi</label>
                  <select
                    className="form-select"
                    value={statusKondisi}
                    onChange={(e) => setStatusKondisi(e.target.value)}
                  >
                    <option value="BAIK">BAIK</option>
                    <option value="PERLU DIPERBAIKI">PERLU DIPERBAIKI</option>
                    <option value="PERLU DIGANTI">PERLU DIGANTI</option>
                  </select>
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={closeModal}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                  >
                    {saving ? "Menyimpan..." : "Simpan"}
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