import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import "./PembayaranMahasiswa.css";

const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";
const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";
const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";

function PembayaranMahasiswa() {
  const location = useLocation();
  const stateOrder = location.state?.pemesanan || null;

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

  const [selectedOrderId, setSelectedOrderId] = useState(
    stateOrder?.id_pemesanan ? String(stateOrder.id_pemesanan) : ""
  );
  const [metodeBayar, setMetodeBayar] = useState("TRANSFER");
  const [buktiBayar, setBuktiBayar] = useState("");
  const [payingId, setPayingId] = useState(null);
  const [creatingRenewal, setCreatingRenewal] = useState(false);

  const [showTopBanner, setShowTopBanner] = useState(true);
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
  };

  const formatRupiah = (val) =>
    `Rp ${Number(val || 0).toLocaleString("id-ID")}`;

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

  // Hitung mundur bulan & hari dari tanggal target
  const hitungCountdown = (targetDateRaw) => {
    if (!targetDateRaw) return null;
    const target = new Date(targetDateRaw);
    if (Number.isNaN(target.getTime())) return null;

    const now = new Date();
    const startToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const endTarget = new Date(
      target.getFullYear(),
      target.getMonth(),
      target.getDate()
    );

    const diffMs = endTarget.getTime() - startToday.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) {
      return {
        isDue: true,
        totalDays: diffDays,
        text:
          diffDays === 0
            ? "Jatuh tempo hari ini"
            : `Terlewat ${Math.abs(diffDays)} hari`,
      };
    }

    const months = Math.floor(diffDays / 30);
    const days = diffDays % 30;

    let label = "";
    if (months > 0 && days > 0) {
      label = `${months} bulan ${days} hari lagi`;
    } else if (months > 0) {
      label = `${months} bulan lagi`;
    } else {
      label = `${days} hari lagi`;
    }

    return {
      isDue: false,
      totalDays: diffDays,
      text: label,
    };
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    const headers = getToken() ? { Authorization: `Bearer ${getToken()}` } : {};

    try {
      const [resMhs, resOrd, resPay, resKam, resGed] = await Promise.all([
        fetch(MAHASISWA_API, { headers }),
        fetch(PEMESANAN_API, { headers }),
        fetch(PEMBAYARAN_API, { headers }),
        fetch(KAMAR_API, { headers }),
        fetch(GEDUNG_API, { headers }),
      ]);

      let currentMhs = { ...getSessionUser() };
      if (resMhs.ok) {
        const dMhs = await resMhs.json();
        const rowsMhs = Array.isArray(dMhs) ? dMhs : dMhs.data || [];
        const matched = rowsMhs.find(
          (m) =>
            (currentMhs.nim && String(m.nim) === String(currentMhs.nim)) ||
            (currentMhs.email &&
              String(m.email || "").toLowerCase() ===
                String(currentMhs.email).toLowerCase())
        );
        if (matched) currentMhs = { ...currentMhs, ...matched };
      }

      const dOrd = resOrd.ok ? await resOrd.json() : [];
      const dPay = resPay.ok ? await resPay.json() : [];
      const dKam = resKam.ok ? await resKam.json() : [];
      const dGed = resGed.ok ? await resGed.json() : [];

      const allOrd = Array.isArray(dOrd) ? dOrd : dOrd.data || [];
      const allPay = Array.isArray(dPay) ? dPay : dPay.data || [];
      const allKam = Array.isArray(dKam) ? dKam : dKam.data || [];
      const allGed = Array.isArray(dGed) ? dGed : dGed.data || [];

      const nimTarget = currentMhs?.nim;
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

      setProfilMhs(currentMhs);
      setPemesananList(myOrders);
      setPembayaranList(myPayments);
      setKamarList(allKam);
      setGedungList(allGed);

      if (myOrders.length > 0) {
        const exists = myOrders.some(
          (o) => String(o.id_pemesanan ?? o.id) === String(selectedOrderId)
        );
        if (!exists) {
          setSelectedOrderId(String(myOrders[0].id_pemesanan ?? myOrders[0].id));
        }
      }
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Gagal memuat data pembayaran",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const activeOrder =
    pemesananList.find(
      (o) => String(o.id_pemesanan ?? o.id) === String(selectedOrderId)
    ) ||
    pemesananList[0] ||
    null;

  const orderStatus = String(
    activeOrder?.status_pemesanan || activeOrder?.status || ""
  ).toUpperCase();

  // Pemesanan dianggap belum disetujui jika kosong atau berstatus menunggu/pending
  const isBelumDisetujuiAdmin =
    !activeOrder ||
    orderStatus.includes("MENUNGGU") ||
    orderStatus === "PENDING" ||
    orderStatus === "BARU";

  const kamarAktif = activeOrder
    ? kamarList.find((k) => String(k.id_kamar) === String(activeOrder.id_kamar))
    : null;

  const gedungAktif = kamarAktif
    ? gedungList.find(
        (g) => String(g.id_gedung) === String(kamarAktif.id_gedung)
      )
    : null;

  const tarifSiklus = Number(
    activeOrder?.total_bayar ?? kamarAktif?.tarif ?? gedungAktif?.tarif ?? 0
  );

  // Tentukan tanggal jatuh tempo perpanjangan berikutnya (siklus 6 bulan)
  const tanggalJatuhTempoPerpanjangan = (() => {
    if (!activeOrder || isBelumDisetujuiAdmin) return null;

    if (activeOrder.tanggal_selesai) {
      return activeOrder.tanggal_selesai;
    }

    const latestPay = pembayaranList[0];
    const base = new Date(
      latestPay?.periode_tagihan || activeOrder.tanggal_mulai || new Date()
    );
    if (Number.isNaN(base.getTime())) return null;
    base.setMonth(base.getMonth() + 6);
    return base.toISOString();
  })();

  const countdown = hitungCountdown(tanggalJatuhTempoPerpanjangan);

  // Batasi riwayat maksimal 5 data terbaru
  const riwayatTerbatas5 = pembayaranList.slice(0, 5);

  const handleBuatTagihanPerpanjangan = async () => {
    if (!activeOrder || isBelumDisetujuiAdmin) {
      setAlertMsg({
        type: "warning",
        text: "Pemesanan harus disetujui admin terlebih dahulu sebelum membuat tagihan perpanjangan.",
      });
      return;
    }

    setCreatingRenewal(true);
    setAlertMsg(null);
    try {
      const baseDate = new Date(
        tanggalJatuhTempoPerpanjangan || activeOrder.tanggal_selesai || new Date()
      );
      const periodeTagihan = Number.isNaN(baseDate.getTime())
        ? new Date().toISOString().slice(0, 10)
        : baseDate.toISOString().slice(0, 10);

      const res = await fetch(PEMBAYARAN_API, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          id_pemesanan: activeOrder.id_pemesanan ?? activeOrder.id,
          nim: profilMhs?.nim,
          nominal: tarifSiklus,
          periode_tagihan: periodeTagihan,
          metode_pembayaran: metodeBayar,
          status_pembayaran: "BELUM_BAYAR",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal membuat tagihan perpanjangan"
        );
      }

      setAlertMsg({
        type: "success",
        text: "Tagihan perpanjangan semester (6 bulan) berhasil dibuat.",
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat membuat tagihan",
      });
    } finally {
      setCreatingRenewal(false);
    }
  };

  const handleBayarTagihan = async (pay) => {
    const idPay = pay.id_pembayaran ?? pay.id;
    if (!idPay) return;

    setPayingId(idPay);
    setAlertMsg(null);
    try {
      const res = await fetch(`${PEMBAYARAN_API}/${idPay}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...pay,
          metode_pembayaran: metodeBayar,
          bukti_pembayaran:
            buktiBayar.trim() || pay.bukti_pembayaran || `BUKTI-${metodeBayar}`,
          status_pembayaran: "MENUNGGU_VERIFIKASI",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal mengirim pembayaran"
        );
      }

      setBuktiBayar("");
      setAlertMsg({
        type: "success",
        text: `Pembayaran tagihan #${idPay} dikirim dan menunggu verifikasi admin.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat mengirim pembayaran",
      });
    } finally {
      setPayingId(null);
    }
  };

  return (
    <motion.div
      className="mhs-pay-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      {/* Header Utama */}
      <div className="mhs-pay-header mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge bg-white text-primary fw-bold mb-2">
              Siklus Hunian 6 Bulan (1 Semester)
            </span>
            <h3 className="fw-bold mb-1">
              Pembayaran &amp; Perpanjangan Semester
            </h3>
            <p className="mhs-pay-sub small mb-0">
              Kelola tagihan setelah pemesanan disetujui admin, pantau hitung
              mundur perpanjangan, dan lihat riwayat pembayaran.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-light fw-semibold text-primary px-3 py-2 rounded-3"
            disabled={creatingRenewal || isBelumDisetujuiAdmin}
            onClick={handleBuatTagihanPerpanjangan}
          >
            {creatingRenewal
              ? "Membuat..."
              : "+ Tagihan Perpanjangan Semester"}
          </button>
        </div>
      </div>

      {/* Banner Informasi Sekali di Atas (Bukan Pop-up Modal) */}
      {showTopBanner && !loading && (
        <div
          className={`alert ${
            isBelumDisetujuiAdmin ? "alert-warning" : "alert-info"
          } rounded-4 d-flex justify-content-between align-items-start gap-3 small mb-4`}
        >
          <div>
            {isBelumDisetujuiAdmin ? (
              <>
                <strong>Pemesanan Belum Disetujui Admin:</strong> Selesaikan
                pengajuan kamar lalu tunggu persetujuan/ACC admin terlebih
                dahulu sebelum tagihan perpanjangan diaktifkan.
              </>
            ) : countdown ? (
              <>
                <strong>Pengingat Perpanjangan Semester:</strong> Jadwal
                perpanjangan berikutnya pada{" "}
                <strong>{formatTanggalIndo(tanggalJatuhTempoPerpanjangan)}</strong>{" "}
                — <strong>{countdown.text}</strong>.
              </>
            ) : (
              <>
                <strong>Info Siklus 6 Bulan:</strong> Setiap 1 semester
                dihitung 6 bulan hunian asrama.
              </>
            )}
          </div>
          <button
            type="button"
            className="btn-close"
            aria-label="Tutup"
            onClick={() => setShowTopBanner(false)}
          />
        </div>
      )}

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} rounded-4 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {loading ? (
        <div className="mhs-pay-card p-4 text-muted small">
          Memuat data pembayaran dan perpanjangan...
        </div>
      ) : (
        <>
          {/* Hitungan Mundur & Ringkasan Status */}
          <div className="row g-4 mb-4">
            <div className="col-lg-6">
              <div
                className={`mhs-countdown-box h-100 d-flex flex-column justify-content-between ${
                  isBelumDisetujuiAdmin
                    ? "is-locked"
                    : countdown?.isDue
                    ? "is-urgent"
                    : ""
                }`}
              >
                <div>
                  <div className="mhs-pay-label">
                    Hitungan Mundur Perpanjangan (6 Bulan)
                  </div>
                  {isBelumDisetujuiAdmin ? (
                    <>
                      <h4 className="fw-bold text-secondary mt-1 mb-1">
                        Menunggu Persetujuan Admin
                      </h4>
                      <p className="text-muted small mb-0">
                        Hitungan mundur perpanjangan aktif setelah pemesanan
                        kamar disetujui admin.
                      </p>
                    </>
                  ) : (
                    <>
                      <h3 className="fw-bold text-primary mt-1 mb-1">
                        {countdown?.text || "-"}
                      </h3>
                      <div className="small text-muted">
                        Jatuh tempo perpanjangan:{" "}
                        <strong className="text-dark">
                          {formatTanggalIndo(tanggalJatuhTempoPerpanjangan)}
                        </strong>
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-3 pt-2 border-top small d-flex justify-content-between">
                  <span className="text-muted">Tarif per 6 Bulan:</span>
                  <strong className="text-dark">
                    {formatRupiah(tarifSiklus)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="mhs-pay-card p-4 h-100">
                <div className="mhs-pay-label mb-2">
                  Metode &amp; Bukti Pembayaran
                </div>
                <div className="row g-2 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold mb-1">
                      Metode Pembayaran
                    </label>
                    <select
                      className="form-select form-select-sm rounded-3"
                      value={metodeBayar}
                      onChange={(e) => setMetodeBayar(e.target.value)}
                      disabled={isBelumDisetujuiAdmin}
                    >
                      <option value="TRANSFER">TRANSFER</option>
                      <option value="QRIS">QRIS</option>
                      <option value="E-WALLET">E-WALLET</option>
                      <option value="TUNAI">TUNAI</option>
                    </select>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold mb-1">
                      Catatan / No. Bukti
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm rounded-3"
                      placeholder="Contoh: TRF-202612-01"
                      value={buktiBayar}
                      onChange={(e) => setBuktiBayar(e.target.value)}
                      disabled={isBelumDisetujuiAdmin}
                    />
                  </div>
                </div>

                <div className="row g-2 small">
                  <div className="col-6">
                    <div className="mhs-pay-stat py-2 px-3">
                      <div className="mhs-pay-label">Kamar Aktif</div>
                      <div className="fw-bold">
                        {kamarAktif?.no_kamar
                          ? `Kamar ${kamarAktif.no_kamar} (${
                              gedungAktif?.kode_gedung || "-"
                            })`
                          : activeOrder?.id_kamar
                          ? `Kamar #${activeOrder.id_kamar}`
                          : "Belum ada"}
                      </div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="mhs-pay-stat py-2 px-3">
                      <div className="mhs-pay-label">Status Pemesanan</div>
                      <div className="fw-bold">
                        {orderStatus || "BELUM ADA"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Riwayat Pembayaran & Tagihan (Maksimal 5 Data) */}
          <div className="mhs-pay-card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h6 className="fw-bold mb-0">
                  Riwayat Tagihan &amp; Pembayaran (Maks. 5 Data Terbaru)
                </h6>
                <div className="text-muted small">
                  Menampilkan {riwayatTerbatas5.length} dari{" "}
                  {pembayaranList.length} data riwayat
                </div>
              </div>
            </div>

            {isBelumDisetujuiAdmin ? (
              <div className="text-center py-4 text-muted small">
                Pemesanan Anda masih menunggu persetujuan/ACC admin. Setelah
                disetujui, tagihan dan riwayat pembayaran akan muncul di sini.
              </div>
            ) : riwayatTerbatas5.length === 0 ? (
              <div className="text-center py-4 text-muted small">
                Belum ada riwayat tagihan pembayaran. Klik{" "}
                <strong>+ Tagihan Perpanjangan Semester</strong> untuk membuat
                tagihan siklus 6 bulan.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table mhs-pay-table align-middle mb-0 small">
                  <thead>
                    <tr>
                      <th>Periode</th>
                      <th>Kamar / Order</th>
                      <th>Nominal</th>
                      <th>Metode &amp; Bukti</th>
                      <th>Status</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {riwayatTerbatas5.map((pay, idx) => {
                      const idPay = pay.id_pembayaran ?? pay.id ?? idx + 1;
                      const st = String(
                        pay.status_pembayaran || "BELUM_BAYAR"
                      ).toUpperCase();
                      const belumBayar = st === "BELUM_BAYAR";

                      return (
                        <tr key={idPay}>
                          <td className="fw-semibold">
                            {formatTanggalIndo(pay.periode_tagihan)}
                          </td>
                          <td>
                            <div className="fw-semibold">
                              Order #{pay.id_pemesanan || "-"}
                            </div>
                            <div className="text-muted">
                              Kamar{" "}
                              {kamarAktif?.no_kamar ||
                                `#${activeOrder?.id_kamar || "-"}`}
                            </div>
                          </td>
                          <td className="fw-bold text-primary">
                            {formatRupiah(pay.nominal)}
                          </td>
                          <td>
                            <div>{pay.metode_pembayaran || metodeBayar}</div>
                            <div className="text-muted">
                              {pay.bukti_pembayaran || "Belum ada bukti"}
                            </div>
                          </td>
                          <td>
                            <span
                              className={`badge rounded-pill ${
                                st === "LUNAS" || st === "TERVERIFIKASI"
                                  ? "bg-success-subtle text-success"
                                  : st.includes("VERIFIKASI")
                                  ? "bg-warning-subtle text-warning-emphasis"
                                  : "bg-secondary-subtle text-dark"
                              }`}
                            >
                              {st}
                            </span>
                          </td>
                          <td className="text-end">
                            {belumBayar ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                disabled={payingId === idPay}
                                onClick={() => handleBayarTagihan(pay)}
                              >
                                {payingId === idPay ? "Mengirim..." : "Bayar"}
                              </button>
                            ) : (
                              <span className="text-muted">-</span>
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
        </>
      )}
    </motion.div>
  );
}

export default PembayaranMahasiswa;