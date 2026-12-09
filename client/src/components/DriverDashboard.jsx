import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Search,
  Heart,
  CalendarClock,
  MessageSquare,
  Map as MapIcon,
  List as ListIcon,
  Columns,
  Sparkles,
  ArrowRight,
  Clock,
  MapPin,
  CreditCard,
  CheckCircle2,
  QrCode,
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { calculateDistance, calculateDistanceKm } from '../services/api';
import SlotCard from './SlotCard';
import SearchFilter from './SearchFilter';
import MapComponent from './MapComponent';
import { SkeletonGrid } from './SkeletonCard';
import ChatList from './ChatList';
import ChatBox from './ChatBox';
import ReceiptModal from './ReceiptModal';

const getRecommendations = (slots, bookings, userLocation) => {
  if (!slots.length) return [];
  const scored = slots
    .filter((s) => s.isActive !== false && s.availableSpots > 0)
    .map((slot) => {
      let score = 0;
      if (bookings.some((b) => (b.slotId || b.slot?._id) === slot._id)) score += 25;
      score += (slot.rating || 0) * 8;
      score += (slot.availableSpots / (slot.totalSpots || 1)) * 20;
      score += Math.min(slot.bookingCount || 0, 50) * 0.25;
      const coords = slot.coordinates || slot.location?.coordinates;
      if (userLocation && coords) {
        const dist = calculateDistanceKm(userLocation.lat, userLocation.lon, coords[1], coords[0]);
        if (dist !== null) score += Math.max(0, 20 - dist * 1.5);
      }
      return { ...slot, score };
    });
  return scored.sort((a, b) => b.score - a.score).slice(0, 3);
};

