import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const PEMESANAN_API = "http://localhost:3000/api/pemesanan";
const MAHASISWA_API = "http://localhost:3000/api/mahasiswa";
const KAMAR_API = "http://localhost:3000/api/kamar";
const GEDUNG_API = "http://localhost:3000/api/gedung";

function PemesananAdmin() {
  const token = localStorage.getItem("token");

  const [pemesananList, setPemesananList] = useState([]);
  const [mahasiswaMap, setMahasiswaMap] = useState({});
  const [kamarMap, setKamarMap] = useState({});
  const [gedungMap, setGedungMap] = useState({});

  const [filterStatus, setFilterStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // 1 semester = 6 bulan
  const hitungSemester = (m) => {
    if (!m) return null;
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const raw = m.tahun_masuk ?? m.angkatan ?? null;

    if (raw) {
      const str = String(raw).trim();
      if (!str.startsWith("0000")) {
        const d = new Date(str);
        if (!Number.isNaN(d.getTime())) {
          const selisihBulan = Math.max(
            1,
            curY * 12 + curM - (d.getFullYear() * 12 + (d.getMonth() + 1)) + 1
          );
          return Math.ceil(selisihBulan / 6);
        }
      }
    }

    if (raw) {
      const match = String(raw).match(/^(\d{4})/);
      if (match) {
        const thn = Number(match[1]);
        const selisihBulan = (curY - thn) * 12 + curM;
        return Math.max(1, Math.ceil(selisihBulan / 6));
      }
    }
    return null;
  };

  const fetchAll = async () => {
    setLoading(true);
    setAlertMsg(null);
    try {
      const [resP, resM, resK, resG] = await Promise.all([
        fetch(PEMESANAN_API, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(MAHASISWA_API, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(KAMAR_API, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(GEDUNG_API, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const dataP = await resP.json();
      const dataM = await resM.json();
      const dataK = await resK.json();
      const dataG = await resG.json();

      const listP = Array.isArray(dataP) ? dataP : dataP.data || [];
      const listM = Array.isArray(dataM) ? dataM : dataM.data || [];
      const listK = Array.isArray(dataK) ? dataK : dataK.data || [];
      const listG = Array.isArray(dataG) ? dataG : dataG.data || [];

      const mMap = {};
      listM.forEach((m) => {
        mMap[String(m.nim)] = m;
      });

      const kMap = {};
      listK.forEach((k) => {
        kMap[String(k.id_kamar)] = k;
      });

      const gMap = {};
      listG.forEach((g) => {
        gMap[String(g.id_gedung)] = g;
      });

      setPemesananList(listP);
      setMahasiswaMap(mMap);
      setKamarMap(kMap);
      setGedungMap(gMap);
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

  const getOrderId = (ord) => ord.id_pemesanan ?? ord.id;
  const getOrderStatus = (ord) =>
    String(ord.status_pemesanan || ord.status || "MENUNGGU_PEMBAYARAN").toUpperCase();

  const handleUpdateStatus = async (ord, nextStatus) => {
    const id = getOrderId(ord);
    if (!id) return;

    if (
      !window.confirm(
        `Ubah status pemesanan #${id} menjadi ${nextStatus}?`
      )
    ) {
      return;
    }

    setUpdatingId(id);
    setAlertMsg(null);

    try {
      const res = await fetch(`${PEMESANAN_API}/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...ord,
          status_pemesanan: nextStatus,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || "Gagal memperbarui status");
      }

      // Jika dibatalkan, kembalikan status kamar menjadi KOSONG bila endpoint kamar mendukung
      if (nextStatus === "BATAL" || nextStatus === "DIBATALKAN") {
        const kamarObj = kamarMap[String(ord.id_kamar)];
        if (kamarObj) {
          await fetch(`${KAMAR_API}/${ord.id_kamar}`, {
            method: "PUT",
            headers: authHeaders,
            body: JSON.stringify({
              ...kamarObj,
              status_kamar: "KOSONG",
            }),
          });
        }
      }

      setAlertMsg({
        type: "success",
        text: `Status pemesanan #${id} diperbarui menjadi ${nextStatus}.`,
      });
      await fetchAll();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat memperbarui pemesanan",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const enrichedOrders = pemesananList.map((ord) => {
    const mhs = mahasiswaMap[String(ord.nim)] || {};
    const kamar = kamarMap[String(ord.id_kamar)] || {};
    const gedung = gedungMap[String(kamar.id_gedung)] || {};
    const semester = hitungSemester(mhs);
    const melebihiSemester = semester !== null && semester >= 4;
    const status = getOrderStatus(ord);
    const tarif = Number(ord.total_bayar ?? kamar.tarif ?? gedung.tarif ?? 0);

    return {
      ...ord,
      _id: getOrderId(ord),
      _status: status,
      _namaMhs: mhs.nama || `Mahasiswa (${ord.nim})`,
      _semester: semester,
      _melebihiSemester: melebihiSemester,
      _noKamar: kamar.no_kamar || `#${ord.id_kamar}`,
      _kodeGedung: gedung.kode_gedung || "-",
      _tarif: tarif,
    };
  });

  const filteredOrders = enrichedOrders.filter((item) => {
    const cocokStatus =
      filterStatus === "ALL" ||
      (filterStatus === "PENDING" && item._status.includes("MENUNGGU")) ||
      (filterStatus === "AKTIF" &&
        (item._status === "AKTIF" ||
          item._status === "TERKONFIRMASI" ||
          item._status === "LUNAS")) ||
      (filterStatus === "BATAL" &&
        (item._status === "BATAL" || item._status === "DIBATALKAN"));

    const q = searchQuery.trim().toLowerCase();
    const cocokCari =
      !q ||
      String(item.nim || "").toLowerCase().includes(q) ||
      String(item._namaMhs || "").toLowerCase().includes(q) ||
      String(item._noKamar || "").toLowerCase().includes(q) ||
      String(item._kodeGedung || "").toLowerCase().includes(q);

    return cocokStatus && cocokCari;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Data Pemesanan Kamar</h3>
        <p className="text-muted small mb-0">
          Pantau seluruh pemesanan mahasiswa, cek kelayakan semester (&lt; 4),
          dan kelola status pemesanan.
        </p>
      </div>

      {alertMsg && (
        <div className={`alert alert-${alertMsg.type} py-2 small mb-4`}>
          {alertMsg.text}
        </div>
      )}

      {/* Filter & Pencarian */}
      <div className="card border-0 shadow-sm rounded-4 p-3 mb-4">
        <div className="row g-2 align-items-center">
          <div className="col-md-6">
            <input
              type="text"
              className="form-control"
              placeholder="Cari nama mahasiswa, NIM, gedung, atau nomor kamar..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="col-md-6">
            <select
              className="form-select"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="ALL">Semua Status Pemesanan</option>
              <option value="PENDING">Menunggu Pembayaran</option>
              <option value="AKTIF">Aktif / Terkonfirmasi</option>
              <option value="BATAL">Dibatalkan</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabel Pemesanan */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        {loading ? (
          <div className="text-muted small">Memuat data pemesanan...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-muted small">
            Belum ada data pemesanan yang sesuai filter.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Mahasiswa & Semester</th>
                  <th>Gedung & Kamar</th>
                  <th>Periode & Tarif</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((ord) => (
                  <tr key={ord._id}>
                    <td>
                      <div className="fw-semibold">{ord._namaMhs}</div>
                      <div className="text-muted small">
                        NIM: {ord.nim} •{" "}
                        <span
                          className={`badge ${
                            ord._melebihiSemester
                              ? "bg-danger"
                              : "bg-primary-subtle text-primary"
                          }`}
                        >
                          {ord._semester
                            ? `Semester ${ord._semester}`
                            : "Semester -"}
                        </span>
                      </div>
                      {ord._melebihiSemester && (
                        <div className="text-danger small fw-semibold mt-1">
                          Semester 4+ (Melebihi batas asrama)
                        </div>
                      )}
                    </td>

                    <td className="small">
                      <div className="fw-semibold">
                        Gedung {ord._kodeGedung} — Kamar {ord._noKamar}
                      </div>
                    </td>

                    <td className="small">
                      <div>
                        {String(ord.tanggal_mulai || "").slice(0, 10)} s/d{" "}
                        {String(ord.tanggal_selesai || "").slice(0, 10)}
                      </div>
                      <div className="fw-semibold text-primary">
                        Rp {Number(ord._tarif || 0).toLocaleString("id-ID")}
                      </div>
                    </td>

                    <td>
                      <span
                        className={`badge ${
                          ord._status.includes("BATAL")
                            ? "bg-danger-subtle text-danger"
                            : ord._status === "AKTIF" ||
                              ord._status === "LUNAS" ||
                              ord._status === "TERKONFIRMASI"
                            ? "bg-success-subtle text-success"
                            : "bg-warning-subtle text-warning-emphasis"
                        }`}
                      >
                        {ord._status}
                      </span>
                    </td>

                    <td className="text-end">
                      {!ord._status.includes("BATAL") && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success me-2"
                            disabled={updatingId === ord._id}
                            onClick={() => handleUpdateStatus(ord, "AKTIF")}
                          >
                            Konfirmasi
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={updatingId === ord._id}
                            onClick={() => handleUpdateStatus(ord, "BATAL")}
                          >
                            Batalkan
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default PemesananAdmin;