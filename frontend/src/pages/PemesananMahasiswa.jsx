import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import "./PemesananMahasiswa.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const FASILITAS_API = "http://localhost:3000/api/fasilitas";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";

function PemesananMahasiswa() {
  const navigate = useNavigate();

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
  const [gedungList, setGedungList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [fasilitasList, setFasilitasList] = useState([]);
  const [riwayatPemesanan, setRiwayatPemesanan] = useState([]);

  const [selectedGedungId, setSelectedGedungId] = useState("");
  const [selectedKamarId, setSelectedKamarId] = useState("");
  const [tanggalMulai, setTanggalMulai] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [tanggalSelesai, setTanggalSelesai] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });
  const [batasWaktuBayar, setBatasWaktuBayar] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    []
  );

  const getGedungId = (g) => String(g?.id_gedung ?? g?.id ?? "");
  const getKamarId = (k) => String(k?.id_kamar ?? k?.id ?? "");
  const getTarif = (obj, fallback = null) =>
    Number(
      obj?.tarif ??
        obj?.tarif_kamar ??
        obj?.harga_bulanan ??
        fallback?.tarif ??
        fallback?.tarif_kamar ??
        fallback?.harga_bulanan ??
        0
    );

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

  const normalizeGender = (raw) => {
    if (!raw) return null;
    const val = String(raw).trim().toUpperCase();
    if (
      val === "L" ||
      val === "LAKI-LAKI" ||
      val === "LAKI" ||
      val === "PRIA" ||
      val === "PUTRA"
    ) {
      return "L";
    }
    if (
      val === "P" ||
      val === "PEREMPUAN" ||
      val === "WANITA" ||
      val === "PUTRI"
    ) {
      return "P";
    }
    return null;
  };

  const resolveGenderFromObj = (m) => {
    if (!m || typeof m !== "object") return null;
    const candidates = [
      m.jenis_kelamin,
      m.jenisKelamin,
      m.gender,
      m.jk,
      m.user?.jenis_kelamin,
      m.mahasiswa?.jenis_kelamin,
    ];
    for (const c of candidates) {
      const g = normalizeGender(c);
      if (g) return g;
    }
    return null;
  };

  const resolveRawTahunMasuk = (m) => {
    if (!m || typeof m !== "object") return null;
    const candidates = [
      m.tahun_masuk,
      m.tahunMasuk,
      m.tahun_angkatan,
      m.angkatan,
      m.user?.tahun_masuk,
      m.mahasiswa?.tahun_masuk,
    ];
    for (const val of candidates) {
      if (val !== null && val !== undefined) {
        const str = String(val).trim();
        if (str && !str.startsWith("0000")) return str;
      }
    }
    return null;
  };

  const resolveTahunMasuk = (m) => {
    const raw = resolveRawTahunMasuk(m);
    if (!raw) return null;

    if (/^\d{4}$/.test(raw)) {
      const thn = Number(raw);
      if (thn >= 1900 && thn <= 2100) return thn;
    }

    const match = raw.match(/^(\d{4})[-/]/);
    if (match) {
      const thn = Number(match[1]);
      if (thn >= 1900 && thn <= 2100) return thn;
    }

    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      const thn = d.getFullYear();
      if (thn >= 1900 && thn <= 2100) return thn;
    }

    return null;
  };

  // 1 semester = 6 bulan
  const hitungSemester = (m) => {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const raw = resolveRawTahunMasuk(m);

    if (raw) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) {
        const selisihBulan = Math.max(
          1,
          curY * 12 + curM - (d.getFullYear() * 12 + (d.getMonth() + 1)) + 1
        );
        return Math.ceil(selisihBulan / 6);
      }
    }

    const thn = resolveTahunMasuk(m);
    if (!thn) return null;
    const selisihBulan = (curY - thn) * 12 + curM;
    return Math.max(1, Math.ceil(selisihBulan / 6));
  };

  const genderMhs = resolveGenderFromObj(profilMhs);
  const tahunMasukMhs = resolveTahunMasuk(profilMhs);
  const semesterMhs = hitungSemester(profilMhs);

  const isSemesterBelumTerisi = semesterMhs === null;
  const isTerblokirSemester = semesterMhs !== null && semesterMhs >= 5;
  const bisaPesan =
    Boolean(genderMhs) && !isSemesterBelumTerisi && !isTerblokirSemester;

  const gedungSesuaiGender = gedungList.filter((g) => {
    const katGedung = normalizeGender(
      g.kategori_gedung ?? g.kategori ?? g.jenis_kelamin ?? g.gender
    );
    if (!genderMhs) return false;
    return katGedung === genderMhs;
  });

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resG, resK, resF, resP, resAllM] = await Promise.all([
        fetch(GEDUNG_API, { headers }),
        fetch(KAMAR_API, { headers }),
        fetch(FASILITAS_API, { headers }),
        fetch(PEMESANAN_API, { headers }),
        fetch(MAHASISWA_API, { headers }),
      ]);

      const dataG = await resG.json();
      const dataK = await resK.json();
      const dataF = await resF.json();
      const dataP = await resP.json();

      const listG = Array.isArray(dataG) ? dataG : dataG.data || [];
      const listK = Array.isArray(dataK) ? dataK : dataK.data || [];
      const listF = Array.isArray(dataF) ? dataF : dataF.data || [];
      const listP = Array.isArray(dataP) ? dataP : dataP.data || [];

      let currentMhs = { ...getSessionUser() };
      const nimAktif = currentMhs?.nim;
      const emailAktif = currentMhs?.email;

      if (nimAktif) {
        try {
          const resM = await fetch(`${MAHASISWA_API}/${nimAktif}`, { headers });
          if (resM.ok) {
            const dataM = await resM.json();
            const mObj = Array.isArray(dataM)
              ? dataM[0]
              : dataM.data || dataM.mahasiswa || dataM;
            if (mObj && typeof mObj === "object") {
              currentMhs = { ...currentMhs, ...mObj };
            }
          }
        } catch {
          // lanjut ke fallback list mahasiswa
        }
      }

      if (resAllM.ok) {
        const dataAllM = await resAllM.json();
        const rowsM = Array.isArray(dataAllM) ? dataAllM : dataAllM.data || [];
        const matched = rowsM.find(
          (item) =>
            (nimAktif && String(item.nim) === String(nimAktif)) ||
            (emailAktif &&
              String(item.email || "").toLowerCase() ===
                String(emailAktif).toLowerCase())
        );
        if (matched) {
          currentMhs = { ...currentMhs, ...matched };
        }
      }

      setProfilMhs(currentMhs);
      setGedungList(listG);
      setKamarList(listK);
      setFasilitasList(listF);

      const targetNim = currentMhs?.nim || nimAktif;
      const myOrders = targetNim
        ? listP.filter((item) => String(item.nim) === String(targetNim))
        : listP;
      setRiwayatPemesanan(myOrders);

      const jk = resolveGenderFromObj(currentMhs);
      const filteredG = jk
        ? listG.filter((g) => {
            const kat = normalizeGender(
              g.kategori_gedung ?? g.kategori ?? g.jenis_kelamin ?? g.gender
            );
            return kat === jk;
          })
        : [];

      if (filteredG.length > 0) {
        const stillValid = filteredG.some(
          (g) => getGedungId(g) === String(selectedGedungId)
        );
        if (!stillValid) {
          setSelectedGedungId(getGedungId(filteredG[0]));
        }
      } else {
        setSelectedGedungId("");
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pemesanan",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const latestOrder = riwayatPemesanan[0] || null;
  const latestStatus = String(
    latestOrder?.status_pemesanan || latestOrder?.status || ""
  ).toUpperCase();

  const isDibatalkan =
    latestStatus.includes("BATAL") || latestStatus.includes("TOLAK");

  const isMenungguAcc =
    Boolean(latestOrder) &&
    !isDibatalkan &&
    (latestStatus.includes("MENUNGGU") ||
      latestStatus === "PENDING" ||
      latestStatus === "BARU");

  const isSudahDiAcc =
    Boolean(latestOrder) && !isDibatalkan && !isMenungguAcc;

  const kamarPesanan = latestOrder
    ? kamarList.find((k) => getKamarId(k) === String(latestOrder.id_kamar))
    : null;

  const gedungPesanan = kamarPesanan
    ? gedungList.find(
        (g) => getGedungId(g) === String(kamarPesanan.id_gedung)
      )
    : null;

  const fasilitasKamarPesanan = kamarPesanan
    ? fasilitasList.filter(
        (f) => String(f.id_kamar) === getKamarId(kamarPesanan)
      )
    : [];

  const kamarKosongDiGedung = kamarList.filter((k) => {
    const samaGedung = String(k.id_gedung) === String(selectedGedungId);
    const status = String(k.status_kamar || "KOSONG").toUpperCase();
    return samaGedung && status === "KOSONG";
  });

  const selectedGedungObj = gedungSesuaiGender.find(
    (g) => getGedungId(g) === String(selectedGedungId)
  );
  const selectedKamarObj = kamarList.find(
    (k) => getKamarId(k) === String(selectedKamarId)
  );

  const fasilitasKamarTerpilih = fasilitasList.filter(
    (f) => String(f.id_kamar) === String(selectedKamarId)
  );

  const tarifKamar = getTarif(selectedKamarObj, selectedGedungObj);

  const handlePesanKamar = async (e) => {
    e.preventDefault();
    setAlertMsg(null);

    if (!bisaPesan) {
      setAlertMsg({
        type: "danger",
        text: isTerblokirSemester
          ? "Mahasiswa semester 5 ke atas tidak diperbolehkan memesan kamar asrama."
          : "Lengkapi data jenis kelamin dan tahun masuk terlebih dahulu.",
      });
      return;
    }

    if (!selectedKamarId) {
      setAlertMsg({
        type: "danger",
        text: "Silakan pilih kamar yang kosong terlebih dahulu.",
      });
      return;
    }

    if (!batasWaktuBayar) {
      setAlertMsg({
        type: "danger",
        text: "Batas waktu bayar wajib diisi.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const batasDatetime = `${batasWaktuBayar} 23:59:59`;
      const payload = {
        nim: profilMhs.nim,
        id_kamar: Number(selectedKamarId),
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: tanggalSelesai,
        batas_waktu_bayar: batasDatetime,
        status_pemesanan: "TERJADWAL",
      };

      const res = await fetch(PEMESANAN_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mengajukan pemesanan"
        );
      }

      setSelectedKamarId("");
      setAlertMsg({
        type: "success",
        text: "Pengajuan pemesanan berhasil dikirim dan masuk ke daftar ACC admin. Setelah di-ACC, Anda dapat melanjutkan ke pembayaran.",
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat mengajukan pemesanan",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      className="mhs-order-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Berwarna (tanpa badge Portal Hunian AsramaKu + ada tanggal hari ini) */}
      <div className="mhs-page-header mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h3 className="fw-bold mb-1">Pemesanan Kamar Asrama</h3>
            <p className="text-muted-light small mb-0">
              Gedung dikunci sesuai jenis kelamin • 1 semester = 6 bulan •
              Batas layak: semester 1–4
            </p>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            {!genderMhs || isSemesterBelumTerisi ? (
              <span className="badge bg-warning text-dark px-3 py-2 rounded-pill">
                Data Belum Lengkap
              </span>
            ) : isTerblokirSemester ? (
              <span className="badge bg-danger px-3 py-2 rounded-pill">
                Tidak Layak (Semester 5+)
              </span>
            ) : (
              <span className="badge bg-success px-3 py-2 rounded-pill">
                Layak • Semester {semesterMhs} &lt;= 4
              </span>
            )}

            <div className="mhs-date-pill">
              <div className="small opacity-75">Hari Ini</div>
              <div className="fw-semibold small">{todayFormatted}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid Profil 4 Kartu Simetris */}
      <div className="mhs-surface-card p-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="fw-bold mb-0 text-dark">Informasi Data Diri</h6>
          <span className="text-muted small">
            {genderMhs === "P"
              ? "Akses Gedung Putri"
              : genderMhs === "L"
              ? "Akses Gedung Putra"
              : "Kategori Menunggu"}
          </span>
        </div>

        <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3">
          <div className="col">
            <div className="mhs-profile-tile is-navy">
              <div>
                <div className="mhs-tile-label">Nama &amp; NIM</div>
                <div className="mhs-tile-value">
                  {profilMhs?.nama || "Mahasiswa"}
                </div>
              </div>
              <div className="mhs-tile-sub">NIM: {profilMhs?.nim || "-"}</div>
            </div>
          </div>

          <div className="col">
            <div className="mhs-profile-tile">
              <div>
                <div className="mhs-tile-label">Jenis Kelamin</div>
                <div className="mhs-tile-value">
                  {genderMhs === "P"
                    ? "Perempuan (Putri)"
                    : genderMhs === "L"
                    ? "Laki-laki (Putra)"
                    : "Belum tercatat"}
                </div>
              </div>
              <div className="mhs-tile-sub">
                {genderMhs ? `Kode Kategori: ${genderMhs}` : "Belum terdeteksi"}
              </div>
            </div>
          </div>

          <div className="col">
            <div className="mhs-profile-tile is-teal">
              <div>
                <div className="mhs-tile-label">Tahun Masuk</div>
                <div className="mhs-tile-value">
                  {tahunMasukMhs ?? "Belum terisi"}
                </div>
              </div>
              <div className="mhs-tile-sub">Siklus 1 semester = 6 bulan</div>
            </div>
          </div>

          <div className="col">
            <div
              className={`mhs-profile-tile ${
                isTerblokirSemester ? "is-amber" : "is-teal"
              }`}
            >
              <div>
                <div className="mhs-tile-label">Semester Saat Ini</div>
                <div className="mhs-tile-value">
                  {semesterMhs !== null
                    ? `Semester ${semesterMhs}`
                    : "Belum terisi"}
                </div>
              </div>
              <div className="mhs-tile-sub">
                {isTerblokirSemester
                  ? "Batas semester 4 terlewati"
                  : "Memenuhi batas maks. semester 4"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {isTerblokirSemester && (
        <div className="alert alert-danger rounded-4 small mb-4">
          Anda berada di <strong>Semester {semesterMhs}</strong>. Mahasiswa
          semester 5 ke atas tidak dapat mengajukan pemesanan kamar asrama.
        </div>
      )}

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {loading ? (
        <div className="mhs-surface-card p-4 text-muted small">
          Memuat data pemesanan kamar...
        </div>
      ) : isSudahDiAcc ? (
        <div className="mhs-surface-card mhs-approved-room p-4 p-md-5 mb-4">
          <div className="mhs-approved-banner mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <span className="badge bg-white text-success fw-bold mb-2">
                  SUDAH DI-ACC ADMIN
                </span>
                <h4 className="fw-bold mb-1">
                  Kamar {kamarPesanan?.no_kamar || `#${latestOrder.id_kamar}`}{" "}
                  — Gedung {gedungPesanan?.kode_gedung || "-"}
                </h4>
                <div className="small opacity-90">
                  Pengajuan Anda telah disetujui admin. Silakan lanjutkan ke
                  halaman Pembayaran Saya untuk menyelesaikan pembayaran.
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-light btn-sm fw-semibold text-success"
                  onClick={() =>
                    navigate("/mahasiswa/pembayaran", {
                      state: { pemesanan: latestOrder },
                    })
                  }
                >
                  Lanjut ke Pembayaran →
                </button>
                <button
                  type="button"
                  className="btn btn-outline-light btn-sm fw-semibold"
                  onClick={() => navigate("/mahasiswa/pengaduan")}
                >
                  Lapor Fasilitas
                </button>
              </div>
            </div>
          </div>

          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-3 mb-4">
            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Lokasi Gedung</div>
                <div className="mhs-tile-value">
                  Gedung {gedungPesanan?.kode_gedung || "-"}
                </div>
                <div className="mhs-tile-sub">
                  Kategori:{" "}
                  {gedungPesanan?.kategori_gedung === "P"
                    ? "Putri (P)"
                    : "Putra (L)"}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Nomor &amp; Status Kamar</div>
                <div className="mhs-tile-value">
                  Kamar {kamarPesanan?.no_kamar || `#${latestOrder.id_kamar}`}
                </div>
                <div className="mhs-tile-sub">
                  Kondisi Kamar: {kamarPesanan?.status_kamar || "TERISI"}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Periode Hunian</div>
                <div className="mhs-tile-value fs-6">
                  {formatTanggalIndo(latestOrder.tanggal_mulai)}
                </div>
                <div className="mhs-tile-sub">
                  s/d {formatTanggalIndo(latestOrder.tanggal_selesai)}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Tarif Periode</div>
                <div className="mhs-tile-value text-primary">
                  {formatRupiah(
                    latestOrder.total_bayar ??
                      getTarif(kamarPesanan, gedungPesanan)
                  )}
                </div>
                <div className="mhs-tile-sub">Status: {latestStatus}</div>
              </div>
            </div>
          </div>

          <div className="mhs-spec-box mhs-approved-facilities">
            <div className="mhs-tile-label mb-2">
              Isi &amp; Fasilitas Kamar
            </div>
            {fasilitasKamarPesanan.length > 0 ? (
              <div className="d-flex flex-wrap gap-2">
                {fasilitasKamarPesanan.map((f) => (
                  <span key={f.id_fasilitas} className="mhs-facility-chip">
                    <span>{f.nama_fasilitas}</span>
                    <span className="badge bg-success-subtle text-success">
                      {f.kondisi || "BAIK"}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-muted small mb-0">
                Fasilitas mengikuti perlengkapan kamar &amp; gedung asrama yang
                terdaftar. Jika menemukan kerusakan pada bagian tertentu di
                kamar, gunakan menu <strong>Pengaduan Fasilitas</strong>.
              </p>
            )}
          </div>
        </div>
      ) : isMenungguAcc ? (
        <div className="mhs-surface-card p-4 p-md-5 mb-4">
          <div className="mhs-pending-banner mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <span className="badge bg-white text-dark fw-bold mb-2">
                  MENUNGGU ACC ADMIN
                </span>
                <h4 className="fw-bold mb-1">
                  Pengajuan Kamar Sedang Menunggu Persetujuan Admin
                </h4>
                <div className="small opacity-90">
                  Pengajuan Anda sudah masuk ke sistem admin. Pembayaran dapat
                  dilakukan setelah pemesanan di-ACC oleh admin.
                </div>
              </div>

              <button
                type="button"
                className="btn btn-light btn-sm fw-semibold text-dark"
                onClick={() => navigate("/mahasiswa/pembayaran")}
              >
                Cek Pembayaran Saya
              </button>
            </div>
          </div>

          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-3">
            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Gedung &amp; Kamar</div>
                <div className="mhs-tile-value fs-6">
                  Gedung {gedungPesanan?.kode_gedung || "-"} • Kamar{" "}
                  {kamarPesanan?.no_kamar || `#${latestOrder.id_kamar}`}
                </div>
                <div className="mhs-tile-sub">Kamar yang diajukan</div>
              </div>
            </div>

            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Periode Diajukan</div>
                <div className="mhs-tile-value fs-6">
                  {formatTanggalIndo(latestOrder.tanggal_mulai)}
                </div>
                <div className="mhs-tile-sub">
                  s/d {formatTanggalIndo(latestOrder.tanggal_selesai)}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Nominal Tagihan</div>
                <div className="mhs-tile-value text-primary">
                  {formatRupiah(
                    latestOrder.total_bayar ??
                      getTarif(kamarPesanan, gedungPesanan)
                  )}
                </div>
                <div className="mhs-tile-sub">Per siklus 6 bulan</div>
              </div>
            </div>

            <div className="col">
              <div className="mhs-spec-box">
                <div className="mhs-tile-label">Status Pemesanan</div>
                <div className="mhs-tile-value text-warning fs-6">
                  MENUNGGU ACC
                </div>
                <div className="mhs-tile-sub">Status DB: {latestStatus}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="row g-4 align-items-start">
          <div className="col-lg-7">
            <div className="mhs-surface-card p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0">
                  1. Pilih Gedung{" "}
                  {genderMhs === "P"
                    ? "Putri"
                    : genderMhs === "L"
                    ? "Putra"
                    : ""}{" "}
                  &amp; Kamar Kosong
                </h6>
                <span className="badge bg-primary-subtle text-primary">
                  {kamarKosongDiGedung.length} Kamar Kosong
                </span>
              </div>

              {!genderMhs ? (
                <div className="alert alert-warning rounded-3 small mb-0">
                  Jenis kelamin mahasiswa belum tercatat sehingga daftar gedung
                  belum dapat ditampilkan.
                </div>
              ) : gedungSesuaiGender.length === 0 ? (
                <div className="alert alert-info rounded-3 small mb-0">
                  Belum ada gedung {genderMhs === "P" ? "Putri" : "Putra"} yang
                  tersedia.
                </div>
              ) : (
                <>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Gedung{" "}
                      {genderMhs === "P" ? "Khusus Putri" : "Khusus Putra"}
                    </label>
                    <select
                      className="form-select rounded-3"
                      value={selectedGedungId}
                      onChange={(e) => {
                        setSelectedGedungId(e.target.value);
                        setSelectedKamarId("");
                      }}
                    >
                      {gedungSesuaiGender.map((g) => {
                        const gid = getGedungId(g);
                        return (
                          <option key={gid} value={gid}>
                            Gedung {g.kode_gedung} (
                            {genderMhs === "P" ? "Putri" : "Putra"}) —{" "}
                            {formatRupiah(getTarif(g))}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {kamarKosongDiGedung.length === 0 ? (
                    <div className="alert alert-warning rounded-3 small mb-0">
                      Tidak ada kamar kosong di gedung ini.
                    </div>
                  ) : (
                    <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 g-2">
                      {kamarKosongDiGedung.map((km) => {
                        const kid = getKamarId(km);
                        const aktifDipilih = String(selectedKamarId) === kid;
                        const harga = getTarif(km, selectedGedungObj);
                        return (
                          <div key={kid} className="col">
                            <button
                              type="button"
                              className={`mhs-room-card ${
                                aktifDipilih ? "is-selected" : ""
                              }`}
                              onClick={() => setSelectedKamarId(kid)}
                            >
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <span className="fw-bold text-dark">
                                  Kamar {km.no_kamar}
                                </span>
                                <span className="badge bg-success-subtle text-success rounded-pill">
                                  KOSONG
                                </span>
                              </div>
                              <div className="small fw-bold text-primary">
                                {formatRupiah(harga)}
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="col-lg-5">
            <div className="mhs-surface-card p-4">
              <h6 className="fw-bold mb-3">2. Detail Pilihan &amp; Ajukan</h6>

              {selectedKamarObj ? (
                <div className="mhs-spec-box mb-3">
                  <div className="fw-bold text-dark">
                    Kamar {selectedKamarObj.no_kamar} • Gedung{" "}
                    {selectedGedungObj?.kode_gedung}
                  </div>
                  <div className="small text-primary fw-bold mt-1">
                    Tarif: {formatRupiah(tarifKamar)}
                  </div>

                  <div className="mt-2">
                    <div className="mhs-tile-label mb-1">Fasilitas Kamar</div>
                    {fasilitasKamarTerpilih.length > 0 ? (
                      <div className="d-flex flex-wrap gap-1">
                        {fasilitasKamarTerpilih.map((f) => (
                          <span
                            key={f.id_fasilitas}
                            className="mhs-facility-chip py-1 px-2"
                          >
                            {f.nama_fasilitas}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-muted small">
                        Fasilitas standar sesuai ketentuan gedung
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mhs-spec-box mb-3 text-muted small">
                  Klik salah satu kamar kosong di sebelah kiri untuk memilih
                  kamar.
                </div>
              )}

              <form onSubmit={handlePesanKamar}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    className="form-control rounded-3"
                    value={tanggalMulai}
                    onChange={(e) => setTanggalMulai(e.target.value)}
                    disabled={!bisaPesan}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    className="form-control rounded-3"
                    value={tanggalSelesai}
                    onChange={(e) => setTanggalSelesai(e.target.value)}
                    disabled={!bisaPesan}
                    required
                  />
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-semibold">
                    Batas Waktu Bayar
                  </label>
                  <input
                    type="date"
                    className="form-control rounded-3"
                    value={batasWaktuBayar}
                    onChange={(e) => setBatasWaktuBayar(e.target.value)}
                    disabled={!bisaPesan}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100 py-2 fw-semibold rounded-3"
                  disabled={submitting || !bisaPesan || !selectedKamarId}
                >
                  {submitting
                    ? "Mengajukan..."
                    : !bisaPesan
                    ? "Belum Memenuhi Syarat Pesan"
                    : "Ajukan Pemesanan"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default PemesananMahasiswa;