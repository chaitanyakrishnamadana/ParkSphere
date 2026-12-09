import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { CarFront, Building2, ArrowRight, ShieldCheck } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import './Login.css';

const DEMO_ACCOUNTS = [
  { label: 'Driver', email: 'driver@demo.com', pass: 'demo123' },
  { label: 'Owner', email: 'owner@demo.com', pass: 'demo123' },
  { label: 'Admin', email: 'admin@demo.com', pass: 'admin123' },
];

const Login = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'DRIVER',
  });
  const [loading, setLoading] = useState(false);

  const { login, register } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (searchParams.get('mode') === 'register') setMode('register');
  }, [searchParams]);

  const from = location.state?.from?.pathname || '/dashboard';
  const onChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await login(formData.email, formData.password);
        showToast(`Welcome back, ${res.user.name}`, 'success');
      } else {
        const res = await register(formData);
        showToast(`Account created. Welcome, ${res.user.name}!`, 'success');
      }
      navigate(from, { replace: true });
    } catch (err) {
      showToast(
        err?.response?.data?.msg ||
          (mode === 'login' ? 'Invalid email or password' : 'Registration failed'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-shell card p-6 animate-slide-in">
        <div className="text-center mb-6">
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: 'var(--primary)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.85rem',
            }}
          >
            <CarFront size={22} />
          </div>
          <h1 className="text-2xl font-bold">
            {mode === 'login' ? 'Sign in to ParkSphere' : 'Create your ParkSphere account'}
          </h1>
          <p className="text-sm text-muted mt-1">
            {mode === 'login'
              ? 'Access your reservations, parking spaces, and analytics'
              : 'Reserve parking as a driver or list facilities as an owner'}
          </p>
        </div>

        <div className="login-tabs">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`login-tab ${mode === 'login' ? 'active' : ''}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`login-tab ${mode === 'register' ? 'active' : ''}`}
          >
            Create Account
          </button>
        </div>

        {mode === 'login' && (
          <div className="demo-box">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-secondary flex items-center gap-1">
                <ShieldCheck size={13} className="text-accent" /> Quick Demo Access
              </span>
              <span className="text-xs text-muted">Click to autofill</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setFormData((prev) => ({ ...prev, email: acc.email, password: acc.pass }));
                    showToast(`Filled ${acc.label} credentials`, 'info');
                  }}
                  className="btn btn-outline btn-sm"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={onSubmit}>
          {mode === 'register' && (
            <>
              <div className="input-group">
                <label className="input-label">Full Name</label>
                <input
                  name="name"
                  value={formData.name}
                  onChange={onChange}
                  className="input-field"
                  placeholder="Alex Morgan"
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label">Phone Number</label>
                <input
                  name="phone"
                  value={formData.phone}
                  onChange={onChange}
                  className="input-field"
                  placeholder="+91 98765 43210"
                />
              </div>
            </>
          )}

          <div className="input-group">
            <label className="input-label">Email Address</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={onChange}
              className="input-field"
              placeholder="name@company.com"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={onChange}
              className="input-field"
              placeholder="••••••••"
              required
            />
          </div>

          {mode === 'register' && (
            <div className="input-group">
              <label className="input-label">Account Type</label>
              <div className="role-grid">
                {[
                  { value: 'DRIVER', icon: CarFront, label: 'Driver', sub: 'Find & book parking' },
                  { value: 'OWNER', icon: Building2, label: 'Parking Owner', sub: 'List & manage spaces' },
                ].map((r) => {
                  const Icon = r.icon;
                  const active = formData.role === r.value;
                  return (
                    <label key={r.value} className={`role-option ${active ? 'active' : ''}`}>
                      <input
                        type="radio"
                        name="role"
                        value={r.value}
                        checked={active}
                        onChange={onChange}
                        className="hidden"
                      />
                      <Icon size={18} className={active ? 'text-accent mb-1' : 'text-muted mb-1'} />
                      <div className="text-sm font-bold">{r.label}</div>
                      <div className="text-xs text-muted">{r.sub}</div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary w-full btn-lg mt-2">
            {loading ? (
              'Please wait...'
            ) : (
              <>
                {mode === 'login' ? 'Sign In' : 'Create Account'} <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
