import React, { useState, useEffect, useRef } from 'react';
import { Volume2, Bell, Ban, Check, X, ShieldAlert, TrendingUp, History, User, Landmark, Sparkles, Phone } from 'lucide-react';
import { Riad, Order, BannedToken } from '../types.ts';

interface RiadDeskViewProps {
  riads: Riad[];
  activeRiadSlug: string | null;
  onSelectRiad: (slug: string) => void;
}

export default function RiadDeskView({ riads, activeRiadSlug, onSelectRiad }: RiadDeskViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [bannedTokens, setBannedTokens] = useState<BannedToken[]>([]);
  const [activeTab, setActiveTab] = useState<'alerts' | 'history' | 'analytics' | 'bans'>('alerts');
  const [stats, setStats] = useState({ today: 0, week: 0, historical: 0 });

  // Riad Authentication States
  const [loggedInRiad, setLoggedInRiad] = useState<Riad | null>(() => {
    const savedSlug = localStorage.getItem('riadsoq_logged_in_riad_slug');
    if (savedSlug) {
      return riads.find(r => r.slug === savedSlug) || null;
    }
    return null;
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const prevPendingCountRef = useRef<number>(0);

  // Sync parent selection when logged-in Riad is loaded or changed
  useEffect(() => {
    if (loggedInRiad) {
      onSelectRiad(loggedInRiad.slug);
    }
  }, [loggedInRiad]);

  const handleRiadLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await fetch('/api/riad/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        localStorage.setItem('riadsoq_logged_in_riad_slug', data.riad.slug);
        setLoggedInRiad(data.riad);
      } else {
        setLoginError(data.error || 'Invalid credentials.');
      }
    } catch {
      setLoginError('Could not connect to authentication server.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRiadLogout = () => {
    localStorage.removeItem('riadsoq_logged_in_riad_slug');
    setLoggedInRiad(null);
  };

  // Synthesize a luxurious two-tone hospitality chime on new pending orders
  const playChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playTone = (frequency: number, startTime: number, duration: number) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(frequency, startTime);
        gainNode.gain.setValueAtTime(0.25, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      const now = audioCtx.currentTime;
      playTone(523.25, now, 0.6); // C5 Tone
      playTone(659.25, now + 0.12, 1.0); // E5 Tone
    } catch (err) {
      console.error('Audio Context failed to initialize:', err);
    }
  };

  const loadData = async () => {
    if (!activeRiadSlug) return;
    try {
      // 1. Load orders
      const res = await fetch(`/api/orders?riad=${activeRiadSlug}`);
      if (res.ok) {
        const data: Order[] = await res.json();
        setOrders(data);

        // Play hospitality chime if a new pending order arrives
        const pendingCount = data.filter(o => o.status === 'PENDING').length;
        if (pendingCount > prevPendingCountRef.current) {
          playChime();
        }
        prevPendingCountRef.current = pendingCount;
      }

      // 2. Load bans
      const bansRes = await fetch('/api/bans');
      if (bansRes.ok) {
        const bansData = await bansRes.json();
        setBannedTokens(bansData);
      }
    } catch (err) {
      console.error('Failed to load desk data', err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 4000); // Poll every 4 seconds for immediate notification response
    return () => clearInterval(interval);
  }, [activeRiadSlug]);

  // Calculate live commission stats for this specific Riad
  useEffect(() => {
    if (orders.length === 0) {
      setStats({ today: 0, week: 0, historical: 0 });
      return;
    }

    const currentRiad = riads.find(r => r.slug === activeRiadSlug);
    if (!currentRiad) return;

    let todayComm = 0;
    let weekComm = 0;
    let historicalComm = 0;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    orders.filter(o => o.status === 'DELIVERED').forEach(order => {
      const orderDate = new Date(order.createdAt);
      const commissionVal = order.product.price * currentRiad.commission;

      historicalComm += commissionVal;
      if (orderDate >= todayStart) {
        todayComm += commissionVal;
      }
      if (orderDate >= weekStart) {
        weekComm += commissionVal;
      }
    });

    setStats({
      today: Math.round(todayComm),
      week: Math.round(weekComm),
      historical: Math.round(historicalComm)
    });
  }, [orders, activeRiadSlug, riads]);

  const updateOrderStatus = async (orderId: number, status: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        loadData();
      }
    } catch (err) {
      console.error('Failed to update order status', err);
    }
  };

  const banUserToken = async (token: string, name: string, room: string) => {
    if (!confirm(`Are you sure you want to suspend device from ${room} (${name})? All their pending requests will remain but they cannot submit further ones.`)) return;
    try {
      const res = await fetch('/api/bans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      if (res.ok) {
        loadData();
      }
    } catch (err) {
      console.error('Failed to ban guest device', err);
    }
  };

  const unbanToken = async (token: string) => {
    try {
      const res = await fetch(`/api/bans/${token}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        loadData();
      }
    } catch (err) {
      console.error('Failed to remove ban', err);
    }
  };

  const activeRiad = loggedInRiad;
  const pendingOrders = orders.filter(o => o.status === 'PENDING');
  const historicalOrders = orders.filter(o => o.status !== 'PENDING');

  if (!loggedInRiad) {
    return (
      <div id="reception-login-screen" className="min-h-screen bg-[#F9F7F2] flex items-center justify-center font-sans border-[12px] border-[#1A1A1A] border-t-0 p-4">
        <div className="w-full max-w-md bg-white border border-[#1A1A1A]/15 p-8 shadow-md relative overflow-hidden">
          {/* Top gold line */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-[#C5A059]"></div>
          
          <div className="text-center mb-8">
            <div className="w-14 h-14 bg-[#1A1A1A] text-[#C5A059] flex items-center justify-center font-serif text-2xl font-bold mx-auto mb-4 border border-[#C5A059]/30">
              RS
            </div>
            <span className="text-[9px] uppercase tracking-[0.25em] font-bold text-[#C5A059] block mb-1">Reception Terminal Access</span>
            <h2 className="font-serif text-2xl text-[#1A1A1A] italic">Partner Riad Log In</h2>
            <p className="text-[#1A1A1A]/50 text-xs mt-1">Please enter the workspace credentials provided to your location during onboarding.</p>
          </div>

          {loginError && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 animate-shake">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleRiadLogin} className="space-y-4">
            <div>
              <label className="block text-[10px] uppercase font-bold text-[#1A1A1A]/60 tracking-wider mb-1.5">Riad Username</label>
              <input 
                type="text"
                required
                placeholder="e.g. riad-yasmine"
                className="w-full bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3.5 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 focus:ring-[#C5A059] focus:border-[#C5A059] transition-all font-mono"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#1A1A1A]/60 tracking-wider mb-1.5">Terminal Password</label>
              <input 
                type="password"
                required
                placeholder="••••••••"
                className="w-full bg-[#F9F7F2] border border-[#1A1A1A]/15 rounded-none px-3.5 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-1 focus:ring-[#C5A059] focus:border-[#C5A059] transition-all"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </div>

            <button 
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-[#1A1A1A] hover:bg-[#1A1A1A]/95 text-white py-3 rounded-none text-xs font-bold uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 mt-6"
            >
              {isLoggingIn ? 'Verifying...' : 'Access Front Desk Ledger →'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#1A1A1A]/5 text-center">
            <p className="text-[10px] text-[#1A1A1A]/40 uppercase tracking-widest leading-normal">
              Direct-to-Room Hospitality Network
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="reception-app" className="min-h-screen bg-[#F9F7F2] flex flex-col font-sans border-[12px] border-[#1A1A1A] border-t-0">
      {/* Front Desk Sub-Header */}
      <div className="bg-[#1A1A1A] text-white px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1A1A1A]/10 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white/5 rounded-none border border-white/10 flex items-center justify-center font-serif text-xl font-bold text-[#C5A059]">
            {activeRiad.logo}
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#C5A059]">Riad Front Desk Console</span>
            <h1 className="font-serif text-xl font-normal text-white italic">
              {activeRiad.name} · Reception Desk
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-white/70">
            Terminal: <span className="text-[#C5A059] font-bold uppercase tracking-wider">{activeRiad.name}</span>
          </span>
          <button 
            onClick={handleRiadLogout}
            className="px-3 py-1.5 bg-red-900/30 hover:bg-red-900/50 hover:text-white text-red-200 transition-all border border-red-800/30 rounded-none text-xs font-bold uppercase tracking-wider"
          >
            Sign Out
          </button>

          <button 
            onClick={playChime}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-[#C5A059] hover:text-white transition-all border border-white/10 rounded-none flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
            title="Test Bell Chime"
          >
            <Volume2 className="w-4 h-4" /> Test Bell
          </button>
        </div>
      </div>

      {activeRiad ? (
        <div className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-8 grid gap-8 md:grid-cols-4 animate-fade-in">
          
          {/* Side Tabs Navigation */}
          <nav className="md:col-span-1 bg-white p-4 rounded-none border border-[#1A1A1A]/10 shadow-xs flex flex-col gap-2 h-fit">
            <button 
              onClick={() => setActiveTab('alerts')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-none text-[11px] font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'alerts' 
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] border-l-4 border-l-[#C5A059]' 
                  : 'text-[#1A1A1A]/60 bg-white border-transparent hover:bg-[#1A1A1A]/5 hover:text-[#1A1A1A]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Bell className="w-4 h-4" /> Live Alerts
              </span>
              {pendingOrders.length > 0 && (
                <span className="bg-amber-500 text-stone-900 font-mono text-[9px] font-bold px-2 py-0.5 rounded-none animate-pulse">
                  {pendingOrders.length}
                </span>
              )}
            </button>

            <button 
              onClick={() => setActiveTab('history')}
              className={`w-full flex items-center gap-2 px-4 py-3 rounded-none text-[11px] font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'history' 
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] border-l-4 border-l-[#C5A059]' 
                  : 'text-[#1A1A1A]/60 bg-white border-transparent hover:bg-[#1A1A1A]/5 hover:text-[#1A1A1A]'
              }`}
            >
              <History className="w-4 h-4" /> Order History Log
            </button>

            <button 
              onClick={() => setActiveTab('analytics')}
              className={`w-full flex items-center gap-2 px-4 py-3 rounded-none text-[11px] font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'analytics' 
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] border-l-4 border-l-[#C5A059]' 
                  : 'text-[#1A1A1A]/60 bg-white border-transparent hover:bg-[#1A1A1A]/5 hover:text-[#1A1A1A]'
              }`}
            >
              <TrendingUp className="w-4 h-4" /> Live Revenue Ledger
            </button>

            <button 
              onClick={() => setActiveTab('bans')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-none text-[11px] font-bold uppercase tracking-wider transition-all border ${
                activeTab === 'bans' 
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A] border-l-4 border-l-[#C5A059]' 
                  : 'text-[#1A1A1A]/60 bg-white border-transparent hover:bg-[#1A1A1A]/5 hover:text-[#1A1A1A]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Ban className="w-4 h-4" /> Banned Guests
              </span>
              {bannedTokens.length > 0 && (
                <span className="bg-[#1A1A1A]/10 text-[#1A1A1A] font-mono text-[9px] font-bold px-1.5 py-0.5 rounded-none">
                  {bannedTokens.length}
                </span>
              )}
            </button>

            {/* Micro Quick Stats */}
            <div className="mt-6 pt-6 border-t border-[#1A1A1A]/10">
              <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-[0.2em] block mb-3">Live Desk Stats</span>
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[#1A1A1A]/60">Earned Today</span>
                  <span className="font-mono font-bold text-[#059669]">+{stats.today} DH</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[#1A1A1A]/60">Active Suspensions</span>
                  <span className="font-mono font-bold text-red-600">{bannedTokens.length}</span>
                </div>
              </div>
            </div>
          </nav>

          {/* Active Tab Frame Container */}
          <section className="md:col-span-3 bg-white p-6 rounded-none border border-[#1A1A1A]/10 shadow-xs">
            
            {/* Live Alerts Tab */}
            {activeTab === 'alerts' && (
              <div>
                <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                  <div>
                    <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Immediate Face-to-Face Order Verifications</h2>
                    <p className="text-[#1A1A1A]/50 text-xs mt-0.5">Please confirm these room requests with the guest when they pass the reception lobby.</p>
                  </div>
                </div>

                {pendingOrders.length === 0 ? (
                  <div className="text-center py-16 border-2 border-dashed border-[#1A1A1A]/10 rounded-none bg-[#F9F7F2]/30">
                    <Sparkles className="w-8 h-8 text-[#C5A059] mx-auto mb-3 animate-pulse" />
                    <h4 className="font-serif text-[#1A1A1A] text-base font-bold italic">Silent Desk · No Pending Alerts</h4>
                    <p className="text-[#1A1A1A]/50 text-xs max-w-xs mx-auto mt-1 leading-relaxed">All room purchase requests are validated. The applet will chime automatically on new requests.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pendingOrders.map(order => (
                      <div 
                        key={order.id} 
                        id={`pending-order-row-${order.id}`}
                        className="bg-[#C5A059]/5 rounded-none border-l-4 border-l-[#C5A059] border border-[#1A1A1A]/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs"
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="bg-[#1A1A1A] text-white font-mono text-[9px] font-bold px-2 py-0.5 rounded-none tracking-widest">ALERT</span>
                            <span className="font-mono text-xs text-stone-400">{new Date(order.createdAt).toLocaleTimeString()}</span>
                          </div>
                          
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono font-bold text-[#1A1A1A] text-base bg-[#F9F7F2] border border-[#1A1A1A]/15 px-3 py-1 rounded-none shadow-2xs">
                              {order.roomNumber}
                            </span>
                            <h3 className="font-serif text-lg font-bold text-[#1A1A1A] italic">{order.product.name}</h3>
                          </div>

                          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 text-xs text-[#1A1A1A]/70">
                            <div className="flex items-center gap-1"><User className="w-3.5 h-3.5 text-[#1A1A1A]/40" /> Guest: <span className="font-bold text-[#1A1A1A] ml-1">{order.guestName}</span></div>
                            <div className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-[#1A1A1A]/40" /> WhatsApp: <span className="font-mono text-[#1A1A1A] ml-1">{order.guestPhone}</span></div>
                          </div>
                        </div>

                        {/* Interactive Verification CTA Trigger buttons */}
                        <div className="flex flex-wrap gap-2 md:self-center">
                          <button 
                            onClick={() => updateOrderStatus(order.id, 'CONFIRMED')}
                            className="inline-flex items-center gap-1 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-none text-xs font-bold uppercase tracking-wider transition-colors shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" /> Confirm Order
                          </button>
                          
                          <button 
                            onClick={() => updateOrderStatus(order.id, 'CANCELLED')}
                            className="inline-flex items-center gap-1 px-4 py-2 bg-white hover:bg-red-50 text-red-600 rounded-none text-xs font-bold uppercase tracking-wider transition-colors border border-red-200"
                          >
                            <X className="w-3.5 h-3.5" /> Cancel Request
                          </button>

                          <button 
                            onClick={() => banUserToken(order.guestToken, order.guestName, order.roomNumber)}
                            className="p-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 rounded-none transition-colors"
                            title="Ban device from making further requests"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Order History Log Tab */}
            {activeTab === 'history' && (
              <div>
                <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                  <div>
                    <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Riad Front Desk Historical Ledger</h2>
                    <p className="text-[#1A1A1A]/50 text-xs mt-0.5 font-sans">Full trace of all past confirmed, delivered, and cancelled guest purchases.</p>
                  </div>
                </div>

                {historicalOrders.length === 0 ? (
                  <div className="text-center py-12 text-[#1A1A1A]/40 text-xs">No historical orders logged yet. Only pending requests exist.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#1A1A1A]/10 text-[#1A1A1A]/40 text-[9px] font-bold uppercase tracking-[0.15em]">
                          <th className="pb-3 pl-2">ID / Room</th>
                          <th className="pb-3">Product Name</th>
                          <th className="pb-3">Guest / Phone</th>
                          <th className="pb-3 text-right">Commission Cut</th>
                          <th className="pb-3 text-center">Status</th>
                          <th className="pb-3 text-right pr-2">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1A1A1A]/5">
                        {historicalOrders.map(order => (
                          <tr key={order.id} className="text-xs hover:bg-[#F9F7F2]/40 transition-colors">
                            <td className="py-3.5 pl-2 font-mono">
                              <span className="text-[#1A1A1A]/40 block text-[9px]">#{order.id}</span>
                              <span className="font-bold text-[#1A1A1A]">{order.roomNumber}</span>
                            </td>
                            <td className="py-3.5 font-bold text-[#1A1A1A] font-serif text-sm italic">{order.product.name}</td>
                            <td className="py-3.5">
                              <span className="block text-[#1A1A1A] font-bold">{order.guestName}</span>
                              <span className="text-[#1A1A1A]/40 font-mono text-[9px]">{order.guestPhone}</span>
                            </td>
                            <td className="py-3.5 text-right font-mono font-bold text-[#059669]">
                              {(order.product.price * activeRiad.commission).toFixed(0)} DH
                              <span className="block text-[9px] text-[#1A1A1A]/40 font-normal">{(activeRiad.commission * 100)}% of {order.product.price}DH</span>
                            </td>
                            <td className="py-3.5 text-center">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-none text-[9px] font-bold uppercase tracking-wider ${
                                order.status === 'CONFIRMED' ? 'bg-indigo-600 text-white' :
                                order.status === 'DELIVERED' ? 'bg-[#059669] text-white' :
                                'bg-[#1A1A1A]/10 text-[#1A1A1A]/40'
                              }`}>
                                {order.status}
                              </span>
                            </td>
                            <td className="py-3.5 text-right pr-2">
                              {order.status === 'CONFIRMED' && (
                                <button 
                                  onClick={() => updateOrderStatus(order.id, 'DELIVERED')}
                                  className="px-3 py-1 bg-[#059669] hover:bg-[#047857] text-white rounded-none text-[10px] font-bold uppercase tracking-wider shadow-2xs"
                                >
                                  Delivered
                                </button>
                              )}
                              {order.status === 'DELIVERED' && (
                                <span className="text-emerald-700 font-bold text-[10px] uppercase tracking-wider">Settled</span>
                              )}
                              {order.status === 'CANCELLED' && (
                                <span className="text-stone-400 italic text-[11px] line-through">Discarded</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Live Revenue / Commission Data Tab */}
            {activeTab === 'analytics' && (
              <div>
                <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                  <div>
                    <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Your Front Desk Commission Folios</h2>
                    <p className="text-[#1A1A1A]/50 text-xs mt-0.5">Real-time instant accounting of cash cuts earned by validating direct-to-room delivery purchases.</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 mb-6">
                  <div className="p-5 rounded-none border border-[#1A1A1A]/10 bg-[#F9F7F2]/50">
                    <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-widest">Earned Today</span>
                    <h3 className="font-serif text-3xl font-bold text-[#059669] mt-1">+{stats.today} DH</h3>
                    <p className="text-[10px] text-[#1A1A1A]/50 mt-1 leading-relaxed">Settled packages today</p>
                  </div>

                  <div className="p-5 rounded-none border border-[#1A1A1A]/10 bg-[#F9F7F2]/50">
                    <span className="text-[9px] uppercase font-bold text-[#1A1A1A]/40 tracking-widest">Earned Last 7 Days</span>
                    <h3 className="font-serif text-3xl font-bold text-[#059669] mt-1">+{stats.week} DH</h3>
                    <p className="text-[10px] text-[#1A1A1A]/50 mt-1 leading-relaxed">Weekly running commission</p>
                  </div>

                  <div className="p-5 rounded-none border border-[#1A1A1A]/15 bg-[#1A1A1A] text-[#C5A059]">
                    <span className="text-[9px] uppercase font-bold text-[#C5A059]/70 tracking-widest">Historical Earnings</span>
                    <h3 className="font-serif text-3xl font-bold text-white mt-1">+{stats.historical} DH</h3>
                    <p className="text-[10px] text-[#C5A059]/80 mt-1 leading-relaxed">All-time lifetime ledger cut</p>
                  </div>
                </div>

                <div className="p-5 bg-[#C5A059]/5 rounded-none border border-[#C5A059]/10 flex items-start gap-3">
                  <Landmark className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-serif text-sm font-bold text-[#1A1A1A]">Direct Drawer Settlement Loop</h4>
                    <p className="text-[#1A1A1A]/70 text-xs leading-relaxed mt-1">
                      When our runner delivers a package, hand them cash from the drawer equivalent to the <strong className="text-[#1A1A1A] font-bold">Retail Price minus your {(activeRiad.commission * 100)}% commission</strong>. You keep your instant commission cut immediately in your registry drawer. Your cash accounts are settled on the spot!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Banned Guests Tab */}
            {activeTab === 'bans' && (
              <div>
                <div className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-4 mb-6">
                  <div>
                    <h2 className="font-serif text-xl font-normal text-[#1A1A1A] italic">Device Suspension Guardrails</h2>
                    <p className="text-[#1A1A1A]/50 text-xs mt-0.5 font-sans">Active suspensions blocking suspicious or idle spam browsers from registering mock requests.</p>
                  </div>
                </div>

                {bannedTokens.length === 0 ? (
                  <div className="text-center py-12 text-[#1A1A1A]/40 text-xs">No devices are currently suspended at this Riad.</div>
                ) : (
                  <div className="space-y-3 max-w-xl">
                    {bannedTokens.map(ban => (
                      <div key={ban.id} className="p-4 rounded-none border border-red-200 bg-red-500/5 flex justify-between items-center">
                        <div className="space-y-0.5">
                          <span className="font-mono text-[9px] text-red-600 font-bold uppercase tracking-widest flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" /> Suspended Token
                          </span>
                          <span className="font-mono text-xs text-[#1A1A1A] block">{ban.token}</span>
                          <span className="text-[10px] text-[#1A1A1A]/40">Suspended on {new Date(ban.createdAt).toLocaleString()}</span>
                        </div>
                        <button 
                          onClick={() => unbanToken(ban.token)}
                          className="px-3 py-1 bg-white hover:bg-[#1A1A1A]/5 border border-[#1A1A1A]/15 text-[#1A1A1A] rounded-none text-xs font-bold uppercase tracking-wider transition-all"
                        >
                          Revoke Suspension
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </section>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center py-20 text-stone-400">
          <Landmark className="w-12 h-12 text-[#C5A059] mb-3" />
          <h3 className="font-serif text-lg text-[#1A1A1A] italic">Reception Station Offline</h3>
          <p className="text-[#1A1A1A]/60 text-xs mt-1">Please select a partner Riad above to open its active receptionist terminal.</p>
        </div>
      )}
    </div>
  );
}
