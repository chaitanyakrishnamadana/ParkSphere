import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Sparkles, Save } from 'lucide-react';
import api from '../services/api';
import { PARKING_TYPES, ALL_AMENITIES } from '../services/mockData';
import { useToast } from '../context/ToastContext';
import MapComponent from '../components/MapComponent';

const AddParking = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    description: '',
    parkingType: 'COVERED',
    totalSpots: '10',
    pricePerHour: '60',
    startTime: '06:00',
    endTime: '23:00',
    amenities: ['CCTV', 'Covered'],
    coordinates: [77.5946, 12.9716],
  });
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEditMode);
  const [suggestedPrice, setSuggestedPrice] = useState(null);

  useEffect(() => {
    if (isEditMode) {
      api
        .get(`/slots/${id}`)
        .then((res) => {
          const s = res.data;
          setFormData({
            name: s.name || '',
            address: s.address || '',
            description: s.description || '',
            parkingType: s.parkingType || 'COVERED',
            totalSpots: String(s.totalSpots || 10),
            pricePerHour: String(s.pricePerHour || 50),
            startTime: s.availability?.startTime || '06:00',
            endTime: s.availability?.endTime || '23:00',
            amenities: s.amenities || [],
            coordinates: s.coordinates || s.location?.coordinates || [77.5946, 12.9716],
          });
        })
        .catch(() => {
          showToast('Could not load parking space', 'error');
          navigate('/dashboard?view=spaces');
        })
        .finally(() => setFetching(false));
    }
  }, [id, isEditMode]);

  const fetchSmartSuggestion = async () => {
    try {
      const res = await api.get('/slots/smart-price');
      const price = res.data?.suggestedPrice || res.data || 65;
      setSuggestedPrice(price);
      setFormData((prev) => ({ ...prev, pricePerHour: String(price) }));
      showToast(`Applied recommended rate: ₹${price}/hr`, 'info');
    } catch {
      showToast('Could not calculate smart rate', 'error');
    }
  };

  const toggleAmenity = (am) => {
    setFormData((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(am)
        ? prev.amenities.filter((a) => a !== am)
        : [...prev.amenities, am],
    }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const payload = {
      name: formData.name,
      address: formData.address,
      description: formData.description,
      parkingType: formData.parkingType,
      totalSpots: Number(formData.totalSpots),
      pricePerHour: Number(formData.pricePerHour),
      availability: { startTime: formData.startTime, endTime: formData.endTime },
      amenities: formData.amenities,
      coordinates: formData.coordinates,
      location: { type: 'Point', coordinates: formData.coordinates },
    };

    try {
      if (isEditMode) {
        await api.put(`/slots/${id}`, payload);
        showToast('Parking location updated successfully', 'success');
      } else {
        await api.post('/slots', payload);
        showToast('Parking location published successfully', 'success');
      }
      navigate('/dashboard?view=spaces');
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to save parking location', 'error');
    }
    setLoading(false);
  };

  if (fetching) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="pt-header pb-12 min-h-screen">
      <div className="container max-w-4xl">
        <button
          type="button"
          onClick={() => navigate('/dashboard?view=spaces')}
          className="btn btn-outline btn-sm mb-5"
        >
          <ArrowLeft size={15} /> Back to Spaces
        </button>

        <div className="mb-6">
          <h1 className="text-2xl font-bold">
            {isEditMode ? 'Edit Parking Location' : 'Add New Parking Location'}
          </h1>
          <p className="text-sm text-muted">
            Configure location coordinates, hourly pricing, operating hours, and facility amenities.
          </p>
        </div>

        <form onSubmit={onSubmit} className="grid lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 card p-6 flex flex-col gap-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="input-label">Facility Name</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. MG Road Central Garage"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="input-label">Parking Type</label>
                <select
                  className="input-field"
                  value={formData.parkingType}
                  onChange={(e) => setFormData({ ...formData, parkingType: e.target.value })}
                >
                  {PARKING_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="input-label">Street Address</label>
              <textarea
                rows="2"
                className="input-field"
                placeholder="Full street address and landmark"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="input-label">Description & Entry Instructions</label>
              <textarea
                rows="3"
                className="input-field"
                placeholder="Mention height clearance, gate code, EV charger wattage, or shuttle info..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="input-label">Total Parking Spots</label>
                <input
                  type="number"
                  min="1"
                  className="input-field"
                  value={formData.totalSpots}
                  onChange={(e) => setFormData({ ...formData, totalSpots: e.target.value })}
                  required
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="input-label" style={{ marginBottom: 0 }}>
                    Hourly Rate (₹)
                  </label>
                  <button
                    type="button"
                    onClick={fetchSmartSuggestion}
                    className="text-xs font-semibold text-accent flex items-center gap-1"
                  >
                    <Sparkles size={12} /> Suggest Rate
                  </button>
                </div>
                <input
                  type="number"
                  min="10"
                  className="input-field"
                  value={formData.pricePerHour}
                  onChange={(e) => setFormData({ ...formData, pricePerHour: e.target.value })}
                  required
                />
                {suggestedPrice && (
                  <span className="text-xs text-muted">Dynamic benchmark: ₹{suggestedPrice}/hr</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="input-label">Opens At</label>
                <input
                  type="time"
                  className="input-field"
                  value={formData.startTime}
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="input-label">Closes At</label>
                <input
                  type="time"
                  className="input-field"
                  value={formData.endTime}
                  onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className="input-label mb-2">Facility Amenities</label>
              <div className="flex flex-wrap gap-2">
                {ALL_AMENITIES.map((am) => {
                  const selected = formData.amenities.includes(am);
                  return (
                    <button
                      key={am}
                      type="button"
                      onClick={() => toggleAmenity(am)}
                      className={`btn btn-sm ${selected ? 'btn-accent' : 'btn-outline'}`}
                      style={{ borderRadius: 'var(--radius-full)', fontSize: '0.78rem' }}
                    >
                      {am}
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg mt-2">
              <Save size={16} />
              {loading ? 'Saving...' : isEditMode ? 'Save Changes' : 'Publish Parking Location'}
            </button>
          </div>

          {/* Interactive Location Picker */}
          <div className="card p-4">
            <h3 className="text-sm font-bold flex items-center gap-1 mb-1">
              <MapPin size={15} className="text-accent" /> Pin Location on Map
            </h3>
            <p className="text-xs text-muted mb-3">
              Click anywhere on the map to set the exact GPS coordinates for drivers.
            </p>
            <MapComponent
              pickerMode
              pickedCoords={formData.coordinates}
              onPickLocation={(coords) => setFormData((prev) => ({ ...prev, coordinates: coords }))}
              height="300px"
            />
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
              <div>
                <label className="text-muted block mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  className="input-field"
                  value={formData.coordinates[1]}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      coordinates: [prev.coordinates[0], Number(e.target.value)],
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-muted block mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  className="input-field"
                  value={formData.coordinates[0]}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      coordinates: [Number(e.target.value), prev.coordinates[1]],
                    }))
                  }
                />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddParking;
