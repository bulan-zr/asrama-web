import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const PENGADUAN_API = "http://localhost:3000/api/pengaduan";

function DashboardMahasiswa() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token");

  const getSessionUser = () => {
    try {
      const s = sessionStorage.getItem("user");
      if (s) return JSON.parse(s);
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  };

  const sessionUser = getSessionUser();

  const [profilMhs, setProfilMhs] = useState(sessionUser);
  const [pemesananList, setPemesananList] = useState([]);
  const [pembayaranList, setPembayaranList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [gedungList, setGedungList] = useState([]);
  const [fasilitasList, setFasilitasList] = useState([]);
  const [pengaduanList, setPengaduanList] = useState([]);
  const [loading, setLoading] = useState(true);

  const formatTanggalIndo = (raw) => {
    if (!raw) return "-";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatRupiah = (val) =>
    `Rp ${Number(val || 0).toLocaleString("id-ID")}`;

  // 1 semester = 6 bulan
  const hitungSemester = (m) => {
    const raw = m?.tahun_masuk ?? m?.angkatan ?? null;
    if (!raw) return null;
    const str = String(raw).trim();
    if (!str || str.startsWith("0000")) return null;

    const now = new Date();
    const curBulan = now.getFullYear() * 12 + (now.getMonth() + 1);

    const d = new Date(str);
    if (!Number.isNaN(d.getTime())) {
      const masukBulan = d.getFullYear() * 12 + (d.getMonth() + 1);
      return Math.max(1, Math.ceil((curBulan - masukBulan + 1) / 6));
    }

    const match = str.match(/^(\d{5})/);
    if (match) {
      const thn = Number(match[1]);
      return Math.max(1, Math.ceil((curBulan - thn * 12) / 6));
    }
    return null;
  };

  const fetchDashboard = async () => {
    setLoading(true);
    const token = getToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    try {
      const [resMhs, resOrd, resPay, resKam, resGed, resFas, resRep] =
        await Promise.all([
          fetch(MAHASISWA_API, { headers }),
          fetch(PEMESANAN_API, { headers }),
          fetch(PEMBAYARAN_API, { headers }),
          fetch(KAMAR_API, { headers }),
          fetch(GEDUNG_API, { headers }),
          fetch(FASILITAS_API, { headers }),
          fetch(PENGADUAN_API, { headers }),
        ]);

      let currentMhs = { ...getSessionUser() };
      if (resMhs.ok) {
        const dMhs = await resMhs.json();
        const rowsMhs = Array.isArray(dMhs) ? dMhs : dMhs.data || [];
        const matched = rowsMhs.find(
          (item) =>
            (currentMhs.nim && String(item.nim) === String(currentMhs.nim)) ||
            (currentMhs.email &&
              String(item.email || "").toLowerCase() ===
                String(currentMhs.email).toLowerCase())
        );
        if (matched) currentMhs = { ...currentMhs, ...matched };
      }

      const dOrd = resOrd.ok ? await resOrd.json() : [];
      const dPay = resPay.ok ? await resPay.json() : [];
      const dKam = resKam.ok ? await resKam.json() : [];
      const dGed = resGed.ok ? await resGed.json() : [];
      const dFas = resFas.ok ? await resFas.json() : [];
      const dRep = resRep.ok ? await resRep.json() : [];

      const allOrd = Array.isArray(dOrd) ? dOrd : dOrd.data || [];
      const allPay = Array.isArray(dPay) ? dPay : dPay.data || [];
      const allKam = Array.isArray(dKam) ? dKam : dKam.data || [];
      const allGed = Array.isArray(dGed) ? dGed : dGed.data || [];
      const allFas = Array.isArray(dFas) ? dFas : dFas.data || [];
      const allRep = Array.isArray(dRep) ? dRep : dRep.data || [];

      const nimTarget = currentMhs.nim;
      const myOrders = nimTarget
        ? allOrd.filter((o) => String(o.nim) === String(nimTarget))
        : allOrd;

      const myOrderIds = new Set(
        myOrders.map((o) => String(o.id_pemesanan ?? o.id))
      );

      const myPayments = allPay.filter(
        (p) =>
          (nimTarget && String(p.nim) === String(nimTarget)) ||
          myOrderIds.has(String(p.id_pemesanan))
      );

      const myReports = nimTarget
        ? allRep.filter((r) => String(r.nim) === String(nimTarget))
        : allRep;

      setProfilMhs(currentMhs);
      setPemesananList(myOrders);
      setPembayaranList(myPayments);
      setKamarList(allKam);
      setGedungList(allGed);
      setFasilitasList(allFas);
      setPengaduanList(myReports);
    } catch {
      // biarkan state apa adanya jika gagal fetch
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const genderRaw = String(profilMhs?.jenis_kelamin || "").toUpperCase();
  const labelGender =
    genderRaw === "P"
      ? "Putri (Gedung P)"
      : genderRaw === "L"
      ? "Putra (Gedung L)"
      : "Belum tercatat";

  const semesterMhs = hitungSemester(profilMhs);
  const activeOrder = pemesananList[0] || null;

  const kamarAktif = activeOrder
    ? kamarList.find((k) => String(k.id_kamar) === String(activeOrder.id_kamar))
    : null;

  const gedungAktif = kamarAktif
    ? gedungList.find(
        (g) => String(g.id_gedung) === String(kamarAktif.id_gedung)
      )
    : null;

  const fasilitasKamarAktif = kamarAktif
    ? fasilitasList.filter(
        (f) => String(f.id_kamar) === String(kamarAktif.id_kamar)
      )
    : [];

  // Hitung pengingat siklus bayar 6 bulan (1 semester)
  const infoSiklusBayar = (() => {
    const tagihanTerbaru = pembayaranList[0] || null;

    if (tagihanTerbaru) {
      const tanggalAcuan = new Date(
        tagihanTerbaru.periode_tagihan ||
          activeOrder?.tanggal_mulai ||
          new Date()
      );
      const jatuhTempoBerikutnya = new Date(tanggalAcuan);
      if (!Number.isNaN(jatuhTempoBerikutnya.getTime())) {
        jatuhTempoBerikutnya.setMonth(jatuhTempoBerikutnya.getMonth() + 6);
      }

      return {
        statusTagihan: String(
          tagihanTerbaru.status_pembayaran || "BELUM_BAYAR"
        ).toUpperCase(),
        nominal: Number(
          tagihanTerbaru.nominal ??
            activeOrder?.total_bayar ??
            kamarAktif?.tarif ??
            gedungAktif?.tarif ??
            0
        ),
        periodeTerakhir: formatTanggalIndo(tagihanTerbaru.periode_tagihan),
        siklusBerikutnya: formatTanggalIndo(jatuhTempoBerikutnya),
      };
    }

    if (activeOrder) {
      const mulaiDate = new Date(activeOrder.tanggal_mulai || new Date());
      const akhirSiklus = new Date(activeOrder.tanggal_selesai || mulaiDate);
      if (!activeOrder.tanggal_selesai && !Number.isNaN(mulaiDate.getTime())) {
        akhirSiklus.setMonth(mulaiDate.getMonth() + 6);
      }
      return {
        statusTagihan: "BELUM_ADA_TAGIHAN",
        nominal: Number(
          activeOrder.total_bayar ?? kamarAktif?.tarif ?? gedungAktif?.tarif ?? 0
        ),
        periodeTerakhir: formatTanggalIndo(mulaiDate),
        siklusBerikutnya: formatTanggalIndo(akhirSiklus),
      };
    }

    return null;
  })();

  const pengaduanAktifCount = pengaduanList.filter((r) => {
    const st = String(r.status_pengaduan || "").toUpperCase();
    return st === "MENUNGGU" || st === "DIPROSES";
  }).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Hero Banner */}
      <div
        className="rounded-4 p-4 p-md-5 text-white shadow-sm mb-4 text-center"
        style={{
          background: "linear-gradient(135deg, #0b5ed7 0%, #084298 100%)",
        }}
      >
        <div className="text-uppercase small fw-semibold opacity-75 mb-1">
          Portal Mahasiswa AsramaKu
        </div>
        <h2 className="fw-bold mb-2">
          Halo, {profilMhs?.nama || "Mahasiswa"}!
        </h2>
        <div className="small opacity-90">
          Kategori Hunian Anda: <strong>{labelGender}</strong>
          {semesterMhs !== null && (
            <>
              {" "}
              • <strong>Semester {semesterMhs}</strong> (1 semester = 6 bulan)
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card border-0 shadow-sm rounded-4 p-4 text-muted small">
          Memuat informasi hunian dan pengingat pembayaran...
        </div>
      ) : activeOrder ? (
        <>
          {/* Kartu Hunian Aktif & Data Kamar */}
          <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="fw-bold mb-0">Kamar Hunian Anda Saat Ini</h5>
              <Link
                to="/mahasiswa/pemesanan"
                className="btn btn-sm btn-outline-primary"
              >
                Lihat Detail Pemesanan
              </Link>
            </div>

            <div className="row g-3 text-center border-top border-bottom py-3 mb-3">
              <div className="col-6 col-md-3">
                <div className="text-muted small">Gedung</div>
                <div className="fw-bold fs-5">
                  {gedungAktif?.kode_gedung || "-"}
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="text-muted small">No. Kamar</div>
                <div className="fw-bold fs-5">
                  {kamarAktif?.no_kamar || `#${activeOrder.id_kamar}`}
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="text-muted small">Status Pemesanan</div>
                <div className="mt-1">
                  <span className="badge bg-primary px-3 py-2">
                    {String(
                      activeOrder.status_pemesanan || "TERJADWAL"
                    ).toUpperCase()}
                  </span>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="text-muted small">Periode Hunian</div>
                <div className="fw-semibold small mt-1">
                  {formatTanggalIndo(activeOrder.tanggal_mulai)} s/d{" "}
                  {formatTanggalIndo(activeOrder.tanggal_selesai)}
                </div>
              </div>
            </div>

            {/* Info Detail Kamar & Fasilitas */}
            <div className="row g-3 small">
              <div className="col-md-6">
                <div className="bg-light rounded-3 p-3 h-100">
                  <div className="fw-semibold text-dark mb-1">
                    Informasi Kamar
                  </div>
                  <div className="text-muted">
                    Tarif per Periode (6 Bulan):{" "}
                    <strong className="text-primary">
                      {formatRupiah(
                        activeOrder.total_bayar ??
                          kamarAktif?.tarif ??
                          gedungAktif?.tarif
                      )}
                    </strong>
                  </div>
                  <div className="text-muted mt-1">
                    Status Kamar:{" "}
                    <strong>{kamarAktif?.status_kamar || "TERISI"}</strong>
                  </div>
                </div>
              </div>

              <div className="col-md-6">
                <div className="bg-light rounded-3 p-3 h-100">
                  <div className="fw-semibold text-dark mb-1">
                    Fasilitas Kamar
                  </div>
                  {fasilitasKamarAktif.length > 0 ? (
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {fasilitasKamarAktif.map((f) => (
                        <span
                          key={f.id_fasilitas}
                          className="badge bg-white text-dark border"
                        >
                          {f.nama_fasilitas} ({f.kondisi || "BAIK"})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-muted">
                      Fasilitas standar sesuai ketentuan gedung asrama.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Pengingat Pembayaran 6 Bulan & Pintasan */}
          <div className="row g-4">
            <div className="col-lg-7">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold mb-0">
                    Pengingat Pembayaran Siklus (6 Bulan / 1 Semester)
                  </h6>
                  <span className="badge bg-warning-subtle text-warning-emphasis">
                    Siklus 6 Bulan
                  </span>
                </div>

                {infoSiklusBayar && (
                  <div className="small">
                    <p className="text-muted mb-3">
                      Pembayaran asrama berlaku per siklus 6 bulan (1
                      semester). Pantau status tagihan dan jadwal perpanjangan
                      siklus berikutnya agar tidak terlambat.
                    </p>

                    <div className="bg-light rounded-3 p-3 mb-3">
                      <div className="d-flex justify-content-between mb-1">
                        <span className="text-muted">
                          Periode Tagihan Acuan:
                        </span>
                        <strong>{infoSiklusBayar.periodeTerakhir}</strong>
                      </div>
                      <div className="d-flex justify-content-between mb-1">
                        <span className="text-muted">
                          Jadwal Siklus Berikutnya (+6 Bln):
                        </span>
                        <strong className="text-primary">
                          {infoSiklusBayar.siklusBerikutnya}
                        </strong>
                      </div>
                      <div className="d-flex justify-content-between mb-1">
                        <span className="text-muted">Nominal Siklus:</span>
                        <strong>{formatRupiah(infoSiklusBayar.nominal)}</strong>
                      </div>
                      <div className="d-flex justify-content-between">
                        <span className="text-muted">Status Pembayaran:</span>
                        <span className="badge bg-primary-subtle text-primary">
                          {infoSiklusBayar.statusTagihan}
                        </span>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                      <Link
                        to="/mahasiswa/pembayaran"
                        className="btn btn-primary btn-sm"
                      >
                        Buka Pembayaran Saya
                      </Link>
                      <Link
                        to="/mahasiswa/pengaduan"
                        className="btn btn-outline-secondary btn-sm"
                      >
                        Lapor Kerusakan Fasilitas
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-5">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h6 className="fw-bold mb-3">Ringkasan Aktivitas Anda</h6>
                <div className="d-flex flex-column gap-3 small">
                  <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                    <span className="text-muted">Total Riwayat Tagihan</span>
                    <span className="fw-bold fs-6">
                      {pembayaranList.length}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                    <span className="text-muted">Pengaduan Sedang Diproses</span>
                    <span className="fw-bold fs-6 text-warning-emphasis">
                      {pengaduanAktifCount}
                    </span>
                  </div>
                  <div className="text-muted">
                    Ketentuan hunian: 1 semester = 6 bulan, maksimal hingga
                    semester 4.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Jika Mahasiswa Belum Memiliki Pemesanan */
        <div className="card border-0 shadow-sm rounded-4 p-4 p-md-5">
          <div className="row align-items-center g-4">
            <div className="col-lg-8">
              <span className="badge bg-primary-subtle text-primary mb-2">
                Belum Ada Hunian Aktif
              </span>
              <h5 className="fw-bold mb-2">
                Anda Belum Melakukan Pemesanan Kamar
              </h5>
              <p className="text-muted small mb-3">
                Silakan pilih gedung sesuai kategori hunian Anda (
                <strong>{labelGender}</strong>) dan tentukan kamar kosong yang
                tersedia. Satu siklus hunian berlaku per 6 bulan (1 semester),
                dengan ketentuan mahasiswa semester 5 ke atas tidak diperbolehkan
                menghuni asrama.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <Link to="/mahasiswa/pemesanan" className="btn btn-primary">
                  Pilih Kamar & Pesan Sekarang
                </Link>
                <Link
                  to="/mahasiswa/pembayaran"
                  className="btn btn-outline-secondary"
                >
                  Cek Info Pembayaran
                </Link>
              </div>
            </div>

            <div className="col-lg-4">
              <div className="bg-light rounded-4 p-3 small">
                <div className="fw-bold mb-2">Informasi Penting</div>
                <ul className="mb-0 ps-3 text-muted">
                  <li className="mb-1">
                    Gedung terkunci sesuai jenis kelamin (Putra / Putra-L,
                    Putri / P).
                  </li>
                  <li className="mb-1">1 semester dihitung 6 bulan.</li>
                  <li>Batas maksimal hunian hingga semester 3.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default DashboardMahasiswa;