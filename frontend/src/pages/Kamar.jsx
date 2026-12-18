import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./Kamar.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";

const PAGE_SIZE = 6;

function Kamar() {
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
  const [pemesananList, setPemesananList] = useState([]);
  const [mahasiswaList, setMahasiswaList] = useState([]);

  // Filter daftar gedung
  const [gedungSearch, setGedungSearch] = useState("");
  const [gedungTipe, setGedungTipe] = useState("ALL");
  const [gedungPage, setGedungPage] = useState(1);

  // Gedung yang sedang dibuka detailnya
  const [selectedGedung, setSelectedGedung] = useState(null);

  // Filter daftar kamar di dalam gedung terpilih
  const [kamarSearch, setKamarSearch] = useState("");
  const [kamarStatusFilter, setKamarStatusFilter] = useState("ALL");
  const [kamarPage, setKamarPage] = useState(1);

  // Modal detail kamar & toggle data wali
  const [modalKamar, setModalKamar] = useState(null);
  const [showWali, setShowWali] = useState(false);

  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState(null);

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resG, resK, resF, resP, resM] = await Promise.all([
        fetch(GEDUNG_API, { headers }),
        fetch(KAMAR_API, { headers }),
        fetch(FASILITAS_API, { headers }).catch(() => null),
        fetch(PEMESANAN_API, { headers }).catch(() => null),
        fetch(MAHASISWA_API, { headers }).catch(() => null),
      ]);

      if (!resG.ok || !resK.ok) {
        throw new Error("Gagal memuat data gedung atau kamar");
      }

      const dG = await resG.json();
      const dK = await resK.json();
      setGedungList(Array.isArray(dG) ? dG : dG.data || []);
      setKamarList(Array.isArray(dK) ? dK : dK.data || []);

      if (resF && resF.ok) {
        const dF = await resF.json();
        setFasilitasList(Array.isArray(dF) ? dF : dF.data || []);
      }
      if (resP && resP.ok) {
        const dP = await resP.json();
        setPemesananList(Array.isArray(dP) ? dP : dP.data || []);
      }
      if (resM && resM.ok) {
        const dM = await resM.json();
        setMahasiswaList(Array.isArray(dM) ? dM : dM.data || []);
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memuat data",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const extractYearOnly = (raw) => {
    if (!raw) return "-";
    const str = String(raw).trim();
    const m = str.match(/^(\d{5})/);
    if (m) return m[1];
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? "-" : String(d.getFullYear());
  };

  const hitungSemester = (rawTahun) => {
    const yearStr = extractYearOnly(rawTahun);
    const thn = Number(yearStr);
    if (!thn || Number.isNaN(thn)) return "-";
    const now = new Date();
    const selisihBulan =
      (now.getFullYear() - thn) * 12 + (now.getMonth() + 1);
    return Math.max(1, Math.ceil(selisihBulan / 6));
  };

  const getOccupantForRoom = (kamar) => {
    const kid = String(kamar.id_kamar ?? kamar.id);
    const activeOrder = pemesananList.find((p) => {
      const st = String(p.status_pemesanan || "").toUpperCase();
      return (
        String(p.id_kamar) === kid &&
        (st === "AKTIF" || st === "TERJADWAL" || st.includes("MENUNGGU"))
      );
    });

    if (!activeOrder) return null;

    const mhs = mahasiswaList.find(
      (m) => String(m.nim) === String(activeOrder.nim)
    );
    return {
      order: activeOrder,
      mhs: mhs || {
        nim: activeOrder.nim,
        nama: activeOrder.nama_mahasiswa || activeOrder.nama || "Penghuni",
      },
    };
  };

  const globalStats = useMemo(() => {
    const kapasitas = gedungList.reduce(
      (acc, g) => acc + Number(g.kapasitas_kamar || 0),
      0
    );
    const terhuni = kamarList.filter(
      (k) => String(k.status_kamar || "").toUpperCase() === "TERISI"
    ).length;
    const basis = Math.max(kapasitas, kamarList.length);
    return {
      kapasitas,
      terhuni,
      sisa: Math.max(0, basis - terhuni),
    };
  }, [gedungList, kamarList]);

  const filteredGedung = useMemo(() => {
    const q = gedungSearch.trim().toLowerCase();
    return gedungList.filter((g) => {
      if (gedungTipe !== "ALL" && g.kategori_gedung !== gedungTipe) {
        return false;
      }
      if (!q) return true;
      const kode = String(g.kode_gedung || "").toLowerCase();
      const alamat = String(g.alamat || "").toLowerCase();
      return kode.includes(q) || alamat.includes(q);
    });
  }, [gedungList, gedungSearch, gedungTipe]);

  const totalGedungPages = Math.max(
    1,
    Math.ceil(filteredGedung.length / PAGE_SIZE)
  );
  const curGedungPage = Math.min(gedungPage, totalGedungPages);
  const visibleGedung = filteredGedung.slice(
    (curGedungPage - 1) * PAGE_SIZE,
    curGedungPage * PAGE_SIZE
  );

  const selectedGedungId = selectedGedung
    ? String(selectedGedung.id_gedung ?? selectedGedung.id)
    : null;

  const roomsInSelectedGedung = useMemo(() => {
    if (!selectedGedungId) return [];
    return kamarList.filter((k) => String(k.id_gedung) === selectedGedungId);
  }, [kamarList, selectedGedungId]);

  const fasilitasInSelectedGedung = useMemo(() => {
    if (!roomsInSelectedGedung.length) return [];
    const roomIds = new Set(
      roomsInSelectedGedung.map((k) => String(k.id_kamar ?? k.id))
    );
    const mapByName = new Map();
    fasilitasList.forEach((f) => {
      if (roomIds.has(String(f.id_kamar))) {
        const key = String(f.nama_fasilitas || "").trim();
        if (key && !mapByName.has(key.toLowerCase())) {
          mapByName.set(key.toLowerCase(), key);
        }
      }
    });
    return Array.from(mapByName.values());
  }, [fasilitasList, roomsInSelectedGedung]);

  const filteredRooms = useMemo(() => {
    const q = kamarSearch.trim().toLowerCase();
    return roomsInSelectedGedung.filter((k) => {
      const st = String(k.status_kamar || "KOSONG").toUpperCase();
      if (kamarStatusFilter !== "ALL" && st !== kamarStatusFilter) {
        return false;
      }
      if (!q) return true;
      const noKamar = String(k.no_kamar || "").toLowerCase();
      const occ = getOccupantForRoom(k);
      const namaMhs = String(occ?.mhs?.nama || "").toLowerCase();
      const nimMhs = String(occ?.mhs?.nim || "").toLowerCase();
      return noKamar.includes(q) || namaMhs.includes(q) || nimMhs.includes(q);
    });
  }, [roomsInSelectedGedung, kamarSearch, kamarStatusFilter, pemesananList, mahasiswaList]);

  const totalKamarPages = Math.max(
    1,
    Math.ceil(filteredRooms.length / PAGE_SIZE)
  );
  const curKamarPage = Math.min(kamarPage, totalKamarPages);
  const visibleRooms = filteredRooms.slice(
    (curKamarPage - 1) * PAGE_SIZE,
    curKamarPage * PAGE_SIZE
  );

  const renderPagination = (cur, total, onChange) => {
    if (total <= 1) return null;
    const items = [];
    if (total <= 7) {
      for (let i = 1; i <= total; i += 1) items.push(i);
    } else if (cur <= 3) {
      items.push(1, 2, 3, "...", total);
    } else if (cur >= total - 2) {
      items.push(1, "...", total - 2, total - 1, total);
    } else {
      items.push(1, "...", cur - 1, cur, cur + 1, "...", total);
    }

    return (
      <div className="kmr-pagination-wrap">
        <div className="kmr-pagination">
          <button
            type="button"
            className="kmr-page-btn"
            disabled={cur <= 1}
            onClick={() => onChange(1)}
          >
            «
          </button>
          <button
            type="button"
            className="kmr-page-btn"
            disabled={cur <= 1}
            onClick={() => onChange(cur - 1)}
          >
            ‹
          </button>
          {items.map((it, idx) =>
            it === "..." ? (
              <span key={`d-${idx}`} className="kmr-page-dots">
                …
              </span>
            ) : (
              <button
                key={it}
                type="button"
                className={`kmr-page-btn ${cur === it ? "is-active" : ""}`}
                onClick={() => onChange(it)}
              >
                {it}
              </button>
            )
          )}
          <button
            type="button"
            className="kmr-page-btn"
            disabled={cur >= total}
            onClick={() => onChange(cur + 1)}
          >
            ›
          </button>
          <button
            type="button"
            className="kmr-page-btn"
            disabled={cur >= total}
            onClick={() => onChange(total)}
          >
            »
          </button>
        </div>
      </div>
    );
  };

  const openRoomModal = (kamar) => {
    const occ = getOccupantForRoom(kamar);
    const roomFacilities = fasilitasList.filter(
      (f) => String(f.id_kamar) === String(kamar.id_kamar ?? kamar.id)
    );
    setShowWali(false);
    setModalKamar({
      kamar,
      gedung: selectedGedung,
      occ,
      facilities: roomFacilities,
    });
  };

  return (
    <motion.div
      className="kmr-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Rata Kiri + Ringkasan Kapasitas/Terhuni/Sisa */}
      <div className="kmr-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="text-start">
            <div className="kmr-hero-admin">
              Admin : {currentUser?.nama || "ADMIN"}
            </div>
            <h3 className="fw-bold mb-1">Data Kamar per Gedung</h3>
            <p className="kmr-hero-sub small mb-0">
              Pilih blok gedung lalu klik Lihat Detail untuk memeriksa kamar
              kosong maupun penghuni.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <div className="kmr-summary-box">
              <div className="small opacity-75">Kapasitas</div>
              <div className="fs-5 fw-bold">{globalStats.kapasitas}</div>
            </div>
            <div className="kmr-summary-box">
              <div className="small opacity-75">Terhuni</div>
              <div className="fs-5 fw-bold">{globalStats.terhuni}</div>
            </div>
            <div className="kmr-summary-box">
              <div className="small opacity-75">Sisa</div>
              <div className="fs-5 fw-bold">{globalStats.sisa}</div>
            </div>
          </div>
        </div>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {!selectedGedung ? (
        /* TAMPILAN 1: DAFTAR GEDUNG (MAKS 6 PER HALAMAN) */
        <div className="kmr-card p-4">
          <div className="kmr-toolbar mb-4">
            <div className="kmr-search-wrap">
              <input
                type="text"
                className="form-control kmr-input"
                placeholder="Cari kode gedung atau lokasi..."
                value={gedungSearch}
                onChange={(e) => {
                  setGedungSearch(e.target.value);
                  setGedungPage(1);
                }}
              />
            </div>
            <div className="kmr-filter-wrap">
              <select
                className="form-select kmr-input"
                value={gedungTipe}
                onChange={(e) => {
                  setGedungTipe(e.target.value);
                  setGedungPage(1);
                }}
              >
                <option value="ALL">Semua Tipe Gedung</option>
                <option value="L">Gedung Putra (L)</option>
                <option value="P">Gedung Putri (P)</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="text-muted small py-3">Memuat data gedung...</div>
          ) : visibleGedung.length === 0 ? (
            <div className="text-center text-muted small py-4">
              Tidak ada gedung yang sesuai.
            </div>
          ) : (
            <>
              <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-3">
                {visibleGedung.map((g) => {
                  const isPutri = g.kategori_gedung === "P";
                  return (
                    <div key={g.id_gedung ?? g.id} className="col">
                      <div
                        className={`kmr-gedung-tile ${
                          isPutri ? "is-putri" : ""
                        }`}
                      >
                        <div>
                          <span
                            className={`badge rounded-pill mb-3 ${
                              isPutri
                                ? "bg-danger-subtle text-danger"
                                : "bg-primary-subtle text-primary"
                            }`}
                          >
                            {isPutri ? "Gedung Putri (P)" : "Gedung Putra (L)"}
                          </span>

                          <h5 className="fw-bold text-dark mb-1">
                            {g.kode_gedung}
                          </h5>
                          <div className="text-muted small mb-3">
                            {g.alamat || "-"}
                          </div>
                          <div className="fw-bold text-primary fs-6 mb-4">
                            Rp {Number(g.tarif || 0).toLocaleString("id-ID")}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn kmr-btn-primary w-100"
                          onClick={() => {
                            setSelectedGedung(g);
                            setKamarSearch("");
                            setKamarStatusFilter("ALL");
                            setKamarPage(1);
                          }}
                        >
                          Lihat Detail
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {renderPagination(curGedungPage, totalGedungPages, setGedungPage)}
            </>
          )}
        </div>
      ) : (
        /* TAMPILAN 2: DETAIL GEDUNG & DAFTAR KAMAR (MAKS 6 PER HALAMAN) */
        <>
          <div className="kmr-detail-banner mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
              <div>
                <button
                  type="button"
                  className="btn btn-sm btn-light fw-semibold mb-3"
                  onClick={() => setSelectedGedung(null)}
                >
                  ← Kembali ke Daftar Gedung
                </button>

                <div className="small opacity-90 mb-1">
                  {selectedGedung.kategori_gedung === "P"
                    ? "Gedung Putri (P)"
                    : "Gedung Putra (L)"}{" "}
                  • Kapasitas {selectedGedung.kapasitas_kamar} Kamar
                </div>
                <h3 className="fw-bold mb-1">
                  Gedung {selectedGedung.kode_gedung}
                </h3>
                <div className="small opacity-85">
                  {selectedGedung.alamat || "-"}
                </div>
              </div>

              <div className="text-md-end">
                <div className="small opacity-85">Harga / Tarif Hunian</div>
                <div className="fs-3 fw-bold">
                  Rp {Number(selectedGedung.tarif || 0).toLocaleString("id-ID")}
                </div>
              </div>
            </div>

            <div className="border-top border-white border-opacity-25 pt-3">
              <div className="small fw-semibold mb-2">
                Fasilitas Kamar di Gedung Ini
              </div>
              {fasilitasInSelectedGedung.length === 0 ? (
                <div className="small opacity-75">
                  Belum ada data fasilitas terdaftar.
                </div>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {fasilitasInSelectedGedung.map((namaFas) => (
                    <span key={namaFas} className="kmr-fas-chip">
                      {namaFas}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="kmr-card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="fw-bold mb-0">
                Daftar Kamar ({roomsInSelectedGedung.length} Kamar)
              </h5>
            </div>

            <div className="kmr-toolbar mb-4">
              <div className="kmr-search-wrap">
                <input
                  type="text"
                  className="form-control kmr-input"
                  placeholder="Cari nomor kamar, nama penghuni, atau NIM..."
                  value={kamarSearch}
                  onChange={(e) => {
                    setKamarSearch(e.target.value);
                    setKamarPage(1);
                  }}
                />
              </div>

              <div className="kmr-filter-wrap">
                <select
                  className="form-select kmr-input"
                  value={kamarStatusFilter}
                  onChange={(e) => {
                    setKamarStatusFilter(e.target.value);
                    setKamarPage(1);
                  }}
                >
                  <option value="ALL">Semua Status</option>
                  <option value="TERISI">Sudah Diisi (TERISI)</option>
                  <option value="KOSONG">Belum Diisi (KOSONG)</option>
                </select>
              </div>
            </div>

            {visibleRooms.length === 0 ? (
              <div className="text-center text-muted small py-4">
                Tidak ada kamar yang sesuai dengan pencarian/filter.
              </div>
            ) : (
              <>
                <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-3">
                  {visibleRooms.map((km) => {
                    const st = String(km.status_kamar || "KOSONG").toUpperCase();
                    const isTerisi = st === "TERISI";
                    const occ = isTerisi ? getOccupantForRoom(km) : null;

                    return (
                      <div key={km.id_kamar ?? km.id} className="col">
                        <div
                          className={`kmr-room-card ${
                            isTerisi ? "is-terisi" : ""
                          }`}
                        >
                          <div>
                            <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
                              <div>
                                <div className="fw-bold text-dark fs-6">
                                  Kamar {km.no_kamar}
                                </div>
                                <div className="text-muted small">
                                  Gedung {selectedGedung.kode_gedung}
                                </div>
                              </div>

                              <span
                                className={`badge rounded-pill px-3 py-2 ${
                                  isTerisi
                                    ? "bg-primary-subtle text-primary"
                                    : "bg-success-subtle text-success"
                                }`}
                              >
                                {isTerisi ? "TERISI" : "KOSONG"}
                              </span>
                            </div>

                            {isTerisi ? (
                              <div className="kmr-occupant-box mb-3 small">
                                <div className="fw-bold text-dark">
                                  {occ?.mhs?.nama || "Penghuni Terdaftar"}
                                </div>
                                <div className="text-muted">
                                  NIM: {occ?.mhs?.nim || "-"}
                                </div>
                                <div className="mt-1">
                                  <span className="badge bg-info-subtle text-info-emphasis">
                                    Semester{" "}
                                    {hitungSemester(occ?.mhs?.tahun_masuk)}
                                  </span>
                                </div>
                              </div>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            className="btn kmr-btn-primary w-100"
                            onClick={() => openRoomModal(km)}
                          >
                            {isTerisi
                              ? "Lihat Data Penghuni & Status"
                              : "Lihat Status Kosong"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {renderPagination(curKamarPage, totalKamarPages, setKamarPage)}
              </>
            )}
          </div>
        </>
      )}

      {/* Modal Detail Kamar / Penghuni / Status */}
      <AnimatePresence>
        {modalKamar && (
          <motion.div
            className="kmr-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalKamar(null)}
          >
            <motion.div
              className="kmr-modal"
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="kmr-modal-head">
                <div>
                  <h6 className="fw-bold mb-0">
                    Kamar {modalKamar.kamar.no_kamar} • Gedung{" "}
                    {modalKamar.gedung?.kode_gedung}
                  </h6>
                  <div className="small opacity-85">
                    Status:{" "}
                    {String(modalKamar.kamar.status_kamar || "KOSONG").toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setModalKamar(null)}
                />
              </div>

              <div className="p-4 small">
                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <div className="kmr-info-box">
                      <div className="text-muted">Gedung &amp; Tipe</div>
                      <strong className="text-dark">
                        {modalKamar.gedung?.kode_gedung} (
                        {modalKamar.gedung?.kategori_gedung === "P"
                          ? "Putri"
                          : "Putra"}
                        )
                      </strong>
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <div className="kmr-info-box">
                      <div className="text-muted">Tarif Hunian</div>
                      <strong className="text-primary">
                        Rp{" "}
                        {Number(modalKamar.gedung?.tarif || 0).toLocaleString(
                          "id-ID"
                        )}
                      </strong>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="kmr-info-box">
                      <div className="text-muted">Alamat Gedung</div>
                      <strong className="text-dark">
                        {modalKamar.gedung?.alamat || "-"}
                      </strong>
                    </div>
                  </div>
                </div>

                {String(modalKamar.kamar.status_kamar || "").toUpperCase() ===
                  "TERISI" && modalKamar.occ ? (
                  <div className="kmr-info-box mb-3">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                      <div className="fw-bold text-dark">Data Penghuni</div>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary rounded-3"
                        onClick={() => setShowWali((prev) => !prev)}
                      >
                        {showWali ? "Sembunyikan Data Wali" : "Lihat Data Wali"}
                      </button>
                    </div>

                    <div className="row g-2">
                      <div className="col-sm-6">
                        <div className="text-muted">Nama</div>
                        <strong>{modalKamar.occ.mhs?.nama || "-"}</strong>
                      </div>
                      <div className="col-sm-6">
                        <div className="text-muted">NIM</div>
                        <strong>{modalKamar.occ.mhs?.nim || "-"}</strong>
                      </div>
                      <div className="col-sm-6">
                        <div className="text-muted">Tahun Masuk</div>
                        <strong>
                          {extractYearOnly(modalKamar.occ.mhs?.tahun_masuk)}
                        </strong>
                      </div>
                      <div className="col-sm-6">
                        <div className="text-muted">Semester</div>
                        <strong>
                          Semester{" "}
                          {hitungSemester(modalKamar.occ.mhs?.tahun_masuk)}
                        </strong>
                      </div>
                    </div>

                    {showWali && (
                      <div className="kmr-wali-box mt-3">
                        <div className="fw-bold text-primary mb-1">
                          Informasi Wali
                        </div>
                        <div>
                          Nama Wali:{" "}
                          <strong>
                            {modalKamar.occ.mhs?.nama_wali || "-"}
                          </strong>
                        </div>
                        <div>
                          No. HP / WA Wali:{" "}
                          <strong>
                            {modalKamar.occ.mhs?.no_hp_wali || "-"}
                          </strong>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="kmr-info-box">
                  <div className="fw-bold text-dark mb-2">Fasilitas Kamar</div>
                  {modalKamar.facilities.length === 0 ? (
                    <div className="text-muted">
                      Mengikuti fasilitas standar gedung.
                    </div>
                  ) : (
                    <div className="d-flex flex-wrap gap-2">
                      {modalKamar.facilities.map((f) => (
                        <span
                          key={f.id_fasilitas ?? f.id}
                          className="kmr-fas-chip"
                        >
                          {f.nama_fasilitas} • {f.status_kondisi || "BAIK"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="kmr-modal-foot">
                <button
                  type="button"
                  className="btn kmr-btn-primary px-4"
                  onClick={() => setModalKamar(null)}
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

export default Kamar;