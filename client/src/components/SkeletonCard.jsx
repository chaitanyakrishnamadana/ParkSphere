import React from 'react';

export const SkeletonCard = () => (
  <div className="card">
    <div className="flex justify-between items-start mb-4">
      <div className="flex-1">
        <div className="skeleton-shimmer mb-2" style={{ height: '18px', width: '68%' }} />
        <div className="skeleton-shimmer" style={{ height: '13px', width: '48%' }} />
      </div>
      <div className="skeleton-shimmer" style={{ height: '24px', width: '64px', borderRadius: '999px' }} />
    </div>
    <div className="skeleton-shimmer mb-4" style={{ height: '28px', width: '90px' }} />
    <div className="grid grid-cols-2 gap-3 mb-4">
      <div className="skeleton-shimmer" style={{ height: '52px', borderRadius: '8px' }} />
      <div className="skeleton-shimmer" style={{ height: '52px', borderRadius: '8px' }} />
    </div>
    <div className="skeleton-shimmer" style={{ height: '38px', borderRadius: '8px' }} />
  </div>
);

export const SkeletonGrid = ({ count = 6 }) => (
  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);

export const SkeletonList = ({ count = 4 }) => (
  <div className="flex flex-col gap-3">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="card p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="skeleton-shimmer" style={{ width: '40px', height: '40px', borderRadius: '50%' }} />
          <div className="flex-1">
            <div className="skeleton-shimmer mb-2" style={{ height: '15px', width: '40%' }} />
            <div className="skeleton-shimmer" style={{ height: '12px', width: '65%' }} />
          </div>
        </div>
        <div className="skeleton-shimmer" style={{ width: '90px', height: '30px', borderRadius: '6px' }} />
      </div>
    ))}
  </div>
);
