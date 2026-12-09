import React, { useContext, useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarClock,
  PlusCircle,
  User,
  LogOut,
  ChevronDown,
  Menu,
  X,
  CarFront,
  ShieldCheck,
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import NotificationBell from './NotificationBell';
import './Navbar.css';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = user
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        ...(user.role === 'DRIVER'
          ? [{ to: '/my-bookings', label: 'My Bookings', icon: CalendarClock }]
          : []),
        ...(user.role === 'OWNER'
          ? [{ to: '/add-parking', label: 'Add Space', icon: PlusCircle }]
          : []),
        { to: '/profile', label: 'Settings', icon: User },
      ]
    : [];

  return (
    <>
      <nav className="navbar no-print">
        <div className="container navbar-container">
          <div className="navbar-left">
            <Link to={user ? '/dashboard' : '/'} className="navbar-logo">
              <div className="navbar-logo-mark">
                <CarFront size={18} strokeWidth={2.2} />
                <span className="navbar-logo-dot" />
              </div>
              <span>ParkSphere</span>
            </Link>

            {user && (
              <div className="navbar-nav">
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`navbar-nav-link ${active ? 'active' : ''}`}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="navbar-right">
            <ThemeToggle />

            {user ? (
              <>
                <NotificationBell />

                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    className="navbar-user-btn"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-expanded={menuOpen}
                  >
                    <div className="avatar" style={{ width: '1.85rem', height: '1.85rem', fontSize: '0.75rem' }}>
                      {user.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <div className="navbar-user-meta">
                      <div className="text-xs font-semibold text-main">{user.name}</div>
                      <div className="text-[11px] text-muted" style={{ fontSize: '0.7rem' }}>
                        {user.role === 'ADMIN' ? 'Administrator' : user.role === 'OWNER' ? 'Parking Owner' : 'Driver'}
                      </div>
                    </div>
                    <ChevronDown size={14} className="text-muted" />
                  </button>

                  {menuOpen && (
                    <div className="navbar-dropdown animate-slide-in">
                      <div className="navbar-dropdown-header">
                        <div className="text-sm font-bold text-main">{user.name}</div>
                        <div className="text-xs text-muted">{user.email}</div>
                        <span className="badge badge-neutral mt-2" style={{ fontSize: '0.68rem' }}>
                          {user.role === 'ADMIN' && <ShieldCheck size={11} />}
                          {user.role}
                        </span>
                      </div>
                      <Link to="/dashboard" className="navbar-dropdown-item">
                        <LayoutDashboard size={15} /> Dashboard
                      </Link>
                      {user.role === 'DRIVER' && (
                        <Link to="/my-bookings" className="navbar-dropdown-item">
                          <CalendarClock size={15} /> My Bookings
                        </Link>
                      )}
                      {user.role === 'OWNER' && (
                        <Link to="/add-parking" className="navbar-dropdown-item">
                          <PlusCircle size={15} /> Add Parking Space
                        </Link>
                      )}
                      <Link to="/profile" className="navbar-dropdown-item">
                        <User size={15} /> Profile & Settings
                      </Link>
                      <hr className="divider" style={{ margin: '0.35rem 0' }} />
                      <button type="button" onClick={handleLogout} className="navbar-dropdown-item danger">
                        <LogOut size={15} /> Sign Out
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="navbar-mobile-toggle"
                  onClick={() => setMobileOpen((o) => !o)}
                  aria-label="Toggle Menu"
                >
                  {mobileOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn btn-ghost btn-sm">Sign In</Link>
                <Link to="/login?mode=register" className="btn btn-primary btn-sm">Get Started</Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      {user && mobileOpen && (
        <div className="navbar-mobile-drawer no-print animate-slide-in">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`navbar-nav-link ${active ? 'active' : ''}`}
                style={{ padding: '0.65rem 0.85rem' }}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
};

export default Navbar;
