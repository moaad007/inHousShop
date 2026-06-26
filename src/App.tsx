import { useState, useEffect } from 'react';
import { Layers, Landmark, ShoppingBag, ShieldCheck } from 'lucide-react';
import { Riad, Product } from './types.ts';
import TouristView from './components/TouristView.tsx';
import RiadDeskView from './components/RiadDeskView.tsx';
import AdminView from './components/AdminView.tsx';

export default function App() {
  const [riads, setRiads] = useState<Riad[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeRiadSlug, setActiveRiadSlug] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<'tourist' | 'desk' | 'admin'>('tourist');
  const [loading, setLoading] = useState<boolean>(true);

  // Parse initial query params on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const riadParam = params.get('riad');

    if (viewParam === 'reception') {
      setActiveRole('desk');
    } else if (viewParam === 'admin') {
      setActiveRole('admin');
    } else {
      setActiveRole('tourist');
    }

    if (riadParam) {
      setActiveRiadSlug(riadParam);
    }
  }, []);

  const fetchData = async () => {
    try {
      const [riadsRes, productsRes] = await Promise.all([
        fetch('/api/riads'),
        fetch('/api/products')
      ]);

      if (riadsRes.ok && productsRes.ok) {
        const riadsData = await riadsRes.json();
        const productsData = await productsRes.json();
        setRiads(riadsData);
        setProducts(productsData);

        // If no default Riad slug selected, fallback to the first seeded Riad
        if (!activeRiadSlug && riadsData.length > 0) {
          setActiveRiadSlug(riadsData[0].slug);
        }
      }
    } catch (err) {
      console.error('Failed to fetch initial Riadsoq data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSelectRiad = (slug: string) => {
    setActiveRiadSlug(slug);
    // Sync with URL query parameter without resetting page reload
    const url = new URL(window.location.href);
    url.searchParams.set('riad', slug);
    window.history.replaceState({}, '', url.toString());
  };

  const handleSwitchRole = (role: 'tourist' | 'desk' | 'admin') => {
    setActiveRole(role);
    const url = new URL(window.location.href);
    if (role === 'tourist') {
      url.searchParams.delete('view');
    } else if (role === 'desk') {
      url.searchParams.set('view', 'reception');
    } else if (role === 'admin') {
      url.searchParams.set('view', 'admin');
    }
    window.history.replaceState({}, '', url.toString());
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F7F2] flex items-center justify-center text-[#1A1A1A] font-serif border-[12px] border-[#1A1A1A]">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-[#1A1A1A] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs tracking-[0.2em] uppercase font-sans font-semibold">Connecting to Riadsoq Ledger...</p>
        </div>
      </div>
    );
  }

  return (
    <div id="riadsoq-root" className="min-h-screen flex flex-col relative bg-[#F9F7F2] text-[#1A1A1A]">
      {/* Floating Evaluating Switcher Console */}
      <div className="sticky top-0 z-40 bg-[#1A1A1A] text-white py-3 px-6 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md border-b-2 border-[#1A1A1A]">
        <div className="flex items-center gap-3">
          <span className="font-sans font-bold text-sm tracking-[0.15em] uppercase text-white">RIADSOQ</span>
          <span className="bg-[#C5A059] text-[#1A1A1A] font-mono text-[9px] font-bold px-2 py-0.5 rounded-none tracking-wider">SANDBOX CONTROLLER</span>
        </div>

        <div className="flex items-center bg-white/5 p-1 rounded-none border border-white/10">
          <button 
            onClick={() => handleSwitchRole('tourist')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-widest transition-all ${
              activeRole === 'tourist' 
                ? 'bg-[#C5A059] text-[#1A1A1A] font-bold shadow-sm' 
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Tourist Shop
          </button>
          
          <button 
            onClick={() => handleSwitchRole('desk')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-widest transition-all ${
              activeRole === 'desk' 
                ? 'bg-[#C5A059] text-[#1A1A1A] font-bold shadow-sm' 
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" /> Riad Desk
          </button>

          <button 
            onClick={() => handleSwitchRole('admin')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-widest transition-all ${
              activeRole === 'admin' 
                ? 'bg-[#C5A059] text-[#1A1A1A] font-bold shadow-sm' 
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Admin Portal
          </button>
        </div>
      </div>

      {/* Render Active Role Viewport */}
      <div className="flex-1 flex flex-col">
        {activeRole === 'tourist' && (
          <TouristView 
            riads={riads} 
            products={products} 
            activeRiadSlug={activeRiadSlug}
            onSelectRiad={handleSelectRiad}
          />
        )}

        {activeRole === 'desk' && (
          <RiadDeskView 
            riads={riads} 
            activeRiadSlug={activeRiadSlug}
            onSelectRiad={handleSelectRiad}
          />
        )}

        {activeRole === 'admin' && (
          <AdminView 
            riads={riads} 
            products={products}
            onRefreshData={fetchData}
          />
        )}
      </div>
    </div>
  );
}
