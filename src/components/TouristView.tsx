import React, { useState, useEffect } from 'react';
import { ShoppingBag, Clock, Check, X, ShieldAlert, Phone, Compass, User } from 'lucide-react';
import { Riad, Product, Order } from '../types.ts';

interface TouristViewProps {
  riads: Riad[];
  products: Product[];
  activeRiadSlug: string | null;
  onSelectRiad: (slug: string) => void;
}

export default function TouristView({ riads, products, activeRiadSlug, onSelectRiad }: TouristViewProps) {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState<boolean>(false);
  
  // Get or create unique Guest Device Token
  const [guestToken, setGuestToken] = useState<string>(() => {
    const existing = localStorage.getItem('riadsoq_guest_token');
    if (existing) return existing;
    const newToken = 'token_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
    localStorage.setItem('riadsoq_guest_token', newToken);
    return newToken;
  });

  // Load room number from query parameter if present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setRoomNumber(roomParam);
    }
  }, []);

  // Find currently active Riad
  const activeRiad = riads.find(r => r.slug === activeRiadSlug) || null;

  // Load guest orders
  const loadMyOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const all: Order[] = await res.json();
        const filtered = all.filter(o => o.guestToken === guestToken);
        setMyOrders(filtered);
      }
    } catch (err) {
      console.error('Failed to load my orders', err);
    }
  };

  useEffect(() => {
    loadMyOrders();
    const interval = setInterval(loadMyOrders, 5000); // Polling every 5s for live order updates
    return () => clearInterval(interval);
  }, [guestToken]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRiad) {
      setCheckoutError('Please select your Riad first.');
      return;
    }
    if (!selectedProduct) return;
    if (!name || !roomNumber || !guestPhone) {
      setCheckoutError('Please fill in all 3 checkout fields.');
      return;
    }

    setIsSubmitting(true);
    setCheckoutError(null);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestToken,
          guestName: name,
          roomNumber,
          guestPhone,
          productId: selectedProduct.id,
          riadId: activeRiad.id
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order.');
      }

      setCheckoutSuccess(true);
      setSelectedProduct(null);
      setName('');
      setRoomNumber('');
      setGuestPhone('');
      loadMyOrders();
    } catch (err: any) {
      setCheckoutError(err.message || 'An error occurred during checkout.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="tourist-app" className="min-h-screen bg-[#F9F7F2] text-[#1A1A1A] font-sans border-[12px] border-[#1A1A1A] border-t-0">
      {/* Dynamic Luxury Banner Header */}
      <header className="bg-[#1A1A1A] text-white py-12 px-6 text-center relative overflow-hidden border-b-2 border-[#1A1A1A]">
        {/* Decorative Arabesque Pattern background overlay */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#C5A059_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none"></div>
        
        <div className="max-w-2xl mx-auto relative z-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-none bg-white/5 border border-white/10 text-[#C5A059] font-serif text-3xl mb-4 shadow-sm">
            {activeRiad ? activeRiad.logo : 'RS'}
          </div>
          
          <h1 className="font-serif text-4xl font-normal tracking-tight mb-2 text-white italic">
            {activeRiad ? activeRiad.name : 'Riadsoq Marketplace'}
          </h1>
          <p className="text-[#C5A059] font-sans text-xs tracking-[0.25em] uppercase mb-4 font-semibold">
            Marhaba · Certified Authentic Moroccan Craft
          </p>
          <p className="text-white/70 text-sm max-w-md mx-auto leading-relaxed">
            Exclusive in-room boutique connected directly with local medina artisans. Premium items billed securely to your room.
          </p>

          {/* Riad Selector if none matched in query */}
          {!activeRiadSlug && (
            <div className="mt-8 bg-white/5 p-6 rounded-none border border-white/10 max-w-sm mx-auto text-left">
              <label className="block text-[9px] uppercase font-bold tracking-[0.2em] text-[#C5A059] mb-2">
                Identify Your Room Location:
              </label>
              <select 
                className="w-full bg-[#1A1A1A] border border-white/10 text-white rounded-none px-3 py-2 text-xs uppercase tracking-wider focus:outline-none focus:ring-1 focus:ring-[#C5A059]"
                onChange={(e) => onSelectRiad(e.target.value)}
                defaultValue=""
              >
                <option value="" disabled>-- Select partner Riad --</option>
                {riads.map(r => (
                  <option key={r.slug} value={r.slug} className="bg-[#1A1A1A] text-white">{r.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        {/* active order notification alerts */}
        {myOrders.length > 0 && (
          <section id="guest-tracker" className="mb-10">
            <div className="bg-white rounded-none border border-[#1A1A1A]/10 shadow-xs p-6">
              <h2 className="font-serif text-xl text-[#1A1A1A] italic mb-4 flex items-center gap-2 border-b border-[#1A1A1A]/10 pb-3">
                <Clock className="text-[#C5A059] w-5 h-5" /> Your Active In-Room Purchases
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {myOrders.map(order => (
                  <div key={order.id} className="p-4 rounded-none bg-[#F9F7F2] border border-[#1A1A1A]/10 flex justify-between items-center">
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[#1A1A1A]/40">Order #{order.id}</span>
                      <h4 className="font-bold text-[#1A1A1A] text-sm mt-0.5">{order.product.name}</h4>
                      <p className="text-[#1A1A1A]/60 text-xs mt-0.5">Room {order.roomNumber} · {order.product.price} DH</p>
                    </div>
                    <div>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-[10px] font-bold uppercase tracking-wider ${
                        order.status === 'PENDING' ? 'bg-amber-500 text-white' :
                        order.status === 'CONFIRMED' ? 'bg-indigo-600 text-white' :
                        order.status === 'DELIVERED' ? 'bg-[#059669] text-white' :
                        'bg-[#1A1A1A]/10 text-[#1A1A1A]/60'
                      }`}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Success Modal / Banner */}
        {checkoutSuccess && (
          <div className="mb-8 p-6 bg-emerald-50 rounded-none border border-emerald-200 text-center shadow-xs">
            <div className="w-12 h-12 rounded-none bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <Check className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-emerald-900">Request Received at Reception Desk!</h3>
            <p className="text-emerald-700 text-xs max-w-md mx-auto mt-2">
              Your request has been registered. The Riad front desk will verify this order with you face-to-face shortly. The item has been added as pending on your room bill.
            </p>
            <button 
              onClick={() => setCheckoutSuccess(false)}
              className="mt-4 px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-none text-xs font-bold uppercase tracking-widest transition-colors"
            >
              Back to Catalog
            </button>
          </div>
        )}

        {/* Catalog Section */}
        {activeRiad ? (
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#1A1A1A]/10 pb-4 mb-8">
              <div>
                <h2 className="font-serif text-2xl font-normal text-[#1A1A1A] italic">Curated Marrakech Artisanal Treasures</h2>
                <p className="text-[#1A1A1A]/60 text-xs mt-1">Certified authentic. Direct-from-source pricing, free of medina haggling exhaustion.</p>
              </div>
              <span className="text-[#1A1A1A]/40 font-mono text-[10px] uppercase tracking-widest mt-2 md:mt-0">
                Connected via {activeRiad.name}
              </span>
            </div>

            {/* Product Grid */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {products.map(product => (
                <div 
                  key={product.id} 
                  id={`product-card-${product.id}`}
                  className="bg-white rounded-none overflow-hidden border border-[#1A1A1A]/10 shadow-xs hover:shadow-md hover:border-[#1A1A1A]/20 transition-all flex flex-col group cursor-pointer"
                  onClick={() => {
                    setSelectedProduct(product);
                    setCheckoutError(null);
                  }}
                >
                  <div className="aspect-[4/3] bg-stone-100 relative overflow-hidden">
                    <img 
                      src={product.image} 
                      alt={product.name} 
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-3 right-3 bg-[#1A1A1A] text-white font-mono text-xs font-bold px-3 py-1 rounded-none shadow-sm">
                      {product.price} DH
                    </div>
                  </div>
                  
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[9px] font-bold text-[#C5A059] uppercase tracking-[0.2em] block mb-1">
                        Artisan: {product.artisanName.split(' ')[0]}
                      </span>
                      <h3 className="font-serif text-lg text-[#1A1A1A] group-hover:text-[#C5A059] transition-colors leading-tight">
                        {product.name}
                      </h3>
                      <p className="text-[#1A1A1A]/60 text-xs mt-2 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#1A1A1A]/5 flex items-center justify-between">
                      <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-widest">In Stock</span>
                      <span className="text-[10px] font-bold text-[#C5A059] group-hover:translate-x-1 transition-transform flex items-center gap-1 uppercase tracking-widest">
                        View Product <span className="text-xs">→</span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-none border border-[#1A1A1A]/10">
            <Compass className="w-12 h-12 text-[#C5A059] mx-auto mb-4" />
            <h3 className="font-serif text-xl font-medium text-[#1A1A1A] italic">Riad Verification Required</h3>
            <p className="text-[#1A1A1A]/60 text-xs max-w-md mx-auto mt-2 leading-relaxed">
              Please scan the QR stand in your room or select your specific Riad from the options above to unlock your certified in-room marketplace.
            </p>
          </div>
        )}
      </main>

      {/* Luxury Product Details Modal & Checkout Form */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-[#1A1A1A]/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#F9F7F2] w-full max-w-xl rounded-none overflow-hidden shadow-2xl border-4 border-[#1A1A1A] max-h-[95vh] flex flex-col animate-fade-in">
            {/* Header / Title */}
            <div className="px-6 py-4 border-b border-[#1A1A1A]/10 flex items-center justify-between bg-white">
              <div>
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#C5A059]">Moroccan Artisan Series</span>
                <h3 className="font-serif text-xl font-bold text-[#1A1A1A] italic">{selectedProduct.name}</h3>
              </div>
              <button 
                onClick={() => setSelectedProduct(null)}
                className="p-1 rounded-none hover:bg-[#1A1A1A]/5 text-[#1A1A1A]/40 hover:text-[#1A1A1A] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="overflow-y-auto p-6 space-y-6 flex-1">
              <div className="aspect-video bg-stone-100 rounded-none overflow-hidden relative shadow-inner">
                <img src={selectedProduct.image} alt={selectedProduct.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                <div className="absolute bottom-3 right-3 bg-[#1A1A1A] text-white font-mono text-sm font-bold px-4 py-1.5 rounded-none shadow-md">
                  {selectedProduct.price} DH
                </div>
              </div>

              {/* Storytelling */}
              <div>
                <h4 className="font-serif text-sm font-bold text-[#1A1A1A] mb-1 italic">Product Heritage & Story</h4>
                <p className="text-[#1A1A1A]/70 text-xs leading-relaxed">{selectedProduct.description}</p>
                <div className="mt-3 bg-white border border-[#1A1A1A]/10 rounded-none p-4 flex items-center justify-between text-[#1A1A1A] text-xs">
                  <div>
                    <span className="font-bold block text-[9px] uppercase text-[#C5A059] tracking-widest">Certified Artisan Partner</span>
                    <span className="font-serif font-bold text-[#1A1A1A] italic">{selectedProduct.artisanName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-none bg-[#C5A059]/10 text-[#C5A059] text-[9px] font-bold tracking-widest uppercase">
                    <Phone className="w-3 h-3" /> Certified Local
                  </div>
                </div>
              </div>

              {/* Checkout Form */}
              <form onSubmit={handleCheckout} className="border-t border-[#1A1A1A]/10 pt-6 space-y-4">
                <div className="bg-white border border-[#1A1A1A]/10 rounded-none p-5">
                  <h4 className="font-serif text-sm font-bold text-[#1A1A1A] mb-2 flex items-center gap-1.5 italic">
                    <ShoppingBag className="w-4 h-4 text-[#C5A059]" /> Billed Directly to Room Folio
                  </h4>
                  <p className="text-[11px] text-[#1A1A1A]/60 leading-relaxed mb-4">
                    Zero credit card risk. The front desk team will deliver the premium packaged item directly to your room door, adding the expense onto your checkout lodging bill.
                  </p>

                  {checkoutError && (
                    <div className="mb-4 p-3 bg-red-50 rounded-none border border-red-200 text-red-700 text-xs flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>{checkoutError}</div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1">Full Name</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Sarah Jenkins"
                        className="w-full text-xs bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#C5A059] focus:border-[#C5A059] text-[#1A1A1A]"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1">Room Number</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Room 3"
                        className="w-full text-xs bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#C5A059] focus:border-[#C5A059] text-[#1A1A1A] font-mono"
                        value={roomNumber}
                        onChange={(e) => setRoomNumber(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1">WhatsApp Phone</label>
                      <input 
                        type="tel" 
                        required
                        placeholder="+44 7123 45678"
                        className="w-full text-xs bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#C5A059] focus:border-[#C5A059] text-[#1A1A1A] font-mono"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="flex-1 bg-white hover:bg-[#1A1A1A]/5 border border-[#1A1A1A]/15 text-[#1A1A1A] rounded-none py-3 text-xs font-bold uppercase tracking-widest transition-colors"
                  >
                    Keep Browsing
                  </button>
                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 bg-[#1A1A1A] hover:bg-[#1A1A1A]/90 text-white rounded-none py-3 text-xs font-bold uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Requesting...' : 'Place Room Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
