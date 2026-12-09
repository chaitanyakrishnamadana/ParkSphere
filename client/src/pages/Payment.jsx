import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CreditCard, Smartphone, Wallet, CheckCircle2, Lock, ArrowLeft, QrCode } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import ReceiptModal from '../components/ReceiptModal';

const Payment = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { slot, bookingDraft } = location.state || {};

  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [upiId, setUpiId] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [showPass, setShowPass] = useState(false);

  if (!slot) {
    return (
      <div className="pt-header flex flex-col items-center justify-center min-h-screen text-center p-4">
        <p className="text-muted mb-4">No active reservation session found.</p>
        <button type="button" onClick={() => navigate('/dashboard')} className="btn btn-primary">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const draft = bookingDraft || {
    slotId: slot._id,
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 3600000).toISOString(),
    hours: 1,
    totalAmount: slot.smartPrice || slot.pricePerHour || 50,
    vehicleNumber: '',
  };

  const subtotal = Number(draft.totalAmount || slot.pricePerHour || 50);
  const gst = Math.round(subtotal * 0.18);
  const grandTotal = draft.grandTotal || subtotal + gst;

  const handlePayment = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/bookings', {
        slotId: draft.slotId,
        startTime: draft.startTime,
        endTime: draft.endTime,
        hours: draft.hours,
        totalAmount: subtotal,
        vehicleNumber: draft.vehicleNumber,
        paymentMethod,
      });
      setConfirmedBooking(res.data);
      showToast('Reservation submitted and payment processed.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Checkout failed. Please try again.', 'error');
    }
    setLoading(false);
  };

  if (confirmedBooking) {
    return (
      <div className="pt-header pb-12 min-h-screen flex items-center justify-center p-4">
        {showPass && (
          <ReceiptModal booking={confirmedBooking} onClose={() => setShowPass(false)} />
        )}
        <div className="card max-w-lg w-full p-8 text-center animate-slide-in">
          <div
            className="mx-auto mb-4 flex items-center justify-center"
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'var(--success-bg)',
              color: 'var(--success)',
            }}
          >
            <CheckCircle2 size={30} />
          </div>
          <h2 className="text-2xl font-bold mb-2">Reservation Confirmed</h2>
          <p className="text-sm text-muted mb-6">
            Your parking bay at <span className="font-semibold text-main">{slot.name}</span> is reserved ({confirmedBooking.invoiceNumber}).
          </p>

          <div
            className="p-4 rounded-lg text-left text-sm mb-6 flex flex-col gap-2"
            style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
          >
            <div className="flex justify-between">
              <span className="text-muted">Check-in</span>
              <span className="font-semibold">{new Date(draft.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Duration</span>
              <span className="font-semibold">{draft.hours} hr{draft.hours > 1 ? 's' : ''}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Total Paid (incl. GST)</span>
              <span className="font-bold text-primary tabular-nums">₹{grandTotal}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            <button type="button" onClick={() => setShowPass(true)} className="btn btn-accent flex-1">
              <QrCode size={16} /> Entry QR Pass
            </button>
            <button type="button" onClick={() => navigate('/my-bookings')} className="btn btn-primary flex-1">
              My Bookings
            </button>
            <button type="button" onClick={() => navigate('/dashboard')} className="btn btn-outline flex-1">
              Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-header pb-12 min-h-screen">
      <div className="container max-w-4xl">
        <button
          type="button"
          onClick={() => navigate(`/book/${slot._id}`)}
          className="btn btn-outline btn-sm mb-5"
        >
          <ArrowLeft size={15} /> Edit Reservation Details
        </button>

        <div className="grid md:grid-cols-5 gap-6 items-start">
          {/* Summary */}
          <div className="md:col-span-2 card p-5">
            <h2 className="text-base font-bold mb-4">Order Summary</h2>
            <div className="mb-4 pb-4" style={{ borderBottom: '1px solid var(--border-color)' }}>
              <div className="font-bold text-sm">{slot.name}</div>
              <div className="text-xs text-muted mt-1">{slot.address}</div>
            </div>

            <div className="flex flex-col gap-2 text-sm mb-4">
              <div className="flex justify-between">
                <span className="text-muted">Check-in</span>
                <span className="font-medium">{new Date(draft.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Duration</span>
                <span className="font-medium">{draft.hours} hr{draft.hours > 1 ? 's' : ''}</span>
              </div>
              {draft.vehicleNumber && (
                <div className="flex justify-between">
                  <span className="text-muted">Vehicle</span>
                  <span className="font-medium">{draft.vehicleNumber}</span>
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg text-sm" style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
              <div className="flex justify-between mb-1">
                <span className="text-muted">Parking Subtotal</span>
                <span className="tabular-nums">₹{subtotal}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-muted">GST (18%)</span>
                <span className="tabular-nums">₹{gst}</span>
              </div>
              <hr className="divider" />
              <div className="flex justify-between font-bold text-base">
                <span>Total</span>
                <span className="text-primary tabular-nums">₹{grandTotal}</span>
              </div>
            </div>
          </div>

          {/* Payment Form */}
          <div className="md:col-span-3 card p-6">
            <h2 className="text-base font-bold mb-4">Payment Method</h2>

            <div className="grid grid-cols-3 gap-2 mb-5">
              {[
                { id: 'CARD', label: 'Card', icon: CreditCard },
                { id: 'UPI', label: 'UPI', icon: Smartphone },
                { id: 'WALLET', label: 'Wallet', icon: Wallet },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                  >
                    <Icon size={15} /> {m.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handlePayment}>
              {paymentMethod === 'CARD' && (
                <>
                  <div className="input-group">
                    <label className="input-label">Cardholder Name</label>
                    <input
                      type="text"
                      required
                      className="input-field"
                      placeholder="Alex Morgan"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Card Number</label>
                    <input
                      type="text"
                      required
                      maxLength={19}
                      className="input-field"
                      placeholder="4532 •••• •••• 8821"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="input-label">Expiry Date</label>
                      <input
                        type="text"
                        required
                        maxLength={5}
                        className="input-field"
                        placeholder="MM/YY"
                        value={expiry}
                        onChange={(e) => setExpiry(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="input-label">CVV</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        className="input-field"
                        placeholder="•••"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              {paymentMethod === 'UPI' && (
                <div className="input-group">
                  <label className="input-label">UPI ID</label>
                  <input
                    type="text"
                    required
                    className="input-field"
                    placeholder="username@upi"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                </div>
              )}

              {paymentMethod === 'WALLET' && (
                <div
                  className="p-4 rounded-lg mb-4 text-sm text-secondary"
                  style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
                >
                  Amount ₹{grandTotal} will be billed to your linked ParkSphere Corporate / Personal Wallet.
                </div>
              )}

              <button type="submit" disabled={loading} className="btn btn-accent btn-lg w-full mt-2">
                {loading ? 'Processing Payment...' : `Pay ₹${grandTotal} & Confirm`}
              </button>

              <p className="text-center text-xs text-muted mt-3 flex items-center justify-center gap-1">
                <Lock size={12} /> Encrypted checkout · Instant invoice & QR entry pass
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Payment;
