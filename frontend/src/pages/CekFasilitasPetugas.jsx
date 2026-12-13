import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import "./CekFasilitasPetugas.css";

const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";

const PAGE_SIZE = 5;

function CekFasilitasPetugas() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token");

  const [fasilitasList, setFasilitasList] = useState([]);
  const [kamarMap, setKamarMap] = useState({});
  const [gedungMap, setGedungMap] = useState({});

  const [filterGedung, setFilterGedung] = useState("ALL");
  const [filterKondisi, setFilterKondisi] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedGroupKey, setExpandedGroupKey] = useState(null);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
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
      const [resF, resK, resG] = await Promise.all([
        fetch(FASILITAS_API, { headers }),
        fetch(KAMAR_API, { headers }),
        fetch(GEDUNG_API, { headers }),
      ]);

      const dF = resF.ok ? await resF.json() : [];
      const dK = resK.ok ? await resK.json() : [];
      const dG = resG.ok ? await resG.json() : [];

      const listF = Array.isArray(dF) ? dF : dF.data || [];
      const listK = Array.isArray(dK) ? dK : dK.data || [];
      const listG = Array.isArray(dG) ? dG : dG.data || [];

      const kMap = {};
      listK.forEach((k) => {
        kMap[String(k.id_kamar)] = k;
      });

      const gMap = {};
      listG.forEach((g) => {
        gMap[String(g.id_gedung)] = g;
      });

      setFasilitasList(listF);
      setKamarMap(kMap);
      setGedungMap(gMap);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data fasilitas",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleUbahKondisi = async (fas, nextKondisi) => {
    const id = fas.id_fasilitas ?? fas.id;
    if (!id) return;

    setUpdatingId(id);
    setAlertMsg(null);

    try {
      const res = await fetch(`${FASILITAS_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...fas,
          kondisi: nextKondisi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal memperbarui kondisi fasilitas"
        );
      }

      setAlertMsg({
        type: "success",
        text: `Kondisi "${fas.nama_fasilitas}" di Kamar ${
          fas._noKamar || `#${fas.id_kamar}`
        } diperbarui menjadi ${nextKondisi}.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memperbarui fasilitas",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  // Enrich tiap baris fasilitas
  const enrichedRows = fasilitasList.map((f, idx) => {
    const kamar = kamarMap[String(f.id_kamar)] || {};
    const idGedung = String(f.id_gedung ?? kamar.id_gedung ?? "0");
    const gedung = gedungMap[idGedung] || {};
    const kondisi = String(
      f.kondisi || f.status_kondisi || "BAIK"
    ).toUpperCase();
    const namaBersih = String(f.nama_fasilitas || "Fasilitas").trim();

    return {
      ...f,
      _id: f.id_fasilitas ?? f.id ?? idx + 1,
      _nama: namaBersih,
      _kondisi: kondisi,
      _idGedung: idGedung,
      _kodeGedung: gedung.kode_gedung || "-",
      _noKamar: kamar.no_kamar || (f.id_kamar ? `#${f.id_kamar}` : "-"),
    };
  });

  // Kelompokkan per Nama Fasilitas + Gedung agar ringkas (tidak menumpuk 1 per 1 kamar di luar)
  const groupedList = (() => {
    const map = new Map();

    enrichedRows.forEach((row) => {
      const key = `${row._idGedung}__${row._nama.toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          nama_fasilitas: row._nama,
          id_gedung: row._idGedung,
          kode_gedung: row._kodeGedung,
          total: 0,
          baik: 0,
          rusak: 0,
          perbaikan: 0,
          items: [],
        });
      }

      const grp = map.get(key);
      grp.total += 1;
      grp.items.push(row);

      if (row._kondisi.includes("RUSAK")) {
        grp.rusak += 1;
      } else if (row._kondisi.includes("PERBAIKAN")) {
        grp.perbaikan += 1;
      } else {
        grp.baik += 1;
      }
    });

    return Array.from(map.values());
  })();

  const filteredGroups = groupedList.filter((grp) => {
    const cocokGedung =
      filterGedung === "ALL" || String(grp.id_gedung) === String(filterGedung);

    let cocokKondisi = true;
    if (filterKondisi === "BAIK") cocokKondisi = grp.baik > 0;
    if (filterKondisi === "RUSAK") cocokKondisi = grp.rusak > 0;
    if (filterKondisi === "PERBAIKAN") cocokKondisi = grp.perbaikan > 0;

    const q = searchQuery.trim().toLowerCase();
    const cocokCari =
      !q ||
      grp.nama_fasilitas.toLowerCase().includes(q) ||
      grp.kode_gedung.toLowerCase().includes(q);

    return cocokGedung && cocokKondisi && cocokCari;
  });

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const visibleGroups = filteredGroups.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <motion.div
      className="ptg-fac-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Berwarna */}
      <div className="ptg-fac-header mb-4">
        <span className="badge bg-white text-primary fw-bold mb-2">
          Inspeksi &amp; Rekap Fasilitas
        </span>
        <h3 className="fw-bold mb-1">Cek Fasilitas</h3>
        <p className="ptg-fac-sub small mb-0">
          Rekap keseluruhan fasilitas per gedung beserta jumlah dan rincian
          kondisinya.
        </p>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="ptg-fac-card p-3 p-md-4 mb-4">
        <div className="row g-2">
          <div className="col-md-5">
            <input
              type="text"
              className="form-control rounded-3"
              placeholder="Cari nama fasilitas atau kode gedung..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-4">
            <select
              className="form-select rounded-3"
              value={filterGedung}
              onChange={(e) => {
                setFilterGedung(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Gedung</option>
              {Object.values(gedungMap).map((g) => (
                <option key={g.id_gedung} value={g.id_gedung}>
                  Gedung {g.kode_gedung}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-3">
            <select
              className="form-select rounded-3"
              value={filterKondisi}
              onChange={(e) => {
                setFilterKondisi(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Kondisi</option>
              <option value="BAIK">Ada Kondisi BAIK</option>
              <option value="RUSAK">Ada Kondisi RUSAK</option>
              <option value="PERBAIKAN">Perlu Perbaikan</option>
            </select>
          </div>
        </div>
      </div>

      {/* Daftar Rekap Fasilitas (Maks. 5 per halaman + Tombol Geser Kiri/Kanan) */}
      <div className="ptg-fac-card p-4">
        {loading ? (
          <div className="text-muted small py-3">Memuat rekap fasilitas...</div>
        ) : visibleGroups.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Tidak ada data fasilitas yang sesuai filter.
          </div>
        ) : (
          <>
            <div className="d-flex flex-column gap-3">
              {visibleGroups.map((grp) => {
                const isOpen = expandedGroupKey === grp.key;
                const hasProblem = grp.rusak > 0 || grp.perbaikan > 0;

                return (
                  <div
                    key={grp.key}
                    className={`ptg-fac-group-row ${
                      hasProblem ? "has-issue" : ""
                    } small`}
                  >
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                      <div>
                        <div className="fw-bold text-dark fs-6">
                          {grp.nama_fasilitas} • Gedung {grp.kode_gedung}
                        </div>
                        <div className="text-muted mt-1">
                          Total: <strong>{grp.total} unit</strong> • Baik:{" "}
                          <strong className="text-success">{grp.baik}</strong> •
                          Rusak:{" "}
                          <strong className="text-danger">{grp.rusak}</strong>
                          {grp.perbaikan > 0 && (
                            <>
                              {" "}
                              • Perlu Cek:{" "}
                              <strong className="text-warning-emphasis">
                                {grp.perbaikan}
                              </strong>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <span
                          className={`badge rounded-pill px-3 py-2 ${
                            hasProblem
                              ? "bg-danger-subtle text-danger"
                              : "bg-success-subtle text-success"
                          }`}
                        >
                          {hasProblem ? "Ada Rusak" : "Semua Baik"}
                        </span>

                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary rounded-3"
                          onClick={() =>
                            setExpandedGroupKey(isOpen ? null : grp.key)
                          }
                        >
                          {isOpen ? "Tutup Kamar" : "Rincian Kamar"}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="ptg-fac-room-drawer">
                        <div className="d-flex flex-column gap-2">
                          {grp.items.map((item) => (
                            <div
                              key={item._id}
                              className="d-flex flex-wrap justify-content-between align-items-center gap-2 bg-white border rounded-3 px-3 py-2"
                            >
                              <div>
                                <span className="fw-semibold text-dark">
                                  Kamar {item._noKamar}
                                </span>{" "}
                                <span
                                  className={`badge ms-2 ${
                                    item._kondisi.includes("RUSAK")
                                      ? "bg-danger-subtle text-danger"
                                      : "bg-success-subtle text-success"
                                  }`}
                                >
                                  {item._kondisi}
                                </span>
                              </div>

                              <div className="d-flex gap-2">
                                {item._kondisi !== "BAIK" && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-success"
                                    disabled={updatingId === item._id}
                                    onClick={() =>
                                      handleUbahKondisi(item, "BAIK")
                                    }
                                  >
                                    Tandai Baik
                                  </button>
                                )}
                                {!item._kondisi.includes("RUSAK") && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    disabled={updatingId === item._id}
                                    onClick={() =>
                                      handleUbahKondisi(item, "RUSAK")
                                    }
                                  >
                                    Tandai Rusak
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {filteredGroups.length > PAGE_SIZE && (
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
    </motion.div>
  );
}

export default CekFasilitasPetugas;