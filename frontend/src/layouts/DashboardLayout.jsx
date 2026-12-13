import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import "./DashboardLayout.css";


const MENU_BY_ROLE = {
  super_admin: [
    { label: "Dashboard Super Admin", to: "/DashboardAdmin" },
    { label: "Kelola Admin", to: "/admin/kelola-admin" },
  ],
  admin: [
    { label: "Dashboard Admin", to: "/DashboardAdmin" },
    { label: "Gedung", to: "/admin/gedung" },
    { label: "Kamar", to: "/admin/kamar" },
    { label: "Fasilitas", to: "/admin/fasilitas" },
    { label: "Mahasiswa", to: "/admin/mahasiswa" },
    { label: "Petugas", to: "/admin/petugas" },
    { label: "Pemesanan", to: "/admin/pemesanan" },
    { label: "Pembayaran", to: "/admin/pembayaran" },
    { label: "Pengaduan & Tugas", to: "/admin/pengaduan" },
  ],
  petugas: [
    { label: "Dashboard Petugas", to: "/DashboardPetugas" },
    { label: "Tugas Pengaduan", to: "/petugas/pengaduan" },
    { label: "Cek Fasilitas", to: "/petugas/fasilitas" },
  ],
  mahasiswa: [
    { label: "Dashboard Mahasiswa", to: "/DashboardMahasiswa" },
    { label: "Kamar & Pemesanan", to: "/mahasiswa/pemesanan" },
    { label: "Pembayaran Saya", to: "/mahasiswa/pembayaran" },
    { label: "Pengaduan Fasilitas", to: "/mahasiswa/pengaduan" },
  ],
};

function detectRoleFromPath(pathname) {
  const p = String(pathname || "").toLowerCase();
  if (p.startsWith("/admin") || p === "/dashboardadmin") return "admin";
  if (p.startsWith("/petugas") || p === "/dashboardpetugas") return "petugas";
  if (
    p.startsWith("/mahasiswa") ||
    p === "/dashboardmahasiswa" ||
    p === "/pembayaran"
  ) {
    return "mahasiswa";
  }
  return "";
}

function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  let storedUser = {};
  try {
    storedUser = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    storedUser = {};
  }

let tabUser = {};
const tabToken = sessionStorage.getItem("token");
try {
  tabUser = JSON.parse(sessionStorage.getItem("user") || "{}");
} catch {
  tabUser = {};
}
  try {
    const rawSessionUser = sessionStorage.getItem("user");
    if (rawSessionUser) {
      tabUser = JSON.parse(rawSessionUser);
    }
  } catch {
    tabUser = null;
  }

  if (!tabUser || !tabUser.role) {
    const localToken = localStorage.getItem("token");
    if (storedUser && storedUser.role) {
      tabUser = storedUser;
      tabToken = localToken;
      sessionStorage.setItem("user", JSON.stringify(storedUser));
      if (localToken) sessionStorage.setItem("token", localToken);
    } else {
      tabUser = {};
    }
  }

  useEffect(() => {
    try {
      const localUser = JSON.parse(localStorage.getItem("user") || "null");
      const localToken = localStorage.getItem("token");
      const pathRole = detectRoleFromPath(location.pathname);

      if (pathRole) {
        const currentTabUser = JSON.parse(
          sessionStorage.getItem("user") || "{}"
        );
        const matchesLocal =
          localUser && (localUser.role || "").toLowerCase() === pathRole;

        if ((currentTabUser.role || "").toLowerCase() !== pathRole) {
          const updated = {
            ...(matchesLocal ? localUser : currentTabUser),
            role: pathRole.toUpperCase(),
          };
          sessionStorage.setItem("user", JSON.stringify(updated));
          if (matchesLocal && localToken) {
            sessionStorage.setItem("token", localToken);
          }
        } else if (matchesLocal) {
          // Sinkronkan atribut tambahan (seperti jabatan_admin) bila tersedia di localStorage
          const merged = { ...currentTabUser, ...localUser };
          sessionStorage.setItem("user", JSON.stringify(merged));
          if (localToken) sessionStorage.setItem("token", localToken);
        }
      }
    } catch {
      // abaikan error parsing
    }
  }, [location.pathname]);

  const pathRole = detectRoleFromPath(location.pathname);
  const baseRole = pathRole || (tabUser?.role || "").toLowerCase();

  const jabatanAdmin = String(
    tabUser?.jabatan_admin || storedUser?.jabatan_admin || ""
  ).toLowerCase();

  const menuKey =
    baseRole === "admin" && jabatanAdmin === "super_admin"
      ? "super_admin"
      : baseRole;

  const menus = MENU_BY_ROLE[menuKey] || [];

  const handleLogout = async () => {
    const activeToken = sessionStorage.getItem("token") || tabToken;
    try {
      if (activeToken) {
        await fetch("http://localhost:3000/api/logout", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
        });
      }
    } catch (err) {
      // Tetap lanjut bersihkan sesi meskipun request logout gagal
    } finally {
      sessionStorage.removeItem("token");
sessionStorage.removeItem("user");
localStorage.removeItem("token");
localStorage.removeItem("user");
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="asramaku-shell">
      <header className="asramaku-topbar">
        <span className="asramaku-topbar-brand">AsramaKu</span>
        <button
          type="button"
          className="asramaku-logout-btn"
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>

      <div className="asramaku-body">
        <aside className="asramaku-sidebar">
          <div className="asramaku-sidebar-role">
            {menuKey === "super_admin"
              ? "Menu Master Admin"
              : baseRole
              ? `Menu ${baseRole}`
              : "Menu"}
          </div>

          {menus.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `asramaku-nav-link ${isActive ? "active" : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </aside>

        <motion.main
          className="asramaku-main-content"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Outlet />
        </motion.main>
      </div>
    </div>
  );
}

export default DashboardLayout;