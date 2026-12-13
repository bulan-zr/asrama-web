import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import "./DashboardAdmin.css";

const GEDUNG_API = "http://localhost:3000/api/gedung";
const KAMAR_API = "http://localhost:3000/api/kamar";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";
const PENGADUAN_API = "http://localhost:3000/api/pengaduan";
const ADMIN_API = "http://localhost:3000/api/admin";
const PETUGAS_API = "http://localhost:3000/api/petugas";

function DashboardAdmin() {
  const getToken = () =>
    sessionStorage.getItem("token") || localStorage.getItem("token");

  const currentUser = useMemo(() => {
    try {
      const s = sessionStorage.getItem("user");
      if (s) return JSON.parse(s);
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const [now, setNow] = useState(() => new Date());
  const [gedungList, setGedungList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [pemesananList, setPemesananList] = useState([]);
  const [pembayaranList, setPembayaranList] = useState([]);
  const [pengaduanList, setPengaduanList] = useState([]);
  const [adminList, setAdminList] = useState([]);
  const [petugasList, setPetugasList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

      try {
        const [resG, resK, resPms, resPby, resPgd, resAdm, resPtg] =
          await Promise.all([
            fetch(GEDUNG_API, { headers }).catch(() => null),
            fetch(KAMAR_API, { headers }).catch(() => null),
            fetch(PEMESANAN_API, { headers }).catch(() => null),
            fetch(PEMBAYARAN_API, { headers }).catch(() => null),
            fetch(PENGADUAN_API, { headers }).catch(() => null),
            fetch(ADMIN_API, { headers }).catch(() => null),
            fetch(PETUGAS_API, { headers }).catch(() => null),
          ]);

        const parseList = async (r) => {
          if (!r || !r.ok) return [];
          const d = await r.json();
          return Array.isArray(d) ? d : d.data || [];
        };

        setGedungList(await parseList(resG));
        setKamarList(await parseList(resK));
        setPemesananList(await parseList(resPms));
        setPembayaranList(await parseList(resPby));
        setPengaduanList(await parseList(resPgd));
        setAdminList(await parseList(resAdm));
        setPetugasList(await parseList(resPtg));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const jabatan = String(currentUser?.jabatan_admin || "").toUpperCase();
  const isSuperAdmin = jabatan === "SUPER_ADMIN";

  const hariTanggalStr = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const jamMenitStr = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // =========================================================================
  // JIKA SUPER / MASTER ADMIN
  // =========================================================================
  if (isSuperAdmin) {
    const totalAdminAktif = adminList.filter(
      (a) => String(a.status_admin || "AKTIF").toUpperCase() === "AKTIF"
    ).length;
    const totalPetugasAktif = petugasList.filter(
      (p) => String(p.status_petugas || "TERSEDIA").toUpperCase() !== "NONAKTIF"
    ).length;
    const gedungKosong = gedungList.filter(
      (g) => g.id_admin === null || g.id_admin === undefined || g.id_admin === ""
    );

    return (
      <motion.div
        className="adm-dash-page"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="adm-dash-hero mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <span className="badge bg-white text-primary fw-bold mb-2">
                SUPER ADMIN • MASTER KONTROL
              </span>
              <h3 className="fw-bold mb-1">
                Selamat Datang, {currentUser?.nama || "Super Admin"}
              </h3>
              <p className="adm-dash-sub small mb-0">
                Pusat kontrol akun admin, petugas, dan penugasan gedung
                asrama.
              </p>
            </div>

            <div className="adm-dash-datebox">
              <div className="fw-bold small">{hariTanggalStr}</div>
              <div className="small opacity-75">Pukul {jamMenitStr} WIB</div>
            </div>
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-sm-6 col-xl-3">
            <div className="adm-stat-card">
              <div className="text-muted small fw-semibold">Admin Aktif</div>
              <div className="fs-3 fw-bold text-primary mt-1">
                {loading ? "..." : totalAdminAktif}
              </div>
              <div className="text-muted small">Dari {adminList.length} akun</div>
            </div>
          </div>

          <div className="col-sm-6 col-xl-3">
            <div className="adm-stat-card is-teal">
              <div className="text-muted small fw-semibold">Petugas Aktif</div>
              <div className="fs-3 fw-bold text-success mt-1">
                {loading ? "..." : totalPetugasAktif}
              </div>
              <div className="text-muted small">
                Dari {petugasList.length} petugas
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-xl-3">
            <div className="adm-stat-card is-amber">
              <div className="text-muted small fw-semibold">
                Gedung Belum Ber-Admin
              </div>
              <div className="fs-3 fw-bold text-warning-emphasis mt-1">
                {loading ? "..." : gedungKosong.length}
              </div>
              <div className="text-muted small">
                Dari {gedungList.length} total gedung
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-xl-3">
            <div className="adm-stat-card is-rose">
              <div className="text-muted small fw-semibold">
                Akses Pengaturan
              </div>
              <div className="fs-6 fw-bold text-dark mt-2 mb-2">
                Kelola Akun &amp; Gedung
              </div>
              <Link
                to="/admin/kelola-admin"
                className="btn btn-sm btn-primary rounded-3"
              >
                Buka Kelola Admin →
              </Link>
            </div>
          </div>
        </div>

        <div className="adm-dash-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h6 className="fw-bold mb-0">
              Ringkasan Status Gedung &amp; Penugasan
            </h6>
            <Link
              to="/admin/kelola-admin"
              className="btn btn-sm btn-outline-primary rounded-3"
            >
              Atur Penugasan
            </Link>
          </div>

          {loading ? (
            <div className="text-muted small">Memuat ringkasan...</div>
          ) : gedungList.length === 0 ? (
            <div className="text-muted small">Belum ada data gedung.</div>
          ) : (
            <div className="d-flex flex-column gap-2 small">
              {gedungList.slice(0, 5).map((g) => {
                const pemegang = adminList.find(
                  (a) => String(a.id_admin ?? a.id) === String(g.id_admin)
                );
                return (
                  <div
                    key={g.id_gedung}
                    className={`adm-log-item ${
                      !pemegang ? "is-warn" : "is-pay"
                    } d-flex flex-wrap justify-content-between align-items-center gap-2`}
                  >
                    <div>
                      <span className="fw-bold text-dark">
                        Gedung {g.kode_gedung}
                      </span>{" "}
                      <span className="text-muted">
                        ({g.kategori_gedung === "P" ? "Putri" : "Putra"})
                      </span>
                    </div>
                    <div>
                      {pemegang ? (
                        <span className="badge bg-success-subtle text-success">
                          Dipegang: {pemegang.nama}
                        </span>
                      ) : (
                        <span className="badge bg-warning-subtle text-warning-emphasis">
                          Belum memiliki admin
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  // =========================================================================
  // JIKA ADMIN BIASA — HANYA DATA DI GEDUNG YANG DIPEGANG ADMIN INI
  // =========================================================================
  const myAdminId = String(currentUser?.id ?? currentUser?.id_admin ?? "");

  const gedungDipegang = gedungList.filter(
    (g) => String(g.id_admin) === myAdminId
  );

  const myGedungIds = new Set(
    gedungDipegang.map((g) => String(g.id_gedung))
  );

  const gedungById = {};
  gedungList.forEach((g) => {
    gedungById[String(g.id_gedung)] = g;
  });

  // Kamar yang berada di gedung yang dipegang admin ini
  const kamarDiGedungSaya = kamarList.filter((k) =>
    myGedungIds.has(String(k.id_gedung))
  );
  const kamarById = {};
  kamarDiGedungSaya.forEach((k) => {
    kamarById[String(k.id_kamar)] = k;
  });
  const myKamarIds = new Set(
    kamarDiGedungSaya.map((k) => String(k.id_kamar))
  );

  // Pemesanan yang masuk ke gedung yang dipegang admin ini
  const pemesananGedungSaya = pemesananList.filter((p) => {
    if (p.id_kamar && myKamarIds.has(String(p.id_kamar))) return true;
    if (p.id_gedung && myGedungIds.has(String(p.id_gedung))) return true;
    return false;
  });

  const myPemesananIds = new Set(
    pemesananGedungSaya.map((p) => String(p.id_pemesanan ?? p.id))
  );

  // Transaksi / pembayaran terkait pemesanan atau kamar di gedung admin ini
  const pembayaranGedungSaya = pembayaranList.filter((byr) => {
    if (byr.id_pemesanan && myPemesananIds.has(String(byr.id_pemesanan)))
      return true;
    if (byr.id_kamar && myKamarIds.has(String(byr.id_kamar))) return true;
    if (byr.id_gedung && myGedungIds.has(String(byr.id_gedung))) return true;
    return false;
  });

  // Pengaduan di gedung admin ini
  const pengaduanGedungSaya = pengaduanList.filter((pgd) => {
    if (pgd.id_gedung && myGedungIds.has(String(pgd.id_gedung))) return true;
    if (pgd.id_kamar && myKamarIds.has(String(pgd.id_kamar))) return true;
    return false;
  });

  // Susun Log Aktivitas khusus gedung yang dipegang
  const activityLogs = useMemo(() => {
    const logs = [];

    pemesananGedungSaya.forEach((p, idx) => {
      const kmr = kamarById[String(p.id_kamar)];
      const gdg = gedungById[String(kmr?.id_gedung ?? p.id_gedung)];
      logs.push({
        id: `pms-${p.id_pemesanan ?? p.id ?? idx}`,
        jenis: "PEMESANAN",
        badgeClass: "bg-primary-subtle text-primary",
        rowClass: "",
        judul: `Pemesanan Kamar ${kmr?.no_kamar || `#${p.id_kamar}`}`,
        detail: `${p.nama_mahasiswa || p.nim || "Mahasiswa"} • Gedung ${
          gdg?.kode_gedung || "-"
        } • Status: ${p.status_pemesanan || "MENUNGGU"}`,
        waktu: p.tanggal_pesan || p.created_at || "",
      });
    });

    pembayaranGedungSaya.forEach((byr, idx) => {
      const nominal = Number(byr.jumlah_bayar ?? byr.nominal ?? 0);
      logs.push({
        id: `byr-${byr.id_pembayaran ?? byr.id ?? idx}`,
        jenis: "TRANSAKSI",
        badgeClass: "bg-success-subtle text-success",
        rowClass: "is-pay",
        judul: `Transaksi Pembayaran (${byr.metode_pembayaran || "TRANSFER"})`,
        detail: `Nominal: Rp ${nominal.toLocaleString(
          "id-ID"
        )} • Status: ${byr.status_pembayaran || "LUNAS"}`,
        waktu: byr.tanggal_bayar || byr.created_at || "",
      });
    });

    pengaduanGedungSaya.forEach((pgd, idx) => {
      const kmr = kamarById[String(pgd.id_kamar)];
      const gdg = gedungById[String(pgd.id_gedung ?? kmr?.id_gedung)];
      logs.push({
        id: `pgd-${pgd.id_pengaduan ?? pgd.id ?? idx}`,
        jenis: "PENGADUAN",
        badgeClass: "bg-warning-subtle text-warning-emphasis",
        rowClass: "is-warn",
        judul: `Laporan di Kamar ${kmr?.no_kamar || `#${pgd.id_kamar}`}`,
        detail: `${pgd.judul_pengaduan || pgd.deskripsi || "Pengaduan"} • Gedung ${
          gdg?.kode_gedung || "-"
        }`,
        waktu: pgd.created_at || "",
      });
    });

    return logs.sort((a, b) => {
      const ta = new Date(a.waktu || 0).getTime();
      const tb = new Date(b.waktu || 0).getTime();
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    });
  }, [
    pemesananGedungSaya,
    pembayaranGedungSaya,
    pengaduanGedungSaya,
    kamarById,
    gedungById,
  ]);

  const labelGedungDipegang =
    gedungDipegang.length > 0
      ? gedungDipegang
          .map(
            (g) =>
              `Gedung ${g.kode_gedung} (${
                g.kategori_gedung === "P" ? "Putri" : "Putra"
              })`
          )
          .join(", ")
      : "Belum ada gedung yang ditugaskan";

  return (
    <motion.div
      className="adm-dash-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Identitas Admin, Hari/Tanggal & Gedung yang Dipegang */}
      <div className="adm-dash-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              ADMIN GEDUNG • {labelGedungDipegang}
            </span>
            <h3 className="fw-bold mb-1">
              Halo, {currentUser?.nama || "Admin"}!
            </h3>
            <p className="adm-dash-sub small mb-0">
              Menampilkan data dan aktivitas khusus untuk{" "}
              <strong>{labelGedungDipegang}</strong>.
            </p>
          </div>

          <div className="adm-dash-datebox">
            <div className="fw-bold small">{hariTanggalStr}</div>
            <div className="small opacity-75">Pukul {jamMenitStr} WIB</div>
          </div>
        </div>
      </div>

      {/* Kartu Ringkasan Khusus Gedung yang Dipegang */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <div className="adm-stat-card">
            <div className="text-muted small fw-semibold">
              Gedung yang Dipegang
            </div>
            <div className="fs-6 fw-bold text-primary mt-2">
              {loading ? "..." : labelGedungDipegang}
            </div>
            <div className="text-muted small mt-1">
              {kamarDiGedungSaya.length} kamar terdaftar
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="adm-stat-card is-teal">
            <div className="text-muted small fw-semibold">
              Pemesanan di Gedung Ini
            </div>
            <div className="fs-3 fw-bold text-dark mt-1">
              {loading ? "..." : pemesananGedungSaya.length}
            </div>
            <div className="text-muted small">Data pemesanan masuk</div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="adm-stat-card is-amber">
            <div className="text-muted small fw-semibold">
              Transaksi di Gedung Ini
            </div>
            <div className="fs-3 fw-bold text-success mt-1">
              {loading ? "..." : pembayaranGedungSaya.length}
            </div>
            <div className="text-muted small">Catatan pembayaran</div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="adm-stat-card is-rose">
            <div className="text-muted small fw-semibold">
              Pengaduan di Gedung Ini
            </div>
            <div className="fs-3 fw-bold text-danger mt-1">
              {loading ? "..." : pengaduanGedungSaya.length}
            </div>
            <div className="text-muted small">Laporan penghuni gedung</div>
          </div>
        </div>
      </div>

      {/* Log Aktivitas (Pemesanan, Transaksi, Pengaduan di Gedung yang Dipegang) */}
      <div className="adm-dash-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h6 className="fw-bold mb-0">Log Aktivitas Gedung</h6>
            <div className="text-muted small">
              Data pemesanan dan transaksi masuk pada gedung yang kamu pegang
            </div>
          </div>
          <span className="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill">
            {activityLogs.length} Aktivitas
          </span>
        </div>

        {loading ? (
          <div className="text-muted small py-3">Memuat log aktivitas...</div>
        ) : gedungDipegang.length === 0 ? (
          <div className="alert alert-warning rounded-4 small mb-0">
            Akun admin kamu belum ditugaskan ke gedung mana pun. Hubungi Super
            Admin untuk mengatur penugasan gedung.
          </div>
        ) : activityLogs.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            Belum ada aktivitas pemesanan atau transaksi pada gedung yang kamu
            pegang.
          </div>
        ) : (
          <div className="d-flex flex-column gap-2 small">
            {activityLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className={`adm-log-item ${log.rowClass} d-flex flex-wrap justify-content-between align-items-center gap-2`}
              >
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <span className={`badge rounded-pill ${log.badgeClass}`}>
                      {log.jenis}
                    </span>
                    <span className="fw-bold text-dark">{log.judul}</span>
                  </div>
                  <div className="text-muted mt-1">{log.detail}</div>
                </div>

                <div className="text-muted">
                  {log.waktu
                    ? new Date(log.waktu).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                    : "-"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default DashboardAdmin;