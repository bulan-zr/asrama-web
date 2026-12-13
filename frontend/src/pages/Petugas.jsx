import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const PETUGAS_API = "http://localhost:3000/api/petugas";
const REASON_STORAGE_KEY = "asramaku_petugas_nonaktif_reason";

function Petugas() {
  const token = localStorage.getItem("token");

  const [petugasList, setPetugasList] = useState([]);
  const [reasonMap, setReasonMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(REASON_STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  });

  const [activeTab, setActiveTab] = useState("ALL"); // ALL | AKTIF | NONAKTIF
  const [filterTipe, setFilterTipe] = useState("ALL"); // ALL | TEKNISI | NON-TEKNISI
  const [searchQuery, setSearchQuery] = useState("");

  // Pop-up Tambah Petugas
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [noHp, setNoHp] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState("L");
  const [tipePetugas, setTipePetugas] = useState("TEKNISI");
  const [alamat, setAlamat] = useState("");
  const [savingAdd, setSavingAdd] = useState(false);

  // Pop-up Konfirmasi Nonaktifkan (misal sakit / izin)
  const [nonaktifTarget, setNonaktifTarget] = useState(null);
  const [alasanNonaktif, setAlasanNonaktif] = useState("Sakit / Izin");
  const [savingStatus, setSavingStatus] = useState(false);

  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const getPetugasId = (p) => p.id_petugas ?? p.id;

  const getStatusPetugas = (p) => {
    const raw = String(p.status_petugas || p.status || "TERSEDIA").toUpperCase();
    if (raw === "NONAKTIF" || raw === "TIDAK AKTIF") return "NONAKTIF";
    if (raw === "BERTUGAS") return "BERTUGAS";
    return "TERSEDIA";
  };

  const isPetugasAktif = (p) => getStatusPetugas(p) !== "NONAKTIF";

  const fetchPetugas = async () => {
    setLoading(true);
    setAlertMsg(null);
    try {
      const res = await fetch(PETUGAS_API, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal memuat data petugas");
      }
      const rows = Array.isArray(data) ? data : data.data || [];
      setPetugasList(rows);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Tidak dapat terhubung ke server",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPetugas();
  }, []);

  const openAddModal = () => {
    setNama("");
    setEmail("");
    setPassword("");
    setNoHp("");
    setJenisKelamin("L");
    setTipePetugas("TEKNISI");
    setAlamat("");
    setIsAddModalOpen(true);
  };

  const handleCreatePetugas = async (e) => {
    e.preventDefault();
    setAlertMsg(null);
    setSavingAdd(true);

    try {
      const res = await fetch(PETUGAS_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          nama: nama.trim(),
          email: email.trim(),
          password,
          no_hp: noHp.trim(),
          jenis_kelamin: jenisKelamin,
          tipe_petugas: tipePetugas,
          alamat: alamat.trim(),
          status_petugas: "TERSEDIA",
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal menambah petugas");
      }

      setAlertMsg({
        type: "success",
        text: `Petugas "${nama.trim()}" berhasil ditambahkan.`,
      });
      setIsAddModalOpen(false);
      await fetchPetugas();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menambah petugas",
      });
    } finally {
      setSavingAdd(false);
    }
  };

  const openNonaktifModal = (p) => {
    setNonaktifTarget(p);
    setAlasanNonaktif(reasonMap[String(getPetugasId(p))] || "Sakit / Izin");
  };

  const handleConfirmNonaktifkan = async (e) => {
    e.preventDefault();
    if (!nonaktifTarget) return;

    const id = getPetugasId(nonaktifTarget);
    setSavingStatus(true);
    setTogglingId(id);
    setAlertMsg(null);

    try {
      let res = await fetch(`${PETUGAS_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          nama: nonaktifTarget.nama,
          email: nonaktifTarget.email,
          no_hp: nonaktifTarget.no_hp,
          jenis_kelamin: nonaktifTarget.jenis_kelamin,
          tipe_petugas: nonaktifTarget.tipe_petugas,
          alamat: nonaktifTarget.alamat,
          status_petugas: "NONAKTIF",
        }),
      });

      if (!res.ok) {
        res = await fetch(`${PETUGAS_API}/${id}`, {
          method: "DELETE",
          headers: authHeaders,
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal menonaktifkan petugas"
        );
      }

      const updatedReasons = {
        ...reasonMap,
        [String(id)]: alasanNonaktif.trim() || "Nonaktif",
      };
      setReasonMap(updatedReasons);
      localStorage.setItem(REASON_STORAGE_KEY, JSON.stringify(updatedReasons));

      setPetugasList((prev) =>
        prev.map((item) =>
          getPetugasId(item) === id
            ? { ...item, status_petugas: "NONAKTIF" }
            : item
        )
      );

      setAlertMsg({
        type: "success",
        text: `Petugas ${nonaktifTarget.nama} berhasil dinonaktifkan (${
          alasanNonaktif.trim() || "Nonaktif"
        }). Data tetap tampil di tab Nonaktif.`,
      });
      setNonaktifTarget(null);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menonaktifkan petugas",
      });
    } finally {
      setSavingStatus(false);
      setTogglingId(null);
    }
  };

  const handleAktifkanKembali = async (p) => {
    const id = getPetugasId(p);
    if (!window.confirm(`Aktifkan kembali petugas ${p.nama}?`)) return;

    setTogglingId(id);
    setAlertMsg(null);

    try {
      const res = await fetch(`${PETUGAS_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          nama: p.nama,
          email: p.email,
          no_hp: p.no_hp,
          jenis_kelamin: p.jenis_kelamin,
          tipe_petugas: p.tipe_petugas,
          alamat: p.alamat,
          status_petugas: "TERSEDIA",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mengaktifkan petugas"
        );
      }

      const updatedReasons = { ...reasonMap };
      delete updatedReasons[String(id)];
      setReasonMap(updatedReasons);
      localStorage.setItem(REASON_STORAGE_KEY, JSON.stringify(updatedReasons));

      setPetugasList((prev) =>
        prev.map((item) =>
          getPetugasId(item) === id
            ? { ...item, status_petugas: "TERSEDIA" }
            : item
        )
      );

      setAlertMsg({
        type: "success",
        text: `Petugas ${p.nama} berhasil diaktifkan kembali.`,
      });
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat mengaktifkan petugas",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const countAll = petugasList.length;
  const countAktif = petugasList.filter(isPetugasAktif).length;
  const countNonaktif = countAll - countAktif;

  const filteredPetugas = petugasList.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const cocokCari =
      !q ||
      String(p.nama || "").toLowerCase().includes(q) ||
      String(p.email || "").toLowerCase().includes(q) ||
      String(p.no_hp || "").toLowerCase().includes(q) ||
      String(p.alamat || "").toLowerCase().includes(q);

    const aktif = isPetugasAktif(p);
    const cocokTab =
      activeTab === "ALL" ||
      (activeTab === "AKTIF" && aktif) ||
      (activeTab === "NONAKTIF" && !aktif);

    const tipe = String(p.tipe_petugas || "").toUpperCase();
    const cocokTipe = filterTipe === "ALL" || tipe === filterTipe;

    return cocokCari && cocokTab && cocokTipe;
  });

  const getStatusBadgeClass = (status) => {
    if (status === "NONAKTIF") return "bg-secondary-subtle text-secondary";
    if (status === "BERTUGAS") return "bg-warning-subtle text-warning-emphasis";
    return "bg-success-subtle text-success";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Kelola Petugas</h3>
          <p className="text-muted small mb-0">
            Data petugas nonaktif tetap tersimpan dan tampil di web agar bisa
            diaktifkan kembali.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={openAddModal}
        >
          + Tambah Petugas
        </button>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} py-2 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Tab Semua / Aktif / Nonaktif + Filter Tipe + Cari */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn ${
              activeTab === "ALL" ? "btn-primary" : "btn-outline-primary bg-white"
            }`}
            onClick={() => setActiveTab("ALL")}
          >
            Semua <span className="badge bg-light text-dark ms-1">{countAll}</span>
          </button>

          <button
            type="button"
            className={`btn ${
              activeTab === "AKTIF"
                ? "btn-primary"
                : "btn-outline-primary bg-white"
            }`}
            onClick={() => setActiveTab("AKTIF")}
          >
            Aktif{" "}
            <span className="badge bg-light text-dark ms-1">{countAktif}</span>
          </button>

          <button
            type="button"
            className={`btn ${
              activeTab === "NONAKTIF"
                ? "btn-primary"
                : "btn-outline-primary bg-white"
            }`}
            onClick={() => setActiveTab("NONAKTIF")}
          >
            Nonaktif{" "}
            <span className="badge bg-light text-dark ms-1">{countNonaktif}</span>
          </button>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <select
            className="form-select"
            style={{ width: "auto" }}
            value={filterTipe}
            onChange={(e) => setFilterTipe(e.target.value)}
          >
            <option value="ALL">Semua Tipe</option>
            <option value="TEKNISI">TEKNISI</option>
            <option value="NON-TEKNISI">NON-TEKNISI</option>
          </select>

          <input
            type="text"
            className="form-control"
            style={{ maxWidth: "240px" }}
            placeholder="Cari nama, email, HP, alamat..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Tabel Petugas */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        {loading ? (
          <div className="text-muted small">Memuat data petugas...</div>
        ) : filteredPetugas.length === 0 ? (
          <div className="text-muted small">
            Belum ada data petugas pada tab/filter ini.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Nama & JK</th>
                  <th>Tipe Petugas</th>
                  <th>Kontak & Alamat</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredPetugas.map((p) => {
                  const id = getPetugasId(p);
                  const status = getStatusPetugas(p);
                  const aktif = status !== "NONAKTIF";
                  const catatan = reasonMap[String(id)];

                  return (
                    <tr key={id}>
                      <td>
                        <div className="fw-semibold">{p.nama}</div>
                        <div className="text-muted small">
                          {p.jenis_kelamin === "P"
                            ? "Perempuan (P)"
                            : "Laki-laki (L)"}
                        </div>
                      </td>

                      <td>
                        <span className="badge bg-primary-subtle text-primary">
                          {p.tipe_petugas || "-"}
                        </span>
                      </td>

                      <td className="small">
                        <div>
                          {p.email || "-"} • {p.no_hp || "-"}
                        </div>
                        <div className="text-muted">{p.alamat || "-"}</div>
                      </td>

                      <td>
                        <span className={`badge ${getStatusBadgeClass(status)}`}>
                          {status}
                        </span>
                        {!aktif && catatan && (
                          <div className="text-muted small mt-1">{catatan}</div>
                        )}
                      </td>

                      <td className="text-end">
                        {aktif ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={togglingId === id}
                            onClick={() => openNonaktifModal(p)}
                          >
                            {togglingId === id ? "..." : "Nonaktifkan"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success"
                            disabled={togglingId === id}
                            onClick={() => handleAktifkanKembali(p)}
                          >
                            {togglingId === id ? "..." : "Aktifkan"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* POP-UP KONFIRMASI NONAKTIFKAN PETUGAS (SAKIT / IZIN) */}
      <AnimatePresence>
        {nonaktifTarget && (
          <motion.div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "rgba(7, 25, 55, 0.55)", zIndex: 1050 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setNonaktifTarget(null)}
          >
            <motion.div
              className="bg-white rounded-4 shadow-lg p-4 w-100"
              style={{ maxWidth: "420px" }}
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h5 className="fw-bold mb-1">Nonaktifkan Petugas</h5>
              <p className="text-muted small mb-3">
                Petugas: <strong>{nonaktifTarget.nama}</strong>. Data tetap
                tersimpan dan bisa diaktifkan kembali.
              </p>

              <form onSubmit={handleConfirmNonaktifkan}>
                <div className="mb-4">
                  <label className="form-label small fw-semibold">
                    Keterangan / Alasan
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Contoh: Sakit, Izin 1 hari"
                    value={alasanNonaktif}
                    onChange={(e) => setAlasanNonaktif(e.target.value)}
                  />
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setNonaktifTarget(null)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-danger"
                    disabled={savingStatus}
                  >
                    {savingStatus ? "Memproses..." : "Ya, Nonaktifkan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* POP-UP TAMBAH PETUGAS */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "rgba(7, 25, 55, 0.55)", zIndex: 1050 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsAddModalOpen(false)}
          >
            <motion.div
              className="bg-white rounded-4 shadow-lg p-4 w-100"
              style={{ maxWidth: "480px", maxHeight: "90vh", overflowY: "auto" }}
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h5 className="fw-bold mb-3">Tambah Petugas Baru</h5>

              <form onSubmit={handleCreatePetugas}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Nama petugas"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">
                      Jenis Kelamin
                    </label>
                    <select
                      className="form-select"
                      value={jenisKelamin}
                      onChange={(e) => setJenisKelamin(e.target.value)}
                      required
                    >
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                  </div>

                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">
                      Tipe Petugas
                    </label>
                    <select
                      className="form-select"
                      value={tipePetugas}
                      onChange={(e) => setTipePetugas(e.target.value)}
                      required
                    >
                      <option value="TEKNISI">TEKNISI</option>
                      <option value="NON-TEKNISI">NON-TEKNISI</option>
                    </select>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Email</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="petugas@asramaku.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">
                      Password
                    </label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Buat password akun"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">
                      No. HP
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="08xxxxxxxxxx"
                      value={noHp}
                      onChange={(e) => setNoHp(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">Alamat</label>
                  <textarea
                    rows="2"
                    className="form-control"
                    placeholder="Alamat lengkap petugas"
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    required
                  />
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setIsAddModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingAdd}
                  >
                    {savingAdd ? "Menyimpan..." : "Simpan Petugas"}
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