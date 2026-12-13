import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const PEMBAYARAN_API = "http://localhost:3000/api/pembayaran";

function PembayaranAdmin() {
  const token = localStorage.getItem("token");
  const sessionUser = JSON.parse(localStorage.getItem("user") || "{}");

  const [transaksiList, setTransaksiList] = useState([]);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const fetchTransaksi = async () => {
    setLoading(true);
    setAlertMsg(null);
    try {
      const res = await fetch(PEMBAYARAN_API, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal memuat data pembayaran"
        );
      }
      const rows = Array.isArray(data) ? data : data.data || [];
      setTransaksiList(rows);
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
    fetchTransaksi();
  }, []);

  const handleVerifikasi = async (item, nextStatus) => {
    const id = item.id_pembayaran;
    if (!id) return;

    if (
      !window.confirm(
        `Ubah status pembayaran #${id} (${item.nama_mahasiswa || item.nim}) menjadi ${nextStatus}?`
      )
    ) {
      return;
    }

    setUpdatingId(id);
    setAlertMsg(null);

    const adminId = sessionUser?.id_admin ?? sessionUser?.id ?? null;

    try {
      const res = await fetch(`${PEMBAYARAN_API}/${id}/verifikasi`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          status_pembayaran: nextStatus,
          id_admin: adminId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Gagal memperbarui status pembayaran"
        );
      }

      setAlertMsg({
        type: "success",
        text: `Pembayaran #${id} diperbarui menjadi ${nextStatus}.`,
      });
      await fetchTransaksi();
    } catch (err) {
      setAlertMsg({
        type: "danger",
        text: err.message || "Terjadi kesalahan saat verifikasi pembayaran",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredList = transaksiList.filter((item) => {
    const st = String(item.status_pembayaran || "BELUM_BAYAR").toUpperCase();
    const cocokStatus = filterStatus === "ALL" || st === filterStatus;

    const q = searchQuery.trim().toLowerCase();
    const cocokCari =
      !q ||
      String(item.nama_mahasiswa || "").toLowerCase().includes(q) ||
      String(item.nim || "").toLowerCase().includes(q) ||
      String(item.bukti_bayar || "").toLowerCase().includes(q) ||
      String(item.no_kamar || "").toLowerCase().includes(q);

    return cocokStatus && cocokCari;
  });

  const getBadgeStatus = (st) => {
    const s = String(st || "").toUpperCase();
    if (s === "LUNAS") return "bg-success-subtle text-success";
    if (s === "MENUNGGU_VERIFIKASI")
      return "bg-warning-subtle text-warning-emphasis";
    if (s === "TERLAMBAT") return "bg-danger-subtle text-danger";
    return "bg-secondary-subtle text-secondary";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Verifikasi Pembayaran</h3>
        <p className="text-muted small mb-0">
          Periksa bukti pembayaran per periode/semester dan verifikasi status
          transaksi mahasiswa.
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
              placeholder="Cari nama mahasiswa, NIM, kamar, atau bukti bayar..."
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
              <option value="ALL">Semua Status Pembayaran</option>
              <option value="MENUNGGU_VERIFIKASI">MENUNGGU_VERIFIKASI</option>
              <option value="LUNAS">LUNAS</option>
              <option value="BELUM_BAYAR">BELUM_BAYAR</option>
              <option value="TERLAMBAT">TERLAMBAT</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabel Transaksi Pembayaran */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        {loading ? (
          <div className="text-muted small">Memuat transaksi pembayaran...</div>
        ) : filteredList.length === 0 ? (
          <div className="text-muted small">
            Tidak ada transaksi pembayaran yang sesuai filter.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>Mahasiswa</th>
                  <th>Periode & Kamar</th>
                  <th>Nominal</th>
                  <th>Metode & Bukti</th>
                  <th>Status</th>
                  <th className="text-end">Aksi Admin</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map((item) => {
                  const st = String(
                    item.status_pembayaran || "BELUM_BAYAR"
                  ).toUpperCase();
                  return (
                    <tr key={item.id_pembayaran}>
                      <td>
                        <div className="fw-semibold">
                          {item.nama_mahasiswa || "-"}
                        </div>
                        <div className="text-muted">NIM: {item.nim || "-"}</div>
                      </td>

                      <td>
                        <div className="fw-semibold">
                          Periode: {String(item.periode_tagihan || "").slice(0, 10)}
                        </div>
                        <div className="text-muted">
                          Gedung {item.kode_gedung || "-"} • Kamar{" "}
                          {item.no_kamar || `#${item.id_kamar || "-"}`}
                        </div>
                      </td>

                      <td className="fw-semibold text-primary">
                        Rp {Number(item.nominal || 0).toLocaleString("id-ID")}
                      </td>

                      <td>
                        <div>{item.metode_pembayaran || "-"}</div>
                        <div className="text-muted text-break">
                          {item.bukti_bayar || "-"}
                        </div>
                        {item.tanggal_bayar && (
                          <div className="text-muted">
                            Bayar:{" "}
                            {String(item.tanggal_bayar)
                              .replace("T", " ")
                              .slice(0, 16)}
                          </div>
                        )}
                      </td>

                      <td>
                        <span className={`badge ${getBadgeStatus(st)}`}>
                          {st}
                        </span>
                        {item.nama_admin && (
                          <div className="text-muted mt-1">
                            Oleh: {item.nama_admin}
                          </div>
                        )}
                      </td>

                      <td className="text-end">
                        {st !== "LUNAS" && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success me-2"
                            disabled={updatingId === item.id_pembayaran}
                            onClick={() => handleVerifikasi(item, "LUNAS")}
                          >
                            Verifikasi Lunas
                          </button>
                        )}
                        {st !== "TERLAMBAT" && st !== "LUNAS" && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={updatingId === item.id_pembayaran}
                            onClick={() => handleVerifikasi(item, "TERLAMBAT")}
                          >
                            Terlambat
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
    </motion.div>
  );
}

export default PembayaranAdmin;