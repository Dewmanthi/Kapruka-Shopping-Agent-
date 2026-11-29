import React, { useState, useEffect } from "react";
import { CartItem, Recipient, Sender, Delivery } from "../types.js";
import { 
  User, Phone, MapPin, Calendar, FileText, Gift, CreditCard, Loader2, ArrowRight, CheckCircle2, Ticket
} from "lucide-react";

interface CheckoutFormProps {
  cart: CartItem[];
  currency: string;
  onOrderPlaced: (confirmation: any) => void;
  onCancel: () => void;
}

export const CheckoutForm: React.FC<CheckoutFormProps> = ({
  cart,
  currency = "LKR",
  onOrderPlaced,
  onCancel
}) => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [recipient, setRecipient] = useState<Recipient>({ name: "", phone: "" });
  const [sender, setSender] = useState<Sender>({ name: "", anonymous: false });
  const [giftMessage, setGiftMessage] = useState("");
  
  const [address, setAddress] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [citySuggestions, setCitySuggestions] = useState<string[]>([]);
  const [locationType, setLocationType] = useState<'house' | 'apartment' | 'office' | 'other'>("house");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [instructions, setInstructions] = useState("");

  // Delivery estimation state
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  const [deliveryAvailable, setDeliveryAvailable] = useState<boolean | null>(null);
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null);

  // Address lookup as user types
  useEffect(() => {
    if (cityInput.length < 2) {
      setCitySuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(cityInput)}`);
        const data = await res.json();
        if (data && data.cities) {
          setCitySuggestions(data.cities.map((c: any) => c.name));
        }
      } catch (err) {
        console.error("Failed to fetch cities:", err);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [cityInput]);

  // Check delivery when selection changes
  const handleSelectCity = async (city: string) => {
    setSelectedCity(city);
    setCityInput(city);
    setCitySuggestions([]);
    
    // Check delivery rate/status if we have a city and date
    await runDeliveryCheck(city, deliveryDate);
  };

  const handleDateChange = async (date: string) => {
    setDeliveryDate(date);
    if (selectedCity) {
      await runDeliveryCheck(selectedCity, date);
    }
  };

  const runDeliveryCheck = async (city: string, date: string) => {
    setCheckingDelivery(true);
    setDeliveryFee(null);
    setDeliveryAvailable(null);
    setDeliveryWarning(null);

    try {
      // Query the direct delivery check endpoint (bypass Gemini)
      const response = await fetch("/api/check-delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          delivery_date: date || undefined,
          product_id: cart[0]?.product?.id || undefined
        })
      });
      const data = await response.json();
      if (data && data.deliveryInfo) {
        const info = data.deliveryInfo;
        setDeliveryAvailable(info.available);
        setDeliveryFee(info.rate);
        if (info.perishable_warning) {
          setDeliveryWarning(info.perishable_warning);
        }
      } else {
        // Fallback
        setDeliveryAvailable(true);
        setDeliveryFee(350); // standard LKR delivery fee
      }
    } catch (err) {
      console.error("Delivery check error:", err);
      setDeliveryAvailable(true);
      setDeliveryFee(400); // safe fallback
    } finally {
      setCheckingDelivery(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      const finalCity = selectedCity || cityInput;
      setSelectedCity(finalCity);
      setCityInput(finalCity);
      
      // Run quick delivery check if not already selected/run
      if (!selectedCity) {
        await runDeliveryCheck(finalCity, deliveryDate);
      }
      setStep(3);
    } else if (step === 3) {
      await handleCheckoutSubmit(e);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);

    const finalCity = selectedCity || cityInput;

    const formattedCart = cart.map(item => ({
      product_id: item.product.id,
      quantity: item.quantity,
      icing_text: item.icing_text || undefined
    }));

    const checkoutPayload = {
      cart: formattedCart,
      recipient,
      delivery: {
        address,
        city: finalCity,
        location_type: locationType,
        date: deliveryDate,
        instructions: instructions || undefined
      },
      sender,
      gift_message: giftMessage || undefined,
      currency
    };

    try {
      // Direct order creation (bypass Gemini)
      const response = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checkoutPayload)
      });
      const data = await response.json();

      if (data && data.orderDetails) {
        // Record this order as a past purchase on the backend
        try {
          await fetch("/api/recent-orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              order_ref: data.orderDetails.order_ref,
              sender_name: sender.name,
              recipient_name: recipient.name,
              date: deliveryDate || new Date().toISOString().split("T")[0],
              status: "Processing",
              items: cart,
              delivery_city: finalCity,
              summary: {
                items_total: data.orderDetails.summary.items_total,
                delivery_fee: data.orderDetails.summary.delivery_fee,
                grand_total: data.orderDetails.summary.grand_total,
                currency: "LKR"
              }
            })
          });
        } catch (e) {
          console.error("Failed to record recent order on backend", e);
        }

        onOrderPlaced(data.orderDetails);
      } else {
        setError(data.error || "Could not complete the order placement. Please make sure the dates and cities are correct.");
      }
    } catch (err) {
      setError("Failed to reach checkout service. Please check your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  const cartTotal = cart.reduce((acc, item) => acc + (item.product.price.amount * item.quantity), 0);
  const totalLKR = cartTotal + (deliveryFee || 0);

  return (
    <div className="bg-slate-950/90 border border-white/10 rounded-3xl p-6 w-full max-w-md mx-auto shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-1.5 font-sans">
            <Gift className="h-4.5 w-4.5 text-indigo-400" />
            Guest Checkout
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">Kapruka Guest Order</p>
        </div>
        <button 
          onClick={onCancel}
          className="text-xs text-slate-400 hover:text-white underline font-mono"
        >
          Cancel
        </button>
      </div>

      {/* Progress timeline */}
      <div className="flex items-center gap-1 mb-6 text-xs font-mono text-slate-500">
        <span className={`${step >= 1 ? "text-white font-bold" : ""}`}>1. Recipient</span>
        <ArrowRight className="h-3 w-3" />
        <span className={`${step >= 2 ? "text-white font-bold" : ""}`}>2. Delivery</span>
        <ArrowRight className="h-3 w-3" />
        <span className={`${step >= 3 ? "text-white font-bold" : ""}`}>3. Sender & Gift</span>
      </div>

      <form onSubmit={handleFormSubmit}>
        {/* STEP 1: Recipient details */}
        {step === 1 && (
          <div className="space-y-4">
            <h4 className="font-semibold text-xs text-slate-300 uppercase tracking-wider font-mono">Recipient Information</h4>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  placeholder="Receiver's name"
                  value={recipient.name}
                  onChange={(e) => setRecipient({ ...recipient, name: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-sans transition-all"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Mobile Phone (Sri Lanka Format)</label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="tel"
                  required
                  placeholder="e.g. 0771234567"
                  value={recipient.phone}
                  onChange={(e) => setRecipient({ ...recipient, phone: e.target.value })}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-mono transition-all"
                />
              </div>
            </div>
            
            <button
              type="submit"
              className="w-full mt-6 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-indigo-600/35 border border-indigo-500/20"
            >
              Next Step: Shipping
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 2: Delivery & Destination */}
        {step === 2 && (
          <div className="space-y-4">
            <h4 className="font-semibold text-xs text-slate-300 uppercase tracking-wider font-mono">Delivery & Address</h4>
            
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Street Address</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  placeholder="No. of house, street, road..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-sans transition-all"
                />
              </div>
            </div>

            <div className="relative">
              <label className="block text-xs font-medium text-slate-400 mb-1">City Look-up</label>
              <input
                type="text"
                required
                placeholder="Type to search city (e.g. Colombo 03)"
                value={cityInput}
                onChange={(e) => {
                  setCityInput(e.target.value);
                  setSelectedCity("");
                }}
                className="w-full px-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-sans transition-all"
              />
              {citySuggestions.length > 0 && (
                <div className="absolute z-10 w-full bg-slate-900 border border-white/10 rounded-xl mt-1 shadow-2xl max-h-40 overflow-y-auto">
                  {citySuggestions.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => handleSelectCity(city)}
                      className="w-full text-left px-4 py-2 text-sm text-slate-200 hover:bg-white/10 transition-colors font-sans"
                    >
                      {city}
                    </button>
                  ))}
                </div>
              )}
              {selectedCity && (
                <span className="text-xs text-emerald-400 flex items-center gap-1 mt-1 font-medium font-sans">
                  ✓ Verified: {selectedCity}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Location Type</label>
                <select
                  value={locationType}
                  onChange={(e: any) => setLocationType(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-white/10 rounded-xl focus:border-indigo-400 focus:outline-none text-white font-sans"
                >
                  <option value="house">House</option>
                  <option value="apartment">Apartment</option>
                  <option value="office">Office</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Delivery Date</label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={deliveryDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-slate-900 border border-white/10 rounded-xl focus:outline-none text-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Delivery warning or fee calculation */}
            {checkingDelivery ? (
              <div className="flex items-center gap-1.5 text-xs text-slate-400 italic py-1">
                <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                Calculating delivery charge...
              </div>
            ) : deliveryAvailable !== null ? (
              <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono text-slate-400">Delivery Status:</span>
                  <span className={`font-medium ${deliveryAvailable ? "text-emerald-400" : "text-rose-400"}`}>
                    {deliveryAvailable ? "Available" : "Unavailable for selected date"}
                  </span>
                </div>
                {deliveryAvailable && deliveryFee !== null && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-mono text-slate-400">Shipping Rate:</span>
                    <span className="font-bold text-white">LKR {deliveryFee.toLocaleString()}</span>
                  </div>
                )}
                {deliveryWarning && (
                  <p className="text-[10px] text-amber-300 bg-amber-500/10 p-1.5 rounded border border-amber-500/20 mt-1.5 font-sans leading-relaxed">
                    ⚠️ {deliveryWarning}
                  </p>
                )}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Instructions (Optional)</label>
              <textarea
                placeholder="Gating codes, directions..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-sans h-16 resize-none transition-all"
              />
            </div>

            <div className="flex gap-2 font-sans">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 bg-white/10 hover:bg-white/20 text-white font-medium py-2 rounded-xl text-sm border border-white/10 transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={!cityInput || (deliveryAvailable === false)}
                className={`flex-1 font-medium py-2 rounded-xl text-sm transition-all ${
                  !cityInput || (deliveryAvailable === false)
                    ? "bg-white/5 text-slate-500 cursor-not-allowed border border-white/5"
                    : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/35 border border-indigo-500/20"
                }`}
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Sender Details & Gift Messaging */}
        {step === 3 && (
          <div className="space-y-4">
            <h4 className="font-semibold text-xs text-slate-300 uppercase tracking-wider font-mono">Gift message & Sender details</h4>
            
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Sender Name</label>
              <input
                type="text"
                required
                placeholder="Who is this gift from?"
                value={sender.name}
                onChange={(e) => setSender({ ...sender, name: e.target.value })}
                className="w-full px-4 py-2 text-sm bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-sans transition-all"
              />
            </div>

            <div className="flex items-center gap-2 py-1.5">
              <input
                type="checkbox"
                id="anonymous"
                checked={sender.anonymous}
                onChange={(e) => setSender({ ...sender, anonymous: e.target.checked })}
                className="rounded border-white/10 text-indigo-600 bg-white/5 focus:ring-0 focus:ring-offset-0 h-4 w-4"
              />
              <label htmlFor="anonymous" className="text-xs font-medium text-slate-300 select-none">
                Hide sender name on the physical gift card
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Gift Card Message (Max 300 chars)</label>
              <textarea
                placeholder="Write a sweet card message if this is a surprise gift..."
                value={giftMessage}
                maxLength={300}
                onChange={(e) => setGiftMessage(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white/5 border border-white/10 rounded-xl focus:border-indigo-400 focus:bg-white/10 focus:outline-none text-white font-sans h-20 resize-none transition-all"
              />
            </div>

            {/* ORDER SUMMARY */}
            <div className="pt-3 border-t border-white/10 space-y-1 text-xs">
              <div className="flex justify-between text-slate-400 font-mono">
                <span>Products Selected:</span>
                <span className="text-slate-200">LKR {cartTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-400 font-mono">
                <span>Shipping Fee ({selectedCity || cityInput || "LKR 350 flat"}):</span>
                <span className="text-slate-200">LKR {(deliveryFee || 350).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-white font-bold text-sm pt-2 border-t border-dashed border-white/15">
                <span>Grand Total:</span>
                <span className="text-indigo-300 font-extrabold text-sm">LKR {totalLKR.toLocaleString()}</span>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl font-sans">
                {error}
              </p>
            )}

            <div className="flex gap-2 font-sans">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 bg-white/10 hover:bg-white/20 text-white font-medium py-2.5 rounded-xl text-sm border border-white/10 transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-[2] bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/35 border border-indigo-500/20 disabled:bg-indigo-700/50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                    Placing Order...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4.5 w-4.5" />
                    Create Payment Link
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
