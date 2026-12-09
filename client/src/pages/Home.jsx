import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  ShieldCheck,
  Clock,
  CreditCard,
  BarChart3,
  Zap,
  ArrowRight,
  CheckCircle2,
  Building2,
  CarFront,
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import './Home.css';

const FEATURES = [
  {
    icon: MapPin,
    title: 'Interactive Location Discovery',
    desc: 'Filter nearby garages, open lots, and EV hubs by price range, live spot availability, distance, and amenities.',
  },
  {
    icon: Clock,
    title: 'Real-Time Reservation Holds',
    desc: 'Selected bays are held for 5 minutes during checkout to prevent double bookings during busy commute hours.',
  },
  {
    icon: CreditCard,
    title: 'Instant Passes & Tax Invoices',
    desc: 'Generate contactless entry QR passes and downloadable GST-ready invoices immediately after confirmation.',
  },
  {
    icon: BarChart3,
    title: 'Owner Revenue & Occupancy Analytics',
    desc: 'Track daily bookings, monthly revenue, space utilization, and manage blocked dates from one owner console.',
  },
  {
    icon: Zap,
    title: 'Dynamic Demand Pricing',
    desc: 'Automatically balance occupancy with transparent peak and off-peak hourly rate adjustments.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Access & Moderation',
    desc: 'Dedicated workflows for Drivers, Parking Owners, and Platform Administrators with real-time notifications.',
  },
];

const Home = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  return (
    <div className="home-page">
      {/* Hero */}
      <section className="home-hero">
        <div className="container">
          <div className="home-hero-grid">
            <div>
              <div className="home-kicker">
                <CheckCircle2 size={14} /> Commercial Smart Parking Platform
              </div>
              <h1 className="home-title">
                Find, reserve, and manage urban parking in seconds.
              </h1>
              <p className="text-base text-muted mb-6 max-w-2xl" style={{ lineHeight: 1.65 }}>
                ParkSphere connects drivers with verified garages, EV charging hubs, and commercial parking facilities—while giving lot owners complete control over availability, dynamic pricing, and revenue analytics.
              </p>

              <div className="flex flex-wrap gap-3 mb-8">
                <button
                  type="button"
                  onClick={() => navigate(user ? '/dashboard' : '/login')}
                  className="btn btn-primary btn-lg"
                >
                  {user ? 'Open Dashboard' : 'Find Parking Now'} <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(user?.role === 'OWNER' ? '/add-parking' : '/login?mode=register')}
                  className="btn btn-outline btn-lg"
                >
                  <Building2 size={17} /> List Your Parking Space
                </button>
              </div>

              <div className="flex flex-wrap gap-6 text-sm text-secondary">
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-accent" /> Live Bay Availability
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-accent" /> Contactless QR Entry
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-accent" /> Instant Cancellation & Refunds
                </span>
              </div>
            </div>

            {/* Clean SaaS Product Preview Card */}
            <div className="home-preview-card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CarFront size={18} className="text-primary" />
                  <span className="font-bold text-sm">Live Availability Snapshot</span>
                </div>
                <span className="badge badge-success">Active Network</span>
              </div>

              <div className="flex flex-col gap-3">
                {[
                  { name: 'Central Plaza Parking', area: 'MG Road · Covered Garage', spots: '14/24 open', rate: '₹80/hr' },
                  { name: 'Indiranagar EV Vault', area: '100 Feet Rd · EV Hub', spots: '31/60 open', rate: '₹100/hr' },
                  { name: 'Airport Express Lot', area: 'Devanahalli · Shuttle', spots: '67/100 open', rate: '₹120/hr' },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="card p-3 flex items-center justify-between gap-3"
                    style={{ boxShadow: 'none' }}
                  >
                    <div>
                      <div className="font-bold text-sm">{item.name}</div>
                      <div className="text-xs text-muted">{item.area}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-sm text-primary tabular-nums">{item.rate}</div>
                      <div className="text-xs text-accent font-semibold">{item.spots}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="home-section">
        <div className="container">
          <div className="mb-8" style={{ maxWidth: '38rem' }}>
            <div className="text-xs font-bold text-accent uppercase mb-2" style={{ letterSpacing: '0.06em' }}>
              Platform Capabilities
            </div>
            <h2 className="text-2xl font-bold mb-2">
              Built for drivers, facility owners, and operations teams
            </h2>
            <p className="text-sm text-muted">
              Every workflow is engineered to reduce search friction, eliminate double bookings, and provide clear operational visibility.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="card p-5">
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--primary-soft)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '1rem',
                    }}
                  >
                    <Icon size={19} />
                  </div>
                  <h3 className="text-base font-bold mb-2">{feat.title}</h3>
                  <p className="text-sm text-muted" style={{ lineHeight: 1.6 }}>
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <div className="container flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-2 font-semibold text-main">
            <CarFront size={16} className="text-primary" /> ParkSphere Platform
          </div>
          <div>Smart Parking Discovery, Reservations & Facility Management</div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
