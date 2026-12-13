import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";

function Kamar() {
  const token = localStorage.getItem("token");

  const [gedungList, setGedungList] = useState([]);
  const [selectedGedung, setSelectedGedung] = useState(null);
  const [kamarDetailList, setKamarDetailList] = useState([]);
  const [fasilitasGedungSummary, setFasilitasGedungSummary] = useState([]);
  const [popupKamar, setPopupKamar] = useState(null);

  const [loadingGedung, setLoadingGedung] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
  };

  const fetchGedung = async () => {
    setLoadingGedung(true);
    setAlertMsg(null);
    try {
      const res = await fetch(GEDUNG_API, { headers: authHeaders });
      const data = await res.json();
      if (res.ok) {
        setGedungList(data.data || []);
      } else {
        setAlertMsg({
          type: "danger",
          text: data.message || "Gagal memuat daftar gedung",
        });
      }
    } catch (err) {
      setAlertMsg({ type: "danger", text: "Tidak dapat terhubung ke server" });
    } finally {
      setLoadingGedung(false);
    }
  };

  useEffect(() => {
    fetchGedung();
  }, []);

  const handleLihatDetailGedung = async (gedung) => {
    setSelectedGedung(gedung);
    setKamarDetailList([]);
    setFasilitasGedungSummary([]);
    setPopupKamar(null);
    setLoadingDetail(true);
    setAlertMsg(null);

    try {
      const res = await fetch(`${KAMAR_API}/detail-gedung/${gedung.id_gedung}`, {
        headers: authHeaders,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Gagal memuat detail kamar gedung");
      }

      const detailGedung = data.gedung || gedung;
      const daftarKamar = data.data || [];

      setSelectedGedung(detailGedung);
      setKamarDetailList(daftarKamar);

      const uniqueFas = [];
      const seen = new Set();
      daftarKamar.forEach((km) => {
        (km.fasilitas || []).forEach((f) => {
          const nama = f.nama_fasilitas;
          if (nama && !seen.has(nama)) {
            seen.add(nama);
            uniqueFas.push(nama);
          }
        });
      });
      setFasilitasGedungSummary(uniqueFas);
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat mengambil detail kamar",
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleKembaliKeBlok = () => {
    setSelectedGedung(null);
    setKamarDetailList([]);
    setFasilitasGedungSummary([]);
    setPopupKamar(null);
    setAlertMsg(null);
  };

  const isKamarTerisi = (kamar) => {
    const status = String(kamar.status_kamar || "").toUpperCase();
    return status === "TERISI" || (kamar.penghuni && kamar.penghuni.length > 0);
  };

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
      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} py-2 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {!selectedGedung ? (
        /* TAHAP 1: BLOK GEDUNG */
        <div>
          <div className="mb-4">
            <h3 className="fw-bold mb-1">Data Kamar per Gedung</h3>
            <p className="text-muted small mb-0">
              Pilih blok gedung terlebih dahulu lalu klik{" "}
              <strong>Lihat Detail</strong> untuk melihat informasi gedung,
              fasilitas, harga, serta status kamar kosong dan terisi.
            </p>
          </div>

          {loadingGedung ? (
            <div className="text-muted small">Memuat blok gedung...</div>
          ) : gedungList.length === 0 ? (
            <div className="alert alert-info">
              Belum ada gedung terdaftar. Silakan buat gedung terlebih dahulu di
              menu <strong>Gedung</strong>.
            </div>
          ) : (
            <div className="row g-4">
              {gedungList.map((gedung, idx) => (
                <motion.div
                  key={gedung.id_gedung}
                  className="col-md-6 col-lg-4"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                >
                  <div className="card border-0 shadow-sm rounded-4 p-4 h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <span className="badge bg-primary-subtle text-primary">
                          {gedung.kategori_gedung === "P"
                            ? "Gedung Putri (P)"
                            : "Gedung Putra (L)"}
                        </span>
                        <span className="small text-muted fw-semibold">
                          {gedung.kapasitas_kamar} Kamar
                        </span>
                      </div>

                      <h5 className="fw-bold mb-1">{gedung.kode_gedung}</h5>
                      <p className="text-muted small mb-3">
                        {gedung.alamat || "Alamat belum diisi"}
                      </p>

                      <div className="fw-bold text-primary mb-3">
                        Rp {Number(gedung.tarif || 0).toLocaleString("id-ID")}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary w-100"
                      onClick={() => handleLihatDetailGedung(gedung)}
                    >
                      Lihat Detail
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* TAHAP 2: RINGKASAN ATAS + DAFTAR SELURUH KAMAR (KOSONG & TERISI) + POP-UP */
        <div>
          <button
            type="button"
            className="btn btn-sm btn-outline-primary mb-3"
            onClick={handleKembaliKeBlok}
          >
            ← Kembali ke Blok Gedung
          </button>

          {/* Bagian Atas: Deskripsi, Fasilitas, dan Harga */}
          <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
              <div>
                <span className="badge bg-primary-subtle text-primary mb-2">
                  {selectedGedung.kategori_gedung === "P"
                    ? "Gedung Putri (P)"
                    : "Gedung Putra (L)"}{" "}
                  • Kapasitas {selectedGedung.kapasitas_kamar} Kamar
                </span>
                <h3 className="fw-bold mb-1">
                  Gedung {selectedGedung.kode_gedung}
                </h3>
                <p className="text-muted mb-2">
                  {selectedGedung.alamat || "Deskripsi / lokasi gedung belum diisi."}
                </p>
              </div>

              <div className="text-md-end">
                <div className="small text-muted">Harga / Tarif Hunian</div>
                <div className="fs-4 fw-bold text-primary">
                  Rp {Number(selectedGedung.tarif || 0).toLocaleString("id-ID")}
                </div>
              </div>
            </div>

            <div className="border-top pt-3 mt-2">
              <div className="small fw-semibold mb-2">Fasilitas Kamar di Gedung Ini</div>
              {fasilitasGedungSummary.length > 0 ? (
                <div className="d-flex flex-wrap gap-2">
                  {fasilitasGedungSummary.map((namaFas) => (
                    <span
                      key={namaFas}
                      className="badge bg-primary-subtle text-primary px-3 py-2"
                    >
                      {namaFas}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-muted small">
                  Belum ada fasilitas tercatat untuk kamar di gedung ini.
                </div>
              )}
            </div>
          </div>

          <h5 className="fw-bold mb-3">
            Daftar Seluruh Kamar ({kamarDetailList.length} Kamar)
          </h5>

          {loadingDetail ? (
            <div className="text-muted small">Memuat daftar kamar...</div>
          ) : kamarDetailList.length === 0 ? (
            <div className="alert alert-info">
              Belum ada data kamar pada gedung{" "}
              <strong>{selectedGedung.kode_gedung}</strong>.
            </div>
          ) : (
            <div className="row g-3">
              {kamarDetailList.map((kamar) => {
                const terisi = isKamarTerisi(kamar);
                const penghuniUtama = (kamar.penghuni || [])[0];

                return (
                  <div key={kamar.id_kamar} className="col-md-6 col-lg-4">
                    <div className="card border-0 shadow-sm rounded-4 p-4 h-100 d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <h6 className="fw-bold mb-0">Kamar {kamar.no_kamar}</h6>
                          <span
                            className={`badge ${
                              terisi
                                ? "bg-primary text-white"
                                : "bg-success-subtle text-success"
                            }`}
                          >
                            {terisi ? "TERISI" : "KOSONG"}
                          </span>
                        </div>

                        <div className="small text-muted mb-2">
                          Harga:{" "}
                          <strong className="text-dark">
                            Rp{" "}
                            {Number(
                              kamar.tarif ?? selectedGedung.tarif ?? 0
                            ).toLocaleString("id-ID")}
                          </strong>
                        </div>

                        {terisi && penghuniUtama ? (
                          <div className="small mb-2 p-2 rounded-3 bg-light">
                            <div className="fw-bold text-dark">
                              {penghuniUtama.nama_mahasiswa} ({penghuniUtama.nim})
                            </div>
                            <div className="mt-1">
                              Semester:{" "}
                              <span
                                className={`badge ${
                                  penghuniUtama.melebihi_batas_semester
                                    ? "bg-danger"
                                    : "bg-info text-dark"
                                }`}
                              >
                                Semester {penghuniUtama.semester ?? "-"}
                              </span>
                            </div>
                            {penghuniUtama.melebihi_batas_semester && (
                              <div className="text-danger fw-semibold mt-1">
                                Melebihi batas (Semester 4+ tidak boleh tinggal di asrama)
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="small text-muted mb-2">
                            Pemilik / Penghuni: Belum dipesan (Kosong)
                          </div>
                        )}

                        <div className="small text-muted">
                          Fasilitas:{" "}
                          {kamar.fasilitas && kamar.fasilitas.length > 0
                            ? kamar.fasilitas.map((f) => f.nama_fasilitas).join(", ")
                            : "-"}
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`btn btn-sm mt-3 w-100 ${
                          terisi ? "btn-outline-primary" : "btn-primary"
                        }`}
                        onClick={() => setPopupKamar(kamar)}
                      >
                        {terisi ? "Lihat Data Penghuni & Status" : "Lihat Status Kosong"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* POP-UP MODAL STATUS KAMAR (KOSONG / TERISI + DATA DIRI PENGHUNI + SEMESTER) */}
      <AnimatePresence>
        {popupKamar && (
          <motion.div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "rgba(7, 25, 55, 0.55)", zIndex: 1050 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPopupKamar(null)}
          >
            <motion.div
              className="bg-white rounded-4 shadow-lg p-4 w-100"
              style={{ maxWidth: "520px", maxHeight: "90vh", overflowY: "auto" }}
              initial={{ opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Kamar {popupKamar.no_kamar}</h5>
                <span
                  className={`badge ${
                    isKamarTerisi(popupKamar)
                      ? "bg-primary text-white"
                      : "bg-success-subtle text-success"
                  }`}
                >
                  {isKamarTerisi(popupKamar) ? "TERISI" : "KOSONG"}
                </span>
              </div>

              <div className="bg-light rounded-3 p-3 mb-3 small">
                <div>
                  <strong>Gedung:</strong> {selectedGedung?.kode_gedung}
                </div>
                <div className="mt-1">
                  <strong>Harga:</strong> Rp{" "}
                  {Number(
                    popupKamar.tarif ?? selectedGedung?.tarif ?? 0
                  ).toLocaleString("id-ID")}
                </div>
                <div className="mt-1">
                  <strong>Status Kamar:</strong>{" "}
                  {isKamarTerisi(popupKamar) ? "Sudah Terisi" : "Kosong (Tersedia)"}
                </div>
              </div>

              {/* Data Diri Penghuni Jika Terisi */}
              {isKamarTerisi(popupKamar) && popupKamar.penghuni?.length > 0 ? (
                <div className="mb-3">
                  <div className="small fw-bold mb-2">Data Diri Penghuni Kamar</div>
                  {popupKamar.penghuni.map((p) => (
                    <div
                      key={p.id_pemesanan}
                      className="border rounded-3 p-3 small mb-2"
                    >
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold fs-6 text-dark">
                          {p.nama_mahasiswa}
                        </span>
                        <span
                          className={`badge ${
                            p.melebihi_batas_semester
                              ? "bg-danger"
                              : "bg-primary-subtle text-primary"
                          }`}
                        >
                          Semester {p.semester ?? "-"}
                        </span>
                      </div>

                      {p.melebihi_batas_semester && (
                        <div className="alert alert-danger py-2 px-3 small mb-2">
                          <strong>Peringatan Kebijakan Asrama:</strong> Mahasiswa ini
                          sudah berada di <strong>Semester {p.semester}</strong>{" "}
                          (Semester 4 ke atas tidak diperbolehkan tinggal di asrama).
                        </div>
                      )}

                      <div><strong>NIM:</strong> {p.nim}</div>
                      <div><strong>Tahun Masuk:</strong> {p.tahun_masuk || "-"}</div>
                      <div>
                        <strong>Jenis Kelamin:</strong>{" "}
                        {p.jenis_kelamin === "P" ? "Perempuan" : "Laki-laki"}
                      </div>
                      <div>
                        <strong>Tanggal Lahir:</strong>{" "}
                        {formatTanggal(p.tanggal_lahir)}
                      </div>
                      <div><strong>Email:</strong> {p.email_mahasiswa || "-"}</div>
                      <div><strong>No. HP:</strong> {p.no_hp_mahasiswa || "-"}</div>
                      <div><strong>Alamat:</strong> {p.alamat_mahasiswa || "-"}</div>
                      <div>
                        <strong>Wali:</strong> {p.nama_wali || "-"} (
                        {p.no_hp_wali || "-"})
                      </div>
                      <div className="mt-1 pt-2 border-top">
                        <strong>Periode Hunian:</strong>{" "}
                        {formatTanggal(p.tanggal_mulai)} s/d{" "}
                        {formatTanggal(p.tanggal_selesai)} ({p.status_pemesanan})
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="alert alert-success py-2 small mb-3">
                  Kamar ini saat ini <strong>KOSONG</strong> dan siap dipesan oleh
                  mahasiswa.
                </div>
              )}

              <div className="mb-4">
                <div className="small fw-semibold mb-2">Fasilitas Kamar</div>
                {popupKamar.fasilitas && popupKamar.fasilitas.length > 0 ? (
                  <div className="d-flex flex-wrap gap-2">
                    {popupKamar.fasilitas.map((f) => (
                      <span
                        key={f.id_fasilitas}
                        className="badge bg-primary-subtle text-primary"
                      >
                        {f.nama_fasilitas} • {f.status_kondisi}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-muted small">Tidak ada data fasilitas.</div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={() => setPopupKamar(null)}
              >
                Tutup
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default Kamar;