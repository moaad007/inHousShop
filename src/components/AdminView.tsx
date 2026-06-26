import React, { useState, useEffect } from 'react';
import { Lock, LogOut, Check, ShoppingCart, Plus, Edit, Trash2, Phone, DollarSign, ArrowUpRight, TrendingUp, Landmark, Layers, ShoppingBag, ShieldAlert, QrCode, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Riad, Product, Order, AnalyticsData } from '../types.ts';

interface AdminViewProps {
  riads: Riad[];
  products: Product[];
  onRefreshData: () => void;
}

export default function AdminView({ riads, products, onRefreshData }: AdminViewProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('riadsoq_admin_token'));
  const [loginError, setLoginError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'pipeline' | 'financials' | 'catalog' | 'riads' | 'qrcodes'>('pipeline');

  // QR Code Generator States
  const [selectedRiadQr, setSelectedRiadQr] = useState<string>('');
  const [roomNumberQr, setRoomNumberQr] = useState<string>('');

  useEffect(() => {
    if (riads.length > 0 && !selectedRiadQr) {
      setSelectedRiadQr(riads[0].slug);
    }
  }, [riads]);

  // CRUD Forms States
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [productForm, setProductForm] = useState({
    name: '', description: '', price: '', wholesaleCost: '', artisanName: '', artisanPhone: '', image: ''
  });

  const [editingRiad, setEditingRiad] = useState<Riad | null>(null);
  const [isRiadFormOpen, setIsRiadFormOpen] = useState(false);
  const [riadForm, setRiadForm] = useState({
    name: '', slug: '', logo: '', commission: '', username: '', password: ''
  });

  const [formError, setFormError] = useState<string | null>(null);

  const checkSession = async (token: string) => {
    try {
      const res = await fetch('/api/admin/session', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.authenticated) {
        setIsAuthenticated(true);
        loadAdminData(token);
      } else {
        setIsAuthenticated(false);
        localStorage.removeItem('riadsoq_admin_token');
      }
    } catch {
      setIsAuthenticated(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      checkSession(authToken);
    }
  }, [authToken]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('riadsoq_admin_token', data.token);
        setAuthToken(data.token);
        setIsAuthenticated(true);
        loadAdminData(data.token);
      } else {
        setLoginError(data.error || 'Login failed.');
      }
    } catch {
      setLoginError('Could not connect to authentication server.');
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
    } catch (err) {
      console.error(err);
    }
    localStorage.removeItem('riadsoq_admin_token');
    setAuthToken(null);
    setIsAuthenticated(false);
  };

  const loadAdminData = async (token = authToken) => {
    if (!token) return;
    try {
      // 1. Load city-wide orders
      const ordersRes = await fetch('/api/orders');
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData);
      }
      // 2. Load financial analytics
      const analyticsRes = await fetch('/api/analytics');
      if (analyticsRes.ok) {
        const analyticsData = await analyticsRes.json();
        setAnalytics(analyticsData);
      }
    } catch (err) {
      console.error('Failed to load admin logs', err);
    }
  };

  useEffect(() => {
    if (isAuthenticated && authToken) {
      loadAdminData();
      const interval = setInterval(() => loadAdminData(), 5000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, authToken]);

  const triggerWhatsAppArtisan = (order: Order) => {
    const cleanPhone = order.product.artisanPhone.replace(/\s+/g, '').replace('+', '');
    const message = `Salam ${order.product.artisanName}, we have a confirmed order for "${order.product.name}" from ${order.riad.name} (Room ${order.roomNumber}). Our runner is on the way to pick it up for ${order.product.wholesaleCost} DH. Please have it ready for packaging! Shokran.`;
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
    const method = editingProduct ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(productForm)
      });
      const data = await res.json();
      if (res.ok) {
        setIsProductFormOpen(false);
        setEditingProduct(null);
        setProductForm({ name: '', description: '', price: '', wholesaleCost: '', artisanName: '', artisanPhone: '', image: '' });
        onRefreshData();
        loadAdminData();
      } else {
        setFormError(data.error || 'Failed to submit product.');
      }
    } catch {
      setFormError('Network communication error.');
    }
  };

  const handleRiadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const url = editingRiad ? `/api/riads/${editingRiad.id}` : '/api/riads';
    const method = editingRiad ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(riadForm)
      });
      const data = await res.json();
      if (res.ok) {
        setIsRiadFormOpen(false);
        setEditingRiad(null);
        setRiadForm({ name: '', slug: '', logo: '', commission: '', username: '', password: '' });
        onRefreshData();
        loadAdminData();
      } else {
        setFormError(data.error || 'Failed to submit Riad.');
      }
    } catch {
      setFormError('Network communication error.');
    }
  };

  const deleteProduct = async (id: number) => {
    if (!confirm('Are you sure you want to delete this artisan product?')) return;
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (res.ok) {
        onRefreshData();
        loadAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteRiad = async (id: number) => {
    if (!confirm('Are you sure you want to delete this partner Riad?')) return;
    try {
      const res = await fetch(`/api/riads/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (res.ok) {
        onRefreshData();
        loadAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const updateOrderStatus = async (orderId: number, status: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        loadAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div id="admin-login-screen" className="min-h-screen bg-[#F9F7F2] flex items-center justify-center p-4 relative overflow-hidden border-[12px] border-[#1A1A1A]">
        {/* Arabian star-grid visual background */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#C5A059_1.5px,transparent_1.5px)] [background-size:24px_24px] pointer-events-none"></div>

        <div className="w-full max-w-md bg-white rounded-none border border-[#1A1A1A] p-8 shadow-md relative z-10 text-[#1A1A1A]">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-[#C5A059]/10 border border-[#C5A059]/30 rounded-none flex items-center justify-center mx-auto text-[#C5A059] mb-3 shadow-inner">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-2xl font-bold tracking-tight italic">Riadsoq Admin Portal</h2>
            <p className="text-[#C5A059] text-[9px] mt-1 uppercase tracking-[0.2em] font-sans font-bold">Authentic Settlement System</p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-50 rounded-none border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1">Username</label>
              <input 
                type="text" 
                required
                className="w-full bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3.5 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 focus:ring-[#C5A059] font-mono"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1">Password</label>
              <input 
                type="password" 
                required
                className="w-full bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3.5 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 focus:ring-[#C5A059] font-mono"
                placeholder="admin123"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button 
              type="submit" 
              className="w-full py-3 bg-[#1A1A1A] hover:bg-[#1A1A1A]/90 text-white font-bold uppercase text-xs tracking-widest rounded-none transition-all shadow-sm mt-6"
            >
              Unlock Dashboard
            </button>
          </form>

          <p className="text-center text-[10px] text-[#1A1A1A]/50 mt-6 leading-relaxed">
            Authorized admin credentials only. Default access seeded as <strong className="text-[#1A1A1A] font-bold">admin / admin123</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div id="admin-dashboard" className="min-h-screen bg-[#F9F7F2] text-[#1A1A1A] flex flex-col font-sans border-[12px] border-[#1A1A1A] border-t-0">
      
      {/* Master Admin Header */}
      <header className="bg-[#1A1A1A] text-white border-b border-[#1A1A1A]/10 px-8 py-5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-white/5 border border-white/10 rounded-none flex items-center justify-center font-serif text-lg font-bold text-[#C5A059]">
            R
          </div>
          <div>
            <h1 className="font-serif text-lg font-normal tracking-tight text-white italic">Riadsoq Master Dashboard</h1>
            <span className="text-[9px] font-sans text-white/50 uppercase tracking-[0.25em] font-semibold">Active City-Wide Runner Controller</span>
          </div>
        </div>

        <button 
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-none text-xs font-bold uppercase tracking-wider transition-colors border border-white/10"
        >
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </header>

      {/* Admin Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-6 animate-fade-in">
        
        {/* Financial Overview Cards */}
        {analytics && (
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <div className="bg-white p-5 rounded-none border border-[#1A1A1A]/10 flex justify-between items-start shadow-xs">
              <div>
                <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest block">Delivered Gross</span>
                <h3 className="font-mono text-2xl font-bold mt-1 text-[#1A1A1A]">{analytics.financials.grossRevenue} DH</h3>
                <span className="text-[10px] text-[#1A1A1A]/40">Retail customer cash flow</span>
              </div>
              <div className="w-9 h-9 bg-[#1A1A1A]/5 rounded-none flex items-center justify-center text-[#1A1A1A]/60"><ShoppingBag className="w-4 h-4" /></div>
            </div>

            <div className="bg-white p-5 rounded-none border border-[#1A1A1A]/10 flex justify-between items-start shadow-xs">
              <div>
                <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest block">Wholesale Costs Paid</span>
                <h3 className="font-mono text-2xl font-bold mt-1 text-amber-600">-{analytics.financials.totalWholesale} DH</h3>
                <span className="text-[10px] text-[#1A1A1A]/40">Direct artisan payments</span>
              </div>
              <div className="w-9 h-9 bg-amber-50 rounded-none flex items-center justify-center text-amber-600/10 text-amber-600"><DollarSign className="w-4 h-4" /></div>
            </div>

            <div className="bg-white p-5 rounded-none border border-[#1A1A1A]/10 flex justify-between items-start shadow-xs">
              <div>
                <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest block">Riad Cut Paid Out</span>
                <h3 className="font-mono text-2xl font-bold mt-1 text-[#C5A059]">{analytics.financials.totalCommission} DH</h3>
                <span className="text-[10px] text-[#1A1A1A]/40">Affiliated Riad commissions</span>
              </div>
              <div className="w-9 h-9 bg-[#C5A059]/10 rounded-none flex items-center justify-center text-[#C5A059]"><Landmark className="w-4 h-4" /></div>
            </div>

            <div className="bg-[#059669]/5 p-5 rounded-none border border-[#059669]/20 flex justify-between items-start shadow-xs">
              <div>
                <span className="text-[9px] uppercase font-bold text-[#059669] tracking-widest block">Runner Net Profit</span>
                <h3 className="font-mono text-2xl font-bold mt-1 text-[#059669]">+{analytics.financials.netProfit} DH</h3>
                <span className="text-[10px] text-[#059669]/70">Pure pocket revenue</span>
              </div>
              <div className="w-9 h-9 bg-[#059669]/10 rounded-none flex items-center justify-center text-[#059669]"><ArrowUpRight className="w-4 h-4" /></div>
            </div>
          </div>
        )}

        {/* Tab Sub-Selector */}
        <div className="border-b border-[#1A1A1A]/10 flex flex-wrap gap-1.5 pb-px">
          <button 
            onClick={() => { setActiveSubTab('pipeline'); loadAdminData(); }}
            className={`px-5 py-3 rounded-t-none text-[10px] font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeSubTab === 'pipeline' 
                ? 'bg-white text-[#C5A059] border-b-[#C5A059] font-bold shadow-xs' 
                : 'text-[#1A1A1A]/50 border-b-transparent hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            Live Orders Pipeline ({orders.length})
          </button>
          
          <button 
            onClick={() => setActiveSubTab('financials')}
            className={`px-5 py-3 rounded-t-none text-[10px] font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeSubTab === 'financials' 
                ? 'bg-white text-[#C5A059] border-b-[#C5A059] font-bold shadow-xs' 
                : 'text-[#1A1A1A]/50 border-b-transparent hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            Master Ledger Accounting
          </button>

          <button 
            onClick={() => setActiveSubTab('catalog')}
            className={`px-5 py-3 rounded-t-none text-[10px] font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeSubTab === 'catalog' 
                ? 'bg-white text-[#C5A059] border-b-[#C5A059] font-bold shadow-xs' 
                : 'text-[#1A1A1A]/50 border-b-transparent hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            Artisan Catalog Manager ({products.length})
          </button>

          <button 
            onClick={() => setActiveSubTab('riads')}
            className={`px-5 py-3 rounded-t-none text-[10px] font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeSubTab === 'riads' 
                ? 'bg-white text-[#C5A059] border-b-[#C5A059] font-bold shadow-xs' 
                : 'text-[#1A1A1A]/50 border-b-transparent hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            Riad Affiliates Onboarding ({riads.length})
          </button>

          <button 
            onClick={() => setActiveSubTab('qrcodes')}
            className={`px-5 py-3 rounded-t-none text-[10px] font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeSubTab === 'qrcodes' 
                ? 'bg-white text-[#C5A059] border-b-[#C5A059] font-bold shadow-xs' 
                : 'text-[#1A1A1A]/50 border-b-transparent hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            Room QR Code Generator
          </button>
        </div>

        {/* Sub Tab Frame Area */}
        <div className="bg-white border border-[#1A1A1A]/10 rounded-none p-6 shadow-xs">
          
          {/* Active Orders Pipeline */}
          {activeSubTab === 'pipeline' && (
            <div>
              <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">City-Wide Runner Dispatch Command</h2>
                  <p className="text-[#1A1A1A]/50 text-xs mt-0.5 font-sans">Trigger manual WhatsApp alerts to artisans when the front desk confirms guests purchases.</p>
                </div>
              </div>

              {orders.length === 0 ? (
                <div className="text-center py-12 text-[#1A1A1A]/40 text-xs">No active orders placed across the city network today.</div>
              ) : (
                <div className="space-y-4">
                  {orders.map(order => (
                    <div 
                      key={order.id} 
                      className={`p-5 rounded-none border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all ${
                        order.status === 'PENDING' ? 'bg-[#F9F7F2]/40 border-[#1A1A1A]/10' :
                        order.status === 'CONFIRMED' ? 'bg-[#C5A059]/5 border-[#C5A059]/20' :
                        order.status === 'DELIVERED' ? 'bg-[#059669]/5 border-[#059669]/20' :
                        'bg-[#1A1A1A]/5 border-[#1A1A1A]/5 opacity-60'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-none text-[9px] font-bold uppercase tracking-wider ${
                            order.status === 'PENDING' ? 'bg-amber-50 text-white' :
                            order.status === 'CONFIRMED' ? 'bg-indigo-600 text-white' :
                            order.status === 'DELIVERED' ? 'bg-[#059669] text-white' :
                            'bg-[#1A1A1A]/10 text-[#1A1A1A]/50'
                          }`}>
                            {order.status}
                          </span>
                          <span className="font-mono text-[9px] text-[#1A1A1A]/40 uppercase tracking-widest font-bold">Order ID: #{order.id} · {new Date(order.createdAt).toLocaleString()}</span>
                        </div>

                        <h3 className="font-serif text-lg font-bold text-[#1A1A1A] italic">
                          {order.product.name}
                        </h3>

                        <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-3 text-xs text-[#1A1A1A]/70">
                          <div>
                            <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-wider block">Riad & Room:</span>
                            <span className="font-bold text-[#1A1A1A]">{order.riad.name}</span> · <span className="font-mono text-[#1A1A1A] bg-[#F9F7F2] border border-[#1A1A1A]/15 px-2 py-0.5 rounded-none text-[11px] font-bold">{order.roomNumber}</span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-wider block">Guest Profile:</span>
                            <span className="text-[#1A1A1A] font-bold">{order.guestName}</span> · <span className="font-mono text-[11px] text-[#1A1A1A]/60">{order.guestPhone}</span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-wider block">Artisan & Deal:</span>
                            <span className="font-bold text-[#1A1A1A]">{order.product.artisanName}</span> · <span className="font-mono font-bold text-amber-600">{order.product.wholesaleCost} DH cost</span>
                          </div>
                        </div>
                      </div>

                      {/* Interactive Dispatch Buttons */}
                      <div className="flex flex-wrap items-center gap-2 lg:self-center">
                        
                        {/* WhatsApp dispatch is primed only on Confirmed orders! */}
                        {order.status === 'CONFIRMED' && (
                          <button 
                            onClick={() => triggerWhatsAppArtisan(order)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#25D366] hover:bg-[#20ba59] text-white rounded-none text-xs font-bold uppercase tracking-wider transition-all shadow-xs"
                          >
                            <Phone className="w-3.5 h-3.5 fill-current" /> Dispatch Artisan (WhatsApp)
                          </button>
                        )}

                        <div className="flex gap-1.5">
                          {order.status === 'PENDING' && (
                            <button 
                              onClick={() => updateOrderStatus(order.id, 'CONFIRMED')}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-none text-xs font-bold uppercase tracking-wider transition-colors"
                            >
                              Verify
                            </button>
                          )}
                          {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
                            <>
                              <button 
                                onClick={() => updateOrderStatus(order.id, 'DELIVERED')}
                                className="px-3 py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded-none text-xs font-bold uppercase tracking-wider transition-colors"
                              >
                                Mark Delivered
                              </button>
                              <button 
                                onClick={() => updateOrderStatus(order.id, 'CANCELLED')}
                                className="px-3 py-1.5 bg-white hover:bg-red-50 text-red-600 rounded-none text-xs font-bold border border-red-100 uppercase tracking-wider"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                        
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Master Ledger Accounting */}
          {activeSubTab === 'financials' && (
            <div>
              <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Live Consolidated Runner Ledger</h2>
                  <p className="text-[#1A1A1A]/50 text-xs mt-0.5">Physical cash dispatch tracker showing exact retail margins, wholesale payouts, and net profits.</p>
                </div>
              </div>

              {/* Settle-by-Settle Cash Logs */}
              <div className="space-y-4">
                <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-widest block">Delivered Purchases Audit Logs</span>
                
                {orders.filter(o => o.status === 'DELIVERED').length === 0 ? (
                  <div className="text-center py-10 text-[#1A1A1A]/40 text-xs">No settled deliveries recorded in database ledger yet.</div>
                ) : (
                  <div className="space-y-3">
                    {orders.filter(o => o.status === 'DELIVERED').map(order => {
                      const commValue = order.product.price * order.riad.commission;
                      const netProfit = order.product.price - order.product.wholesaleCost - commValue;
                      return (
                        <div key={order.id} className="p-4 bg-[#F9F7F2]/50 rounded-none border border-[#1A1A1A]/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-2xs">
                          <div>
                            <span className="font-mono text-[9px] text-[#1A1A1A]/40 font-bold uppercase tracking-widest">TX-DELIVERY-#{order.id}</span>
                            <h4 className="font-serif font-bold text-[#1A1A1A] text-sm italic mt-0.5">{order.product.name}</h4>
                            <p className="text-[#1A1A1A]/60 text-xs">Delivered to room {order.roomNumber} at {order.riad.name}</p>
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                            <div className="text-right">
                              <span className="text-[9px] text-[#1A1A1A]/40 uppercase block font-sans font-bold tracking-wider">Wholesale Cost</span>
                              <span className="text-amber-600 font-bold">-{order.product.wholesaleCost} DH</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] text-[#1A1A1A]/40 uppercase block font-sans font-bold tracking-wider">Riad {order.riad.commission * 100}% Cut</span>
                              <span className="text-[#C5A059] font-bold">-{commValue.toFixed(0)} DH</span>
                            </div>
                            <div className="text-right bg-[#059669]/5 px-3 py-1.5 rounded-none border border-[#059669]/20">
                              <span className="text-[9px] text-[#059669] uppercase block font-sans font-bold tracking-wider font-mono">Net Profit</span>
                              <span className="text-[#059669] font-bold">+{netProfit.toFixed(0)} DH</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Artisan Catalog CRUD Manager */}
          {activeSubTab === 'catalog' && (
            <div>
              <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Artisan Product Optimization Engine</h2>
                  <p className="text-[#1A1A1A]/50 text-xs mt-0.5">Manage studio listings, configure wholesale costs, retail pricing, and artisan phone lines.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingProduct(null);
                    setProductForm({ name: '', description: '', price: '', wholesaleCost: '', artisanName: '', artisanPhone: '', image: '' });
                    setIsProductFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1A1A1A] hover:bg-[#1A1A1A]/90 text-white rounded-none text-xs font-bold uppercase tracking-wider"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Product
                </button>
              </div>

              {isProductFormOpen && (
                <form onSubmit={handleProductSubmit} className="mb-8 p-5 bg-[#F9F7F2] rounded-none border border-[#1A1A1A]/15 space-y-4">
                  <h3 className="font-serif text-sm font-bold text-[#1A1A1A] mb-2 italic">{editingProduct ? 'Edit Artisan Listing' : 'Create New Artisan Listing'}</h3>
                  
                  {formError && <div className="p-3 bg-red-50 border border-red-200 rounded-none text-red-700 text-xs">{formError}</div>}
                  
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Product Title</label>
                      <input 
                        type="text" required
                        placeholder="Handcrafted Leather Babouches"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A]"
                        value={productForm.name}
                        onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Image URL</label>
                      <input 
                        type="text" required
                        placeholder="Image URL"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A]"
                        value={productForm.image}
                        onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Product Narrative / Description</label>
                      <textarea 
                        required rows={3}
                        placeholder="Describe the heritage story of this product..."
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A]"
                        value={productForm.description}
                        onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Retail Price (DH)</label>
                      <input 
                        type="number" required min={0}
                        placeholder="400"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={productForm.price}
                        onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Wholesale Cost (DH)</label>
                      <input 
                        type="number" required min={0}
                        placeholder="200"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={productForm.wholesaleCost}
                        onChange={(e) => setProductForm({ ...productForm, wholesaleCost: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Artisan Name</label>
                      <input 
                        type="text" required
                        placeholder="Abdellah Al-Tazi"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A]"
                        value={productForm.artisanName}
                        onChange={(e) => setProductForm({ ...productForm, artisanName: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Artisan WhatsApp Line</label>
                      <input 
                        type="tel" required
                        placeholder="+212612345678"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={productForm.artisanPhone}
                        onChange={(e) => setProductForm({ ...productForm, artisanPhone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end pt-4">
                    <button 
                      type="button" 
                      onClick={() => { setIsProductFormOpen(false); setEditingProduct(null); }}
                      className="px-4 py-2 bg-white hover:bg-[#1A1A1A]/5 text-[#1A1A1A] border border-[#1A1A1A]/15 rounded-none text-xs font-bold uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#1A1A1A]/90 text-white rounded-none text-xs font-bold uppercase tracking-wider"
                    >
                      Save Listing
                    </button>
                  </div>
                </form>
              )}

              {/* Products Catalog Table */}
              <div className="grid gap-4 sm:grid-cols-2">
                {products.map(p => (
                  <div key={p.id} className="p-4 rounded-none border border-[#1A1A1A]/10 bg-white flex gap-4 shadow-2xs hover:border-[#1A1A1A]/15 transition-all">
                    <img src={p.image} alt={p.name} className="w-20 h-20 rounded-none object-cover bg-stone-100" referrerPolicy="no-referrer" />
                    <div className="flex-1 space-y-1">
                      <h4 className="font-serif text-sm font-bold text-[#1A1A1A] italic">{p.name}</h4>
                      <div className="flex items-baseline gap-2 font-mono text-xs">
                        <span className="text-[#C5A059] font-bold">Retail: {p.price}DH</span>
                        <span className="text-[#1A1A1A]/40">Wholesale: {p.wholesaleCost}DH</span>
                      </div>
                      <p className="text-[10px] text-[#1A1A1A]/60">Artisan: {p.artisanName} ({p.artisanPhone})</p>

                      <div className="flex gap-3 pt-2">
                        <button 
                          onClick={() => {
                            setEditingProduct(p);
                            setProductForm({
                              name: p.name, description: p.description, price: p.price.toString(),
                              wholesaleCost: p.wholesaleCost.toString(), artisanName: p.artisanName,
                              artisanPhone: p.artisanPhone, image: p.image
                            });
                            setIsProductFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#1A1A1A]/60 hover:text-[#1A1A1A] transition-colors"
                        >
                          <Edit className="w-3 h-3" /> Edit
                        </button>
                        <button 
                          onClick={() => deleteProduct(p.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-red-600 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Riad Affiliates Onboarding */}
          {activeSubTab === 'riads' && (
            <div>
              <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Affiliated Riad Network Onboarding</h2>
                  <p className="text-[#1A1A1A]/50 text-xs mt-0.5 font-sans">Setup and register hospitality slug structures and affiliate commission scales.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingRiad(null);
                    setRiadForm({ name: '', slug: '', logo: '', commission: '' });
                    setIsRiadFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1A1A1A] hover:bg-[#1A1A1A]/90 text-white rounded-none text-xs font-bold uppercase tracking-wider"
                >
                  <Plus className="w-3.5 h-3.5" /> Onboard Riad
                </button>
              </div>

              {isRiadFormOpen && (
                <form onSubmit={handleRiadSubmit} className="mb-8 p-5 bg-[#F9F7F2] rounded-none border border-[#1A1A1A]/15 space-y-4">
                  <h3 className="font-serif text-sm font-bold text-[#1A1A1A] mb-2 italic">{editingRiad ? 'Edit Affiliated Riad' : 'Onboard New Partner Riad'}</h3>
                  
                  {formError && <div className="p-3 bg-red-50 border border-red-200 rounded-none text-red-700 text-xs">{formError}</div>}
                  
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Riad Name</label>
                      <input 
                        type="text" required
                        placeholder="Riad El Fenn"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A]"
                        value={riadForm.name}
                        onChange={(e) => setRiadForm({ ...riadForm, name: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Slug (URL Mapping)</label>
                      <input 
                        type="text" required
                        placeholder="riad-el-fenn"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={riadForm.slug}
                        onChange={(e) => setRiadForm({ ...riadForm, slug: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Logo Badge Initials (2 Letters)</label>
                      <input 
                        type="text" required maxLength={2}
                        placeholder="EF"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={riadForm.logo}
                        onChange={(e) => setRiadForm({ ...riadForm, logo: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Commission Cut Ratio (e.g. 0.20 = 20%)</label>
                      <input 
                        type="number" required min={0} max={1} step={0.01}
                        placeholder="0.20"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={riadForm.commission}
                        onChange={(e) => setRiadForm({ ...riadForm, commission: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Riad Username (For Desk Login)</label>
                      <input 
                        type="text" required
                        placeholder="riad-el-fenn"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={riadForm.username}
                        onChange={(e) => setRiadForm({ ...riadForm, username: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase text-[#1A1A1A]/50 font-bold mb-1">Terminal Password</label>
                      <input 
                        type="text" required
                        placeholder="marrakech123"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C5A059] text-[#1A1A1A] font-mono"
                        value={riadForm.password}
                        onChange={(e) => setRiadForm({ ...riadForm, password: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end pt-4">
                    <button 
                      type="button" 
                      onClick={() => { setIsRiadFormOpen(false); setEditingRiad(null); }}
                      className="px-4 py-2 bg-white hover:bg-[#1A1A1A]/5 text-[#1A1A1A] border border-[#1A1A1A]/15 rounded-none text-xs font-bold uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#1A1A1A]/90 text-white rounded-none text-xs font-bold uppercase tracking-wider"
                    >
                      Save Affiliate
                    </button>
                  </div>
                </form>
              )}

              {/* Riads List Table */}
              <div className="grid gap-4 sm:grid-cols-2">
                {riads.map(r => (
                  <div key={r.id} className="p-4 rounded-none border border-[#1A1A1A]/10 bg-white flex justify-between items-center shadow-2xs hover:border-[#1A1A1A]/15 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#C5A059]/10 border border-[#C5A059]/30 rounded-none flex items-center justify-center font-serif text-lg font-bold text-[#C5A059]">
                        {r.logo}
                      </div>
                      <div>
                        <h4 className="font-serif text-sm font-bold text-[#1A1A1A] italic">{r.name}</h4>
                        <span className="font-mono text-[9px] text-[#1A1A1A]/40">Slug: ?riad={r.slug}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-mono font-bold text-[#059669] block text-xs">{(r.commission * 100)}% cut</span>
                      
                      <div className="flex gap-3 pt-1.5 justify-end">
                        <button 
                          onClick={() => {
                            setEditingRiad(r);
                            setRiadForm({
                              name: r.name, slug: r.slug, logo: r.logo, commission: r.commission.toString(),
                              username: r.username || '', password: r.password || ''
                            });
                            setIsRiadFormOpen(true);
                          }}
                          className="inline-flex items-center text-[10px] font-bold uppercase text-[#1A1A1A]/60 hover:text-[#1A1A1A] transition-colors"
                        >
                          <Edit className="w-2.5 h-2.5" /> Edit
                        </button>
                        <button 
                          onClick={() => deleteRiad(r.id)}
                          className="inline-flex items-center text-[10px] font-bold uppercase text-red-600 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="w-2.5 h-2.5" /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSubTab === 'qrcodes' && (
            <div>
              <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Room QR Code Placard Generator</h2>
                  <p className="text-[#1A1A1A]/50 text-xs mt-0.5">Generate high-fidelity in-room QR codes that automatically direct guests to your product catalog and pre-fill their room number.</p>
                </div>
              </div>

              <div className="grid gap-8 lg:grid-cols-12">
                {/* Configuration Panel */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="p-5 bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none space-y-4">
                    <h3 className="font-serif text-sm font-bold text-[#1A1A1A] italic flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-[#C5A059]" /> Configure Placard Parameters
                    </h3>

                    <div>
                      <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1.5">Target Affiliate Riad</label>
                      <select
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3.5 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 focus:ring-[#C5A059]"
                        value={selectedRiadQr}
                        onChange={(e) => setSelectedRiadQr(e.target.value)}
                      >
                        {riads.map(r => (
                          <option key={r.slug} value={r.slug}>{r.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] uppercase font-bold text-[#1A1A1A]/50 tracking-widest mb-1.5">Room / Suite Designation</label>
                      <input
                        type="text"
                        placeholder="e.g. Suite 4, Room 102"
                        className="w-full bg-white border border-[#1A1A1A]/15 rounded-none px-3.5 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 focus:ring-[#C5A059]"
                        value={roomNumberQr}
                        onChange={(e) => setRoomNumberQr(e.target.value)}
                      />
                      <span className="text-[10px] text-[#1A1A1A]/40 mt-1 block">Leave empty to generate a general Riad lobby QR code.</span>
                    </div>

                    <div className="pt-2">
                      <button
                        onClick={() => window.print()}
                        className="w-full bg-[#1A1A1A] hover:bg-[#1A1A1A]/95 text-white py-3 rounded-none text-xs font-bold uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        <Printer className="w-4 h-4" /> Print Current Placard
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-amber-50/50 border border-[#C5A059]/25 text-[#1A1A1A]/85 text-xs space-y-2">
                    <h4 className="font-bold text-[#C5A059] uppercase tracking-wide text-[10px]">How it works:</h4>
                    <p className="leading-relaxed">1. The generated QR code encodes a direct hyperlink to this marketplace containing context variables.</p>
                    <p className="leading-relaxed">2. When a guest scans the card inside their room, the system automatically switches to your product catalog and pre-populates their room field during check-out.</p>
                    <p className="leading-relaxed font-semibold text-amber-950">Result: Zero-effort order placement, elimination of room-number confusion, and maximum customer conversion.</p>
                  </div>
                </div>

                {/* Live Placard Print Preview Card */}
                <div className="lg:col-span-7 flex justify-center">
                  {(() => {
                    const selectedRiadObj = riads.find(r => r.slug === selectedRiadQr) || riads[0];
                    if (!selectedRiadObj) return <div className="text-xs text-[#1A1A1A]/40">No Riads available. Please onboard one first.</div>;
                    
                    const originUrl = window.location.origin;
                    const encodedUrl = `${originUrl}?view=tourist&riad=${selectedRiadObj.slug}${roomNumberQr ? `&room=${encodeURIComponent(roomNumberQr)}` : ''}`;

                    return (
                      <div className="w-full max-w-sm bg-white border-2 border-[#1A1A1A] p-8 shadow-md relative text-center text-[#1A1A1A] print:border-none print:shadow-none">
                        {/* Arabesque / Geometric corner accents */}
                        <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#C5A059]"></div>
                        <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#C5A059]"></div>
                        <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#C5A059]"></div>
                        <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#C5A059]"></div>

                        {/* Top Accent */}
                        <div className="w-12 h-12 bg-[#1A1A1A] text-[#C5A059] rounded-none border border-[#C5A059]/30 flex items-center justify-center font-serif text-xl font-bold mx-auto mb-4">
                          {selectedRiadObj.logo}
                        </div>

                        <span className="text-[10px] uppercase tracking-[0.2em] text-[#C5A059] font-bold block mb-1">Welcome to</span>
                        <h3 className="font-serif text-2xl font-bold text-[#1A1A1A] italic mb-1">{selectedRiadObj.name}</h3>
                        <div className="h-0.5 w-16 bg-[#C5A059]/40 mx-auto my-3"></div>

                        <p className="text-xs font-normal text-[#1A1A1A]/70 max-w-xs mx-auto mb-6 leading-relaxed">
                          Scan the code below with your phone camera to browse and order authentic handcrafted Moroccan treasures directly to your room.
                        </p>

                        {/* Centered QR code */}
                        <div className="bg-[#F9F7F2] p-4 border border-[#1A1A1A]/10 inline-block mx-auto mb-6">
                          <QRCodeSVG
                            value={encodedUrl}
                            size={160}
                            bgColor={"#F9F7F2"}
                            fgColor={"#1A1A1A"}
                            level={"M"}
                          />
                        </div>

                        {/* Room Designation */}
                        <div className="bg-[#1A1A1A] text-white py-1.5 px-4 inline-block font-mono text-[10px] uppercase tracking-widest font-bold mb-4">
                          {roomNumberQr ? `In-Room Guest · ${roomNumberQr}` : 'Affiliate Guest Lobby'}
                        </div>

                        <p className="text-[9px] text-[#1A1A1A]/40 uppercase tracking-widest font-bold mt-2 font-mono break-all max-w-xs mx-auto">
                          {encodedUrl}
                        </p>
                        
                        <div className="mt-6 pt-4 border-t border-[#1A1A1A]/5 text-[9px] text-[#1A1A1A]/40 uppercase tracking-widest leading-none font-bold">
                          Riadsoq Affiliated Partner Network
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