const DriverDashboard = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState(searchParams.get('view') || 'overview');
  const [slots, setSlots] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    minPrice: 0,
    maxPrice: 250,
    availability: 'all',
    parkingType: 'ALL',
    maxDistance: 'any',
    amenities: [],
    sortBy: 'recommended',
  });
  const [displayMode, setDisplayMode] = useState('split'); // grid | split | map
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState({ lat: 12.9716, lon: 77.5946 });
  const [hasGeo, setHasGeo] = useState(false);
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [passBooking, setPassBooking] = useState(null);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude });
          setHasGeo(true);
        },
        () => {
          // keep default city center
        },
        { timeout: 6000 }
      );
    }
  }, []);

  useEffect(() => {
    const paramView = searchParams.get('view');
    if (paramView) setView(paramView);
  }, [searchParams]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [slotsRes, bookingsRes] = await Promise.all([
        api.get('/slots'),
        api.get('/bookings/my-bookings'),
      ]);
      setSlots((Array.isArray(slotsRes.data) ? slotsRes.data : []).filter((s) => s.isActive !== false));
      setMyBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
    } catch {
      showToast('Failed to load parking spaces', 'error');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const distances = useMemo(() => {
    const map = {};
    slots.forEach((s) => {
      const coords = s.coordinates || s.location?.coordinates;
      if (coords && userLocation) {
        map[s._id] = {
          label: calculateDistance(userLocation.lat, userLocation.lon, coords[1], coords[0]),
          km: calculateDistanceKm(userLocation.lat, userLocation.lon, coords[1], coords[0]),
        };
      }
    });
    return map;
  }, [slots, userLocation]);

  const filteredSlots = useMemo(() => {
    let result = [...slots];
    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.address?.toLowerCase().includes(q) ||
          s.amenities?.some((a) => a.toLowerCase().includes(q))
      );
    }

    result = result.filter((s) => {
      const price = s.smartPrice || s.pricePerHour || 0;
      return price >= filters.minPrice && price <= filters.maxPrice;
    });

    if (filters.availability === 'available') {
      result = result.filter((s) => s.availableSpots > 0);
    } else if (filters.availability === 'high') {
      result = result.filter((s) => s.availableSpots >= 5);
    }

    if (filters.parkingType !== 'ALL') {
      result = result.filter((s) => (s.parkingType || 'COVERED') === filters.parkingType);
    }

    if (filters.maxDistance !== 'any') {
      const maxKm = Number(filters.maxDistance);
      result = result.filter((s) => {
        const d = distances[s._id]?.km;
        return d === undefined || d === null || d <= maxKm;
      });
    }

    if (filters.amenities?.length) {
      result = result.filter((s) =>
        filters.amenities.every((reqAm) =>
          s.amenities?.some((a) => a.toLowerCase().includes(reqAm.toLowerCase()))
        )
      );
    }

    if (filters.sortBy === 'price_asc') {
      result.sort((a, b) => (a.smartPrice || a.pricePerHour) - (b.smartPrice || b.pricePerHour));
    } else if (filters.sortBy === 'price_desc') {
      result.sort((a, b) => (b.smartPrice || b.pricePerHour) - (a.smartPrice || a.pricePerHour));
    } else if (filters.sortBy === 'rating') {
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (filters.sortBy === 'availability') {
      result.sort((a, b) => (b.availableSpots || 0) - (a.availableSpots || 0));
    } else if (filters.sortBy === 'distance') {
      result.sort((a, b) => (distances[a._id]?.km ?? 9999) - (distances[b._id]?.km ?? 9999));
    }

    return result;
  }, [slots, filters, distances]);

  const recommendations = useMemo(
    () => getRecommendations(slots, myBookings, userLocation),
    [slots, myBookings, userLocation]
  );

  const favoriteSlots = useMemo(() => {
    const favIds = new Set(user?.favoriteSlots || []);
    return slots.filter((s) => favIds.has(s._id));
  }, [slots, user?.favoriteSlots]);

  const upcomingBookings = useMemo(() => {
    const now = Date.now();
    return myBookings
      .filter((b) => ['PENDING', 'CONFIRMED'].includes(b.status) && new Date(b.endTime).getTime() >= now - 3600000)
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  }, [myBookings]);

  const completedBookings = useMemo(
    () => myBookings.filter((b) => b.status === 'COMPLETED'),
    [myBookings]
  );

  const totalSpent = useMemo(
    () =>
      myBookings
        .filter((b) => ['CONFIRMED', 'COMPLETED'].includes(b.status))
        .reduce((acc, b) => acc + (b.totalAmount || 0), 0),
    [myBookings]
  );

  const switchTab = (nextView) => {
    setView(nextView);
    setSearchParams({ view: nextView });
  };

  const TABS = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'browse', label: 'Find Parking', icon: Search },
    { id: 'favorites', label: `Saved (${favoriteSlots.length})`, icon: Heart },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
  ];

  const nextReservation = upcomingBookings[0];

  return (
    <div className="dashboard-page pt-header">
      {selectedChatUser && (
        <ChatBox
          receiverId={selectedChatUser._id}
          receiverName={selectedChatUser.name}
          onClose={() => setSelectedChatUser(null)}
        />
      )}
      {passBooking && <ReceiptModal booking={passBooking} onClose={() => setPassBooking(null)} />}

      <div className="container">
        {/* Header */}
        <div className="dashboard-header flex justify-between items-end flex-wrap gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold mb-1">Driver Workspace</h1>
            <p className="text-sm text-muted">
              Welcome back, <span className="font-semibold text-main">{user?.name}</span>
              {user?.vehicleNumber && ` · Vehicle ${user.vehicleNumber}`}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="tabs-container">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`tab-btn flex items-center gap-2 ${view === tab.id ? 'active' : ''}`}
                    onClick={() => switchTab(tab.id)}
                  >
                    <Icon size={15} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <Link to="/my-bookings" className="btn btn-primary btn-sm">
              <CalendarClock size={15} /> Manage Bookings
            </Link>
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {view === 'overview' && (
          <div className="animate-fade flex flex-col gap-6">
            {/* KPI Row */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                  <span>Upcoming Reservations</span>
                  <CalendarClock size={16} className="text-primary" />
                </div>
                <div className="text-2xl font-black tabular-nums">{upcomingBookings.length}</div>
                <div className="text-xs text-muted mt-1">Active & pending confirmation</div>
              </div>

              <div className="card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                  <span>Completed Trips</span>
                  <CheckCircle2 size={16} className="text-accent" />
                </div>
                <div className="text-2xl font-black tabular-nums">{completedBookings.length}</div>
                <div className="text-xs text-muted mt-1">Past parking sessions</div>
              </div>

              <div className="card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                  <span>Saved Locations</span>
                  <Heart size={16} className="text-danger" />
                </div>
                <div className="text-2xl font-black tabular-nums">{favoriteSlots.length}</div>
                <div className="text-xs text-muted mt-1">Bookmarked facilities</div>
              </div>

              <div className="card p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                  <span>Total Spend</span>
                  <CreditCard size={16} className="text-info" />
                </div>
                <div className="text-2xl font-black tabular-nums">₹{totalSpent.toLocaleString()}</div>
                <div className="text-xs text-muted mt-1">Confirmed & completed</div>
              </div>
            </div>

            {/* Next Upcoming Reservation */}
            {nextReservation ? (
              <div className="card p-5 flex flex-wrap items-center justify-between gap-4" style={{ borderLeft: '4px solid var(--accent)' }}>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="badge badge-success">Next Reservation</span>
                    <span className="text-xs text-muted tabular-nums">{nextReservation.invoiceNumber}</span>
                  </div>
                  <h3 className="text-lg font-bold">{nextReservation.slot?.name}</h3>
                  <p className="text-xs text-muted flex items-center gap-1 mt-1">
                    <MapPin size={13} /> {nextReservation.slot?.address}
                  </p>
                  <p className="text-xs font-semibold text-secondary flex items-center gap-1 mt-2">
                    <Clock size={13} />
                    {new Date(nextReservation.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {nextReservation.hours || 1}h
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPassBooking(nextReservation)} className="btn btn-outline btn-sm">
                    <QrCode size={15} /> Entry Pass
                  </button>
                  <Link to="/my-bookings" className="btn btn-primary btn-sm">
                    View All <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="card p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold mb-1">No upcoming reservations</h3>
                  <p className="text-sm text-muted">Search live parking availability near your destination and reserve a spot in seconds.</p>
                </div>
                <button type="button" onClick={() => switchTab('browse')} className="btn btn-primary btn-sm">
                  Find Parking <ArrowRight size={14} />
                </button>
              </div>
            )}

            {/* Recommended for You */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Sparkles size={18} className="text-accent" /> Recommended Nearby
                </h2>
                <button type="button" onClick={() => switchTab('browse')} className="text-sm font-semibold text-primary flex items-center gap-1">
                  Explore all {slots.length} spaces <ArrowRight size={14} />
                </button>
              </div>

              {loading ? (
                <SkeletonGrid count={3} />
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {recommendations.map((slot) => (
                    <SlotCard key={slot._id} slot={slot} distance={distances[slot._id]?.label} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* FIND PARKING TAB */}
        {view === 'browse' && (
          <div className="animate-fade">
            <SearchFilter onFilterChange={setFilters} hasUserLocation={hasGeo} />

            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="text-sm text-muted">
                Showing <span className="font-bold text-main tabular-nums">{filteredSlots.length}</span> parking facilities
              </div>

              <div className="tabs-container">
                <button
                  type="button"
                  onClick={() => setDisplayMode('split')}
                  className={`tab-btn flex items-center gap-1 ${displayMode === 'split' ? 'active' : ''}`}
                >
                  <Columns size={14} /> Split
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('grid')}
                  className={`tab-btn flex items-center gap-1 ${displayMode === 'grid' ? 'active' : ''}`}
                >
                  <ListIcon size={14} /> Grid
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('map')}
                  className={`tab-btn flex items-center gap-1 ${displayMode === 'map' ? 'active' : ''}`}
                >
                  <MapIcon size={14} /> Map
                </button>
              </div>
            </div>

            {loading ? (
              <SkeletonGrid count={6} />
            ) : filteredSlots.length === 0 ? (
              <div className="card text-center py-12">
                <Search size={36} className="text-muted mx-auto mb-3" />
                <h3 className="text-base font-bold mb-1">No parking spaces match your filters</h3>
                <p className="text-sm text-muted">Try widening your price range, distance, or clearing amenity filters.</p>
              </div>
            ) : displayMode === 'map' ? (
              <MapComponent slots={filteredSlots} userLocation={userLocation} height="540px" />
            ) : displayMode === 'split' ? (
              <div className="grid lg:grid-cols-3 gap-5 items-start">
                <div className="lg:col-span-2 grid md:grid-cols-2 gap-4">
                  {filteredSlots.map((slot) => (
                    <SlotCard key={slot._id} slot={slot} distance={distances[slot._id]?.label} />
                  ))}
                </div>
                <div className="sticky">
                  <MapComponent slots={filteredSlots} userLocation={userLocation} height="540px" />
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredSlots.map((slot) => (
                  <SlotCard key={slot._id} slot={slot} distance={distances[slot._id]?.label} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* SAVED LOCATIONS TAB */}
        {view === 'favorites' && (
          <div className="animate-fade">
            {favoriteSlots.length === 0 ? (
              <div className="card text-center py-12">
                <Heart size={36} className="text-muted mx-auto mb-3" />
                <h3 className="text-base font-bold mb-1">No Saved Parking Locations</h3>
                <p className="text-sm text-muted mb-5">
                  Tap the heart icon on any parking space to bookmark it for quick future bookings.
                </p>
                <button type="button" onClick={() => switchTab('browse')} className="btn btn-primary btn-sm">
                  Browse Parking Spaces
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {favoriteSlots.map((slot) => (
                  <SlotCard key={slot._id} slot={slot} distance={distances[slot._id]?.label} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* MESSAGES TAB */}
        {view === 'messages' && (
          <div className="animate-fade">
            <h2 className="text-lg font-bold mb-4">Messages with Facility Owners</h2>
            <ChatList onSelectUser={setSelectedChatUser} />
          </div>
        )}
      </div>
    </div>
  );
};

export default DriverDashboard;
