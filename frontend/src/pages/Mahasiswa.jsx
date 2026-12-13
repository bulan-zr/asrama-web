import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";

function Mahasiswa() {
  const token = localStorage.getItem("token");

  const [mahasiswaList, setMahasiswaList] = useState([]);
  const [activeTab, setActiveTab] = useState("ALL"); // "ALL" | "AKTIF" | "NONAKTIF"
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSemester, setFilterSemester] = useState("ALL"); // "ALL" | "UNDER_4" | "SEM4_PLUS"

  const [selectedMahasiswa, setSelectedMahasiswa] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingNim, setUpdatingNim] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const resolveTahunMasuk = (m) => {
    const candidates = [
      m.tahun_masuk,
      m.tahunMasuk,
      m.tahun_angkatan,
      m.tahunAngkatan,
      m.angkatan,
    ];

    for (const val of candidates) {
      if (val === null || val === undefined) continue;
      const str = String(val).trim();
      if (!str || str.startsWith("0000")) continue;

      if (/^\d{4}$/.test(str)) {
        const thn = Number(str);
        if (thn >= 1900 && thn <= 2100) return thn;
      }

      const matchYear = str.match(/^(\d{4})[-/]/);
      if (matchYear) {
        const thn = Number(matchYear[1]);
        if (thn >= 1900 && thn <= 2100) return thn;
      }

      const parsedDate = new Date(str);
      if (!Number.isNaN(parsedDate.getTime())) {
        const thn = parsedDate.getFullYear();
        if (thn >= 1900 && thn <= 2100) return thn;
      }
    }

    return null;
  };

  // Hitungan 1 semester = 6 bulan
  const hitungSemester = (tahunMasuk, rawTanggalMasuk) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    if (rawTanggalMasuk) {
      const str = String(rawTanggalMasuk).trim();
      if (!str.startsWith("0000")) {
        const d = new Date(str);
        if (!Number.isNaN(d.getTime())) {
          const bulanMasuk = d.getFullYear() * 12 + (d.getMonth() + 1);
          const bulanSekarang = currentYear * 12 + currentMonth;
          const selisihBulan = Math.max(1, bulanSekarang - bulanMasuk + 1);
          return Math.ceil(selisihBulan / 6);
        }
      }
    }

    const thn = Number(tahunMasuk);
    if (!thn || Number.isNaN(thn)) return null;

    const selisihBulan = (currentYear - thn) * 12 + currentMonth;
    if (selisihBulan <= 0) return 1;
    return Math.ceil(selisihBulan / 6);
  };

  const enrichMahasiswa = (m) => {
    const rawTahunMasuk =
      m.tahun_masuk ??
      m.tahunMasuk ??
      m.tahun_angkatan ??
      m.tahunAngkatan ??
      m.angkatan ??
      null;
    const tahunMasuk = resolveTahunMasuk(m);
    const semester = hitungSemester(tahunMasuk, rawTahunMasuk);
    const melebihiBatasSemester = semester !== null && semester >= 4;

    const rawStatus = String(
      m.status_penghuni || m.status || "AKTIF"
    ).toUpperCase();
    const isNonaktifDb =
      rawStatus === "NONAKTIF" || rawStatus === "KELUAR" || rawStatus === "TIDAK AKTIF";

    // Dianggap nonaktif jika status DB nonaktif/keluar ATAU semester >= 4
    const isNonaktifEfektif = isNonaktifDb || melebihiBatasSemester;

    let labelStatus = "AKTIF";
    if (isNonaktifDb) {
      labelStatus = rawStatus === "KELUAR" ? "KELUAR" : "NONAKTIF";
    } else if (melebihiBatasSemester) {
      labelStatus = "NONAKTIF (SEM 4+)";
    }

    return {
      ...m,
      tahun_masuk: tahunMasuk,
      semester,
      melebihi_batas_semester: melebihiBatasSemester,
      is_nonaktif: isNonaktifEfektif,
      label_status: labelStatus,
    };
  };

  const fetchMahasiswa = async () => {
    setLoading(true);
    setAlertMsg(null);
    try {
      const res = await fetch(MAHASISWA_API, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal memuat mahasiswa");
      }

      const rows = Array.isArray(data) ? data : data.data || [];
      setMahasiswaList(rows.map(enrichMahasiswa));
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
    fetchMahasiswa();
  }, []);

  // Nonaktifkan mahasiswa (pakai DELETE /api/mahasiswa/:nim lalu fallback PUT jika perlu)
  const handleNonaktifkan = async (mhs) => {
    if (
      !window.confirm(
        `Nonaktifkan ${mhs.nama} (${mhs.nim})? Statusnya akan masuk ke tab Nonaktif.`
      )
    ) {
      return;
    }

    setUpdatingNim(mhs.nim);
    setAlertMsg(null);

    try {
      let res = await fetch(`${MAHASISWA_API}/${mhs.nim}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      if (!res.ok) {
        res = await fetch(`${MAHASISWA_API}/${mhs.nim}`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            ...mhs,
            status_penghuni: "NONAKTIF",
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal menonaktifkan mahasiswa");
      }

      setAlertMsg({
        type: "success",
        text: `${mhs.nama} berhasil dinonaktifkan.`,
      });

      if (selectedMahasiswa?.nim === mhs.nim) {
        setSelectedMahasiswa(null);
      }

      await fetchMahasiswa();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat menonaktifkan",
      });
    } finally {
      setUpdatingNim(null);
    }
  };

  const countAll = mahasiswaList.length;
  const countAktif = mahasiswaList.filter((m) => !m.is_nonaktif).length;
  const countNonaktif = mahasiswaList.filter((m) => m.is_nonaktif).length;

  const filteredMahasiswa = mahasiswaList.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    const cocokCari =
      !q ||
      String(m.nama || "").toLowerCase().includes(q) ||
      String(m.nim || "").toLowerCase().includes(q);

    const cocokTab =
      activeTab === "ALL" ||
      (activeTab === "AKTIF" && !m.is_nonaktif) ||
      (activeTab === "NONAKTIF" && m.is_nonaktif);

    const cocokSemester =
      filterSemester === "ALL" ||
      (filterSemester === "SEM4_PLUS" && m.melebihi_batas_semester) ||
      (filterSemester === "UNDER_4" && !m.melebihi_batas_semester);

    return cocokCari && cocokTab && cocokSemester;
  });

  const formatTanggal = (val) => {
    if (!val) return "-";
    return String(val).slice(0, 10);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Data Mahasiswa</h3>
        <p className="text-muted small mb-0">
          Kelola mahasiswa per tab (Semua, Aktif, Nonaktif), nonaktifkan
          mahasiswa keluar, dan pantau batas semester 4 ke atas.
        </p>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} py-2 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* TAB SEMUA / AKTIF / NONAKTIF */}
      <div className="d-flex flex-wrap gap-2 mb-3">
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
          Aktif <span className="badge bg-light text-dark ms-1">{countAktif}</span>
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

      {/* Filter Cari & Semester */}
      <div className="card border-0 shadow-sm rounded-4 p-3 mb-4">
        <div className="row g-2 align-items-center">
          <div className="col-md-7">
            <input
              type="text"
              className="form-control"
              placeholder="Cari nama atau NIM mahasiswa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="col-md-5">
            <select
              className="form-select"
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
            >
              <option value="ALL">Semua Semester</option>
              <option value="UNDER_4">Semester 1 - 3</option>
              <option value="SEM4_PLUS">Semester 4 ke Atas (Batas Asrama)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabel Mahasiswa */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        {loading ? (
          <div className="text-muted small">Memuat data mahasiswa...</div>
        ) : filteredMahasiswa.length === 0 ? (
          <div className="text-muted small">
            Tidak ada data mahasiswa pada tab/filter ini.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Nama</th>
                  <th>Semester</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredMahasiswa.map((m) => (
                  <tr key={m.nim}>
                    <td>
                      <div className="fw-semibold">{m.nama}</div>
                      <div className="text-muted small">{m.nim}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          m.melebihi_batas_semester
                            ? "bg-danger"
                            : "bg-primary-subtle text-primary"
                        }`}
                      >
                        {m.semester ? `Semester ${m.semester}` : "Belum terisi"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          m.is_nonaktif
                            ? "bg-danger-subtle text-danger"
                            : "bg-success-subtle text-success"
                        }`}
                      >
                        {m.label_status}
                      </span>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary me-2"
                        onClick={() => setSelectedMahasiswa(m)}
                      >
                        Detail
                      </button>

                      {!m.is_nonaktif && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          disabled={updatingNim === m.nim}
                          onClick={() => handleNonaktifkan(m)}
                        >
                          {updatingNim === m.nim ? "..." : "Nonaktifkan"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* POP-UP DETAIL MAHASISWA */}
      <AnimatePresence>
        {selectedMahasiswa && (
          <motion.div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "rgba(7, 25, 55, 0.55)", zIndex: 1050 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedMahasiswa(null)}
          >
            <motion.div
              className="bg-white rounded-4 shadow-lg p-4 w-100"
              style={{ maxWidth: "520px", maxHeight: "90vh", overflowY: "auto" }}
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                <div>
                  <h5 className="fw-bold mb-1">{selectedMahasiswa.nama}</h5>
                  <div className="text-muted small">
                    NIM: {selectedMahasiswa.nim}
                  </div>
                </div>
                <span
                  className={`badge ${
                    selectedMahasiswa.is_nonaktif
                      ? "bg-danger-subtle text-danger"
                      : "bg-success-subtle text-success"
                  }`}
                >
                  {selectedMahasiswa.label_status}
                </span>
              </div>

              {selectedMahasiswa.melebihi_batas_semester && (
                <div className="alert alert-danger py-2 px-3 small mb-3">
                  Mahasiswa ini sudah di{" "}
                  <strong>Semester {selectedMahasiswa.semester}</strong>{" "}
                  (semester 4 ke atas tidak boleh lagi di asrama).
                </div>
              )}

              <div className="row g-2 mb-3 small">
                <div className="col-6">
                  <div className="border rounded-3 p-2 bg-light">
                    <div className="text-muted">Tahun Masuk</div>
                    <div className="fw-bold text-dark">
                      {selectedMahasiswa.tahun_masuk ?? "Belum terisi"}
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="border rounded-3 p-2 bg-light">
                    <div className="text-muted">Semester</div>
                    <div className="fw-bold text-primary">
                      {selectedMahasiswa.semester
                        ? `Semester ${selectedMahasiswa.semester}`
                        : "Belum terisi"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border rounded-3 p-3 small mb-3">
                <div className="row g-2">
                  <div className="col-sm-6">
                    <span className="text-muted d-block">Jenis Kelamin</span>
                    <span className="fw-semibold">
                      {selectedMahasiswa.jenis_kelamin === "P"
                        ? "Perempuan"
                        : "Laki-laki"}
                    </span>
                  </div>
                  <div className="col-sm-6">
                    <span className="text-muted d-block">Tanggal Lahir</span>
                    <span className="fw-semibold">
                      {formatTanggal(selectedMahasiswa.tanggal_lahir)}
                    </span>
                  </div>
                  <div className="col-sm-6">
                    <span className="text-muted d-block">Email</span>
                    <span className="fw-semibold">
                      {selectedMahasiswa.email || "-"}
                    </span>
                  </div>
                  <div className="col-sm-6">
                    <span className="text-muted d-block">No. HP</span>
                    <span className="fw-semibold">
                      {selectedMahasiswa.no_hp || "-"}
                    </span>
                  </div>
                  <div className="col-12">
                    <span className="text-muted d-block">Alamat</span>
                    <span className="fw-semibold">
                      {selectedMahasiswa.alamat || "-"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border border-primary-subtle bg-primary-subtle bg-opacity-25 rounded-3 p-3 small mb-4">
                <div className="fw-bold text-primary mb-2">Informasi Wali</div>
                <div className="row g-2">
                  <div className="col-sm-6">
                    <span className="text-muted d-block">Nama Wali</span>
                    <span className="fw-semibold text-dark">
                      {selectedMahasiswa.nama_wali || "-"}
                    </span>
                  </div>
                  <div className="col-sm-6">
                    <span className="text-muted d-block">No. Telepon Wali</span>
                    <span className="fw-semibold text-dark">
                      {selectedMahasiswa.no_hp_wali || "-"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2">
                {!selectedMahasiswa.is_nonaktif && (
                  <button
                    type="button"
                    className="btn btn-outline-danger w-100"
                    disabled={updatingNim === selectedMahasiswa.nim}
                    onClick={() => handleNonaktifkan(selectedMahasiswa)}
                  >
                    {updatingNim === selectedMahasiswa.nim
                      ? "Memproses..."
                      : "Nonaktifkan Mahasiswa"}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary w-100"
                  onClick={() => setSelectedMahasiswa(null)}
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