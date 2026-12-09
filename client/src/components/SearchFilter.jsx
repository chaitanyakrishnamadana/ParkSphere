import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { PARKING_TYPES, ALL_AMENITIES } from '../services/mockData';

const DEFAULT_FILTERS = {
  search: '',
  minPrice: 0,
  maxPrice: 250,
  availability: 'all', // all | available | high
  parkingType: 'ALL',
  maxDistance: 'any', // any | 2 | 5 | 10 | 25
  amenities: [],
  sortBy: 'recommended',
};

const SearchFilter = ({ onFilterChange, hasUserLocation = false }) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    onFilterChange(filters);
  }, [filters]);

  const update = (key, val) => setFilters((prev) => ({ ...prev, [key]: val }));

  const toggleAmenity = (am) => {
    setFilters((prev) => {
      const exists = prev.amenities.includes(am);
      return {
        ...prev,
        amenities: exists ? prev.amenities.filter((a) => a !== am) : [...prev.amenities, am],
      };
    });
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const activeFilterCount =
    (filters.parkingType !== 'ALL' ? 1 : 0) +
    (filters.availability !== 'all' ? 1 : 0) +
    (filters.maxDistance !== 'any' ? 1 : 0) +
    (filters.minPrice > 0 || filters.maxPrice < 250 ? 1 : 0) +
    filters.amenities.length;

  return (
    <div className="card mb-6">
      <div className="grid md:grid-cols-4 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="input-label">Location or Facility</label>
          <div className="relative">
            <Search
              size={16}
              className="text-muted"
              style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="input-field"
              style={{ paddingLeft: '2.3rem' }}
              placeholder="Search area, street, or parking name..."
              value={filters.search}
              onChange={(e) => update('search', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="input-label">Sort Results</label>
          <select
            className="input-field"
            value={filters.sortBy}
            onChange={(e) => update('sortBy', e.target.value)}
          >
            <option value="recommended">Recommended</option>
            <option value="distance">Nearest Distance</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
            <option value="availability">Most Available Spots</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className={`btn flex-1 ${expanded || activeFilterCount > 0 ? 'btn-primary' : 'btn-outline'}`}
          >
            <SlidersHorizontal size={15} />
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn btn-outline"
              title="Reset filters"
              aria-label="Reset filters"
            >
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div
          className="mt-4 pt-4 animate-fade"
          style={{ borderTop: '1px solid var(--border-color)' }}
        >
          <div className="grid md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="input-label">Parking Type</label>
              <select
                className="input-field"
                value={filters.parkingType}
                onChange={(e) => update('parkingType', e.target.value)}
              >
                <option value="ALL">All Types</option>
                {PARKING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="input-label">Availability</label>
              <select
                className="input-field"
                value={filters.availability}
                onChange={(e) => update('availability', e.target.value)}
              >
                <option value="all">All Facilities</option>
                <option value="available">Available Now (1+ spots)</option>
                <option value="high">High Capacity (5+ spots)</option>
              </select>
            </div>

            <div>
              <label className="input-label">
                Max Distance {!hasUserLocation && '(Default City Center)'}
              </label>
              <select
                className="input-field"
                value={filters.maxDistance}
                onChange={(e) => update('maxDistance', e.target.value)}
              >
                <option value="any">Any Distance</option>
                <option value="2">Within 2 km</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="25">Within 25 km</option>
              </select>
            </div>

            <div>
              <label className="input-label flex justify-between">
                <span>Price Range (/hr)</span>
                <span className="text-primary tabular-nums">
                  ₹{filters.minPrice} – ₹{filters.maxPrice}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={filters.maxPrice}
                  className="input-field"
                  value={filters.minPrice}
                  onChange={(e) => update('minPrice', Math.max(0, Number(e.target.value)))}
                  placeholder="Min"
                />
                <span className="text-muted">-</span>
                <input
                  type="number"
                  min={filters.minPrice}
                  max={1000}
                  className="input-field"
                  value={filters.maxPrice}
                  onChange={(e) => update('maxPrice', Math.max(filters.minPrice, Number(e.target.value)))}
                  placeholder="Max"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="input-label mb-2">Amenities</label>
            <div className="flex flex-wrap gap-2">
              {ALL_AMENITIES.map((am) => {
                const selected = filters.amenities.includes(am);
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
        </div>
      )}
    </div>
  );
};

export default SearchFilter;
