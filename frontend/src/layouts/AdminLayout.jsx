import { Link, Outlet, useNavigate } from "react-router-dom";

function AdminLayout() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div>
      <nav className="navbar navbar-expand-lg navbar-dark bg-dark px-3">
        <Link className="navbar-brand" to="/admin/gedung">
          Sistem Asrama
        </Link>
        <div className="navbar-nav me-auto">
          <Link className="nav-link" to="/admin/gedung">
            Gedung
          </Link>
        </div>
        <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
          Logout
        </button>
      </nav>
      <div className="container mt-4">
        <Outlet />
      </div>
    </div>
  );
}

export default AdminLayout;