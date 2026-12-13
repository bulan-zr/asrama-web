import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const PETUGAS_API = "http://localhost:3000/api/petugas";

function PengaduanAdmin() {
  const token = localStorage.getItem("token");
  const sessionUser = JSON.parse(localStorage.getItem("user") || "{}");

  const [pengaduanList, setPengaduanList] = useState([]);
  const [petugasList, setPetugasList] = useState([]);
  const [draftAssignments, setDraftAssignments] = useState({}); // { [id_pengaduan]: { id_petugas, status_pengaduan } }

  const [filterTipe, setFilterTipe] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    try {
      const [resPg, resPt] = await Promise.all([
        fetch(PENGADUAN_API, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(PETUGAS_API, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const dataPg = await resPg.json();
      const dataPt = await resPt.json();

      const listPg = Array.isArray(dataPg) ? dataPg : dataPg.data || [];
      const listPt = Array.isArray(dataPt) ? dataPt : dataPt.data || [];

      setPengaduanList(listPg);
      setPetugasList(listPt);

      const initialDrafts = {};
      listPg.forEach((pg) => {
        const id = pg.id_pengaduan ?? pg.id;
        initialDrafts[String(id)] = {
          id_petugas: pg.id_petugas ? String(pg.id_petugas) : "",
          status_pengaduan: pg.status_pengaduan || "MENUNGGU",
        };
      });
      setDraftAssignments(initialDrafts);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pengaduan",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Cocokkan tipe_kerusakan ENUM ('TEKNIS' / 'NON_TEKNIS') dengan tipe_petugas ('TEKNISI' / 'NON-TEKNISI')
  const getPetugasCocokEnum = (tipeKerusakan, currentAssignedId) => {
    const tipePg = String(tipeKerusakan || "TEKNIS").toUpperCase();
    const targetTipePetugas =
      tipePg === "NON_TEKNIS" ? "NON-TEKNISI" : "TEKNISI";

    return petugasList.filter((pt) => {
      const ptId = String(pt.id_petugas ?? pt.id);
      const ptTipe = String(pt.tipe_petugas || "")
        .toUpperCase()
        .replace("_", "-");
      const ptStatus = String(pt.status_petugas || "TERSEDIA").toUpperCase();

      const cocokTipe = ptTipe === targetTipePetugas;
      const tersediaAtauSedangDitugaskan =
        ptStatus === "TERSEDIA" ||
        (currentAssignedId && ptId === String(currentAssignedId));

      return cocokTipe && tersediaAtauSedangDitugaskan;
    });
  };

  const handleDraftChange = (idPengaduan, field, value) => {
    setDraftAssignments((prev) => ({
      ...prev,
      [String(idPengaduan)]: {
        ...(prev[String(idPengaduan)] || {
          id_petugas: "",
          status_pengaduan: "MENUNGGU",
        }),
        [field]: value,
      },
    }));
  };

  const handleSimpanPenugasan = async (pg) => {
    const id = pg.id_pengaduan ?? pg.id;
    const draft = draftAssignments[String(id)] || {};
    const nextStatus =
      draft.status_pengaduan || (draft.id_petugas ? "DIPROSES" : "MENUNGGU");

    setSavingId(id);
    setAlertMsg(null);

    try {
      const res = await fetch(`${PENGADUAN_API}/${id}/tugaskan`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          id_petugas: draft.id_petugas ? Number(draft.id_petugas) : null,
          id_admin: sessionUser?.id_admin ?? sessionUser?.id ?? null,
          status_pengaduan: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal menyimpan penugasan petugas"
        );
      }

      setAlertMsg({
        type: "success",
        text: `Pengaduan #${id} berhasil diperbarui.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menyimpan penugasan",
      });
    } finally {
      setSavingId(null);
    }
  };

  const filteredList = pengaduanList.filter((pg) => {
    const tipe = String(pg.tipe_kerusakan || "TEKNIS").toUpperCase();
    const st = String(pg.status_pengaduan || "MENUNGGU").toUpperCase();
    const cocokTipe = filterTipe === "ALL" || tipe === filterTipe;
    const cocokStatus = filterStatus === "ALL" || st === filterStatus;
    return cocokTipe && cocokStatus;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Pengaduan & Tugas Petugas</h3>
        <p className="text-muted small mb-0">
          Daftar petugas yang muncul otomatis menyesuaikan tipe kerusakan
          (TEKNIS / NON_TEKNIS) dan status tersedia.
        </p>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} py-2 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Filter */}
      <div className="card border-0 shadow-sm rounded-4 p-3 mb-4">
        <div className="row g-2">
          <div className="col-md-6">
            <select
              className="form-select"
              value={filterTipe}
              onChange={(e) => setFilterTipe(e.target.value)}
            >
              <option value="ALL">Semua Tipe Kerusakan (ENUM)</option>
              <option value="TEKNIS">TEKNIS</option>
              <option value="NON_TEKNIS">NON_TEKNIS</option>
            </select>
          </div>
          <div className="col-md-6">
            <select
              className="form-select"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="ALL">Semua Status Pengaduan</option>
              <option value="MENUNGGU">MENUNGGU</option>
              <option value="DIPROSES">DIPROSES</option>
              <option value="SELESAI">SELESAI</option>
              <option value="DITOLAK">DITOLAK</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabel Pengaduan & Penugasan Petugas Sesuai ENUM */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        {loading ? (
          <div className="text-muted small">Memuat data pengaduan...</div>
        ) : filteredList.length === 0 ? (
          <div className="text-muted small">
            Belum ada data pengaduan yang sesuai filter.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Pelapor & Kamar</th>
                  <th>Fasilitas & ENUM</th>
                  <th>Deskripsi</th>
                  <th>Petugas Cocok (ENUM)</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map((pg) => {
                  const id = pg.id_pengaduan ?? pg.id;
                  const tipeEnum = String(
                    pg.tipe_kerusakan || "TEKNIS"
                  ).toUpperCase();
                  const draft = draftAssignments[String(id)] || {
                    id_petugas: pg.id_petugas ? String(pg.id_petugas) : "",
                    status_pengaduan: pg.status_pengaduan || "MENUNGGU",
                  };

                  const kandidatPetugas = getPetugasCocokEnum(
                    tipeEnum,
                    draft.id_petugas
                  );

                  return (
                    <tr key={id}>
                      <td>
                        <div className="fw-semibold">
                          {pg.nama_mahasiswa || pg.nim}
                        </div>
                        <div className="text-muted">
                          Gedung {pg.kode_gedung || "-"} • Kamar{" "}
                          {pg.no_kamar || `#${pg.id_kamar}`}
                        </div>
                      </td>

                      <td>
                        <div className="fw-semibold">
                          {pg.nama_fasilitas || "-"}
                        </div>
                        <span className="badge bg-primary-subtle text-primary">
                          {tipeEnum}
                        </span>
                      </td>

                      <td style={{ maxWidth: "240px" }}>{pg.deskripsi}</td>

                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={draft.id_petugas}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleDraftChange(id, "id_petugas", val);
                            if (val && draft.status_pengaduan === "MENUNGGU") {
                              handleDraftChange(id, "status_pengaduan", "DIPROSES");
                            }
                          }}
                        >
                          <option value="">
                            -- Pilih Petugas{" "}
                            {tipeEnum === "NON_TEKNIS"
                              ? "NON-TEKNISI"
                              : "TEKNISI"}{" "}
                            --
                          </option>
                          {kandidatPetugas.map((pt) => {
                            const ptId = pt.id_petugas ?? pt.id;
                            return (
                              <option key={ptId} value={ptId}>
                                {pt.nama} ({pt.status_petugas || "TERSEDIA"})
                              </option>
                            );
                          })}
                        </select>
                        {kandidatPetugas.length === 0 && (
                          <div className="text-danger mt-1">
                            Tidak ada petugas{" "}
                            {tipeEnum === "NON_TEKNIS"
                              ? "NON-TEKNISI"
                              : "TEKNISI"}{" "}
                            yang tersedia
                          </div>
                        )}
                      </td>

                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={draft.status_pengaduan}
                          onChange={(e) =>
                            handleDraftChange(
                              id,
                              "status_pengaduan",
                              e.target.value
                            )
                          }
                        >
                          <option value="MENUNGGU">MENUNGGU</option>
                          <option value="DIPROSES">DIPROSES</option>
                          <option value="SELESAI">SELESAI</option>
                          <option value="DITOLAK">DITOLAK</option>
                        </select>
                      </td>

                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={savingId === id}
                          onClick={() => handleSimpanPenugasan(pg)}
                        >
                          {savingId === id ? "..." : "Simpan"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default PengaduanAdmin;