import { useEffect, useState } from "react";

function GedungList() {
  const [gedungList, setGedungList] = useState([]);
  const [kodeGedung, setKodeGedung] = useState("");
  const [kapasitasKamar, setKapasitasKamar] = useState("");
  const [kategoriGedung, setKategoriGedung] = useState("L");
  const [alamat, setAlamat] = useState("");
  const [tarif, setTarif] = useState("");

  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const fetchGedung = async () => {
    const res = await fetch("http://localhost:3000/api/gedung", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) setGedungList(data.data || []);
  };

  useEffect(() => {
    fetchGedung();
  }, []);

  const handleTambah = async (e) => {
    e.preventDefault();
    const res = await fetch("http://localhost:3000/api/gedung", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        kode_gedung: kodeGedung,
        kapasitas_kamar: Number(kapasitasKamar),
        kategori_gedung: kategoriGedung,
        alamat,
        id_admin: user.id || 1,
        tarif: Number(tarif),
      }),
    });

    if (res.ok) {
      setKodeGedung("");
      setKapasitasKamar("");
      setAlamat("");
      setTarif("");
      fetchGedung();
    }
  };

  return (
    <div>
      <h3>Data Gedung</h3>
      <form className="row g-2 mb-4" onSubmit={handleTambah}>
        <div className="col-md-2">
          <input
            type="text"
            className="form-control"
            placeholder="Kode (GD-A)"
            value={kodeGedung}
            onChange={(e) => setKodeGedung(e.target.value)}
            required
          />
        </div>
        <div className="col-md-2">
          <input
            type="number"
            className="form-control"
            placeholder="Kapasitas"
            value={kapasitasKamar}
            onChange={(e) => setKapasitasKamar(e.target.value)}
            required
          />
        </div>
        <div className="col-md-2">
          <select
            className="form-select"
            value={kategoriGedung}
            onChange={(e) => setKategoriGedung(e.target.value)}
          >
            <option value="L">Putra (L)</option>
            <option value="P">Putri (P)</option>
          </select>
        </div>
        <div className="col-md-3">
          <input
            type="text"
            className="form-control"
            placeholder="Alamat"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            required
          />
        </div>
        <div className="col-md-2">
          <input
            type="number"
            className="form-control"
            placeholder="Tarif"
            value={tarif}
            onChange={(e) => setTarif(e.target.value)}
            required
          />
        </div>
        <div className="col-md-1">
          <button type="submit" className="btn btn-success w-100">
            Simpan
          </button>
        </div>
      </form>

      <table className="table table-bordered">
        <thead>
          <tr>
            <th>ID</th>
            <th>Kode</th>
            <th>Kategori</th>
            <th>Kapasitas</th>
            <th>Tarif</th>
            <th>Alamat</th>
          </tr>
        </thead>
        <tbody>
          {gedungList.map((g) => (
            <tr key={g.id_gedung}>
              <td>{g.id_gedung}</td>
              <td>{g.kode_gedung}</td>
              <td>{g.kategori_gedung}</td>
              <td>{g.kapasitas_kamar}</td>
              <td>{g.tarif}</td>
              <td>{g.alamat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default GedungList;