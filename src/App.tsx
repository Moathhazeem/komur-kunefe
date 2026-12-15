import React, { useState, useEffect } from 'react';
import { Product, ProductVariant, CartItem, Offer, Review, StoreSettings } from './types';
import { OFFICIAL_PRODUCTS, canonicalCatalogName } from './data/menuData';
import { withMenuProductImage } from './utils/menuArtwork';
import { api } from './services/api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileNav } from './components/MobileNav';
import { DeliverySurveyModal } from './components/DeliverySurveyModal';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AuthPage from './pages/AuthPage';
// Import shared styles — includes .home-header pill styles used on every page
import './pages/home.css';

import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { MAX_TRAYS, restoreTray, trayQuantity } from './tray/model';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { OffersPage } from './pages/OffersPage';
import { GeoOffers } from './geo/GeoOffers';
import { ReviewsPage } from './pages/ReviewsPage';
import { ContactPage } from './pages/ContactPage';
import { AdminPage } from './pages/AdminPage';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import ChatbotWidget from './components/ChatbotWidget';

function isLegacyStory() {
  return /^\/story\/?$/i.test(window.location.pathname) || /^#\/?story\/?$/i.test(window.location.hash);
}

const StudioPage = React.lazy(() => import('./pages/StudioPage'));

// ─── Inner Application Component ─────────────────────────────────────────────

function AppInner() {
  const [menuFilters, setMenuFilters] = useState({ category: 'all', query: '' });
  const { user, isAuthenticated, isAdmin, loading, unavailable } = useAuth();

  // Navigation tab state
  const [currentTab, setCurrentTab] = useState(() =>
    isLegacyStory() || window.location.pathname.toLowerCase() === '/studio' || window.location.hash.toLowerCase() === '#studio' ? 'studio' : 'home');
  const [editId, setEditId] = useState(() => new URLSearchParams(window.location.search).get('edit'));
  const [currentProductId, setCurrentProductId] = useState<string | null>(null);

  // Auth screen state
  const [showAuth, setShowAuth] = useState(false);

  // Application data state
  const [products, setProducts] = useState<Product[]>(OFFICIAL_PRODUCTS);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  // Cart state persisted in localStorage
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('komur_cart');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((item: CartItem) => OFFICIAL_PRODUCTS.some(p => p.id === item.product?.id)).map((item: CartItem) => {
        if (item.tray) return item; // Preparation notes can include the word توصيل.
        const name = String(item.variant?.name || '');
        const hadDeliveryFee = name.includes('توصيل');
        return {
          ...item,
          product: withMenuProductImage({ ...item.product, name: OFFICIAL_PRODUCTS.find(p => p.id === item.product.id)!.name }, OFFICIAL_PRODUCTS),
          variant: {
            ...item.variant,
            name: name.replace(/\s*·\s*(توصيل|استلام من الفرع)/g, '').trim(),
            price: Math.max(0, (Number(item.variant?.price) || 0) - (hadDeliveryFee ? 15 : 0)),
          },
        };
      }) : [];
    } catch {
      return [];
    }
  });

  // Modals
  const [isDeliverySurveyOpen, setIsDeliverySurveyOpen] = useState(false);

  // Handle URL path / hash routing
  useEffect(() => {
    const handleRoute = () => {
      if (isLegacyStory()) {
        window.history.replaceState(window.history.state, '', '/studio' + window.location.search);
      }
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.replace('#', '').toLowerCase();

      // Check for auth routes
      if (hash === 'auth' || hash === 'login' || path === '/auth' || path === '/login' || path === '/reset') {
        setShowAuth(true);
        return;
      }

      // Check for /product/:id in path or hash
      const pathMatch = window.location.pathname.match(/^\/product\/([^\/?#]+)/i);
      const hashMatch =
        window.location.hash.match(/^#?\/?product\/([^\/?#]+)/i) ||
        window.location.hash.match(/[?&]product=([^&#]+)/i);
      const searchMatch = window.location.search.match(/[?&]product=([^&#]+)/i);

      const matchedId =
        (pathMatch && pathMatch[1]) ||
        (hashMatch && hashMatch[1]) ||
        (searchMatch && searchMatch[1]);

      if (matchedId) {
        setCurrentProductId(decodeURIComponent(matchedId));
        setCurrentTab('product-details');
        setShowAuth(false);
        return;
      }

      if (hash === 'studio' || path === '/studio') {
        setEditId(new URLSearchParams(window.location.search).get('edit'));
        setCurrentTab('studio'); setCurrentProductId(null); setShowAuth(false);
      } else if (hash === 'menu' || path === '/menu') {
        setCurrentTab('menu'); setCurrentProductId(null); setShowAuth(false);
      } else if (hash === 'order' || hash === 'checkout' || path === '/order' || path === '/checkout') {
        setCurrentTab('checkout'); setCurrentProductId(null); setShowAuth(false);
      } else if (hash === 'admin' || path === '/admin') {
        setCurrentTab('admin'); setCurrentProductId(null); setShowAuth(!isAuthenticated);
      } else if (hash === 'account' || path === '/account') {
        setCurrentTab('account'); setCurrentProductId(null); setShowAuth(!isAuthenticated);
      } else if (hash === 'track' || path === '/track') {
        setCurrentTab('track'); setCurrentProductId(null); setShowAuth(false);
      } else if (hash === 'offers' || path === '/offers') {
        setCurrentTab('offers'); setCurrentProductId(null); setShowAuth(false);
      } else if (hash === 'reviews' || path === '/reviews') {
        setCurrentTab('reviews'); setCurrentProductId(null); setShowAuth(false);
      } else if (hash === 'contact' || path === '/contact') {
        setCurrentTab('contact'); setCurrentProductId(null); setShowAuth(false);
      } else {
        setCurrentTab('home'); setCurrentProductId(null); setShowAuth(false);
      }
    };

    handleRoute();
    window.addEventListener('hashchange', handleRoute);
    window.addEventListener('popstate', handleRoute);
    return () => {
      window.removeEventListener('hashchange', handleRoute);
      window.removeEventListener('popstate', handleRoute);
    };
  }, [isAuthenticated]);

  // Save cart changes
  useEffect(() => {
    try {
      localStorage.setItem('komur_cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  // Keep cart item images synced with the latest Menu catalog source of truth
  useEffect(() => {
    setCart((prevCart) => {
      let changed = false;
      const next = prevCart.map((item) => {
        if (!item.product) return item;
        const normalizedProduct = withMenuProductImage(item.product, products);
        if (normalizedProduct !== item.product) {
          changed = true;
          return { ...item, product: normalizedProduct };
        }
        return item;
      });
      return changed ? next : prevCart;
    });
  }, [products]);

  // Load backend data
  useEffect(() => {
    loadAllData();
  }, []);

  const loadCatalog = async () => {
    setCatalogStatus('loading');
    try {
      const fetched = await api.getProducts();
      setProducts(fetched.filter(product => canonicalCatalogName(product.name))
        .map(product => withMenuProductImage({ ...product, name: canonicalCatalogName(product.name)! }, OFFICIAL_PRODUCTS)));
      setCatalogStatus('ready');
    } catch {
      setCatalogStatus('error');
    }
  };

  const loadAllData = async () => {
    void loadCatalog();
    try {
      const [fetchedOffers, fetchedReviews, fetchedSettings] = await Promise.all([
        api.getOffers(),
        api.getReviews(false),
        api.getSettings(),
      ]);
      setOffers(fetchedOffers);
      setReviews(fetchedReviews);
      setSettings(fetchedSettings);
    } catch (err) {
      console.error('Failed to load initial data:', err);
    }
  };

  // Cart operations
  const handleAddToCart = (product: Product, variant: ProductVariant, quantity: number) => {
    if (!product.isAvailable || !canonicalCatalogName(product.name) || !products.some(p => p.id === product.id && p.isAvailable)) return;
    const normalizedProduct = withMenuProductImage(product, products);
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex(
        (item) => !item.tray && item.product.id === normalizedProduct.id && item.variant.id === variant.id && item.variant.name === variant.name && item.variant.price === variant.price
      );
      if (existingIndex >= 0) {
        const updated = [...prevCart];
        updated[existingIndex] = { ...updated[existingIndex], product: normalizedProduct, quantity: updated[existingIndex].quantity + quantity };
        return updated;
      } else {
        return [...prevCart, { product: normalizedProduct, variant, quantity }];
      }
    });
  };

  const handleUpdateQuantity = (index: number, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveItem(index);
      return;
    }
    setCart((prevCart) => {
      const line = prevCart[index];
      if (!line || !Number.isSafeInteger(quantity)) return prevCart;
      if (line.tray && trayQuantity(prevCart, line.tray.id) - line.quantity + quantity > MAX_TRAYS) return prevCart;
      const updated = [...prevCart];
      updated[index] = { ...updated[index], quantity };
      return updated;
    });
  };

  const handleRemoveItem = (index: number) => {
    setCart((prevCart) => prevCart.filter((_, i) => i !== index));
  };

  const handleClearCart = () => setCart([]);

  const handleSaveStoreSettings = async (updatedSettings: Partial<StoreSettings>) => {
    const savedSettings = await api.updateSettings(updatedSettings);
    setSettings(savedSettings);
  };

  const handleNavigateToProduct = (productId: string) => {
    setCurrentProductId(productId);
    setCurrentTab('product-details');
    setShowAuth(false);
    window.history.pushState(null, '', `/product/${productId}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };


  const handleNavigate = (tab: string, trayId?: string) => {
    setCurrentProductId(null);
    if (tab==='auth') {setShowAuth(true);return;}
    setEditId(trayId ?? null);
    setCurrentTab(tab);
    setShowAuth(!isAuthenticated && ['admin','account','auth'].includes(tab));

    if (tab === 'home') {
      window.history.pushState(null, '', '/');
      window.location.hash = '';
    } else {
      const search = trayId ? '?edit=' + encodeURIComponent(trayId) : '';
      window.history.pushState(null, '', `/${tab}${search}#${tab}`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Navigation may run from the render before the auth listener resolved.
  const handleAuthSuccess = () => {
    handleNavigate(currentTab === 'checkout' ? 'checkout' : currentTab === 'admin' ? 'admin' : 'account');
    setShowAuth(false);
  };

  if (loading && ['account','admin','auth','checkout','track'].includes(currentTab)) return <p role="status" className="p-12 text-center">بنتحقق من حسابك…</p>;
  if (unavailable && currentTab==='checkout') return <button className="m-10" onClick={()=>window.location.reload()}>تعذّر الاتصال بخدمة الطلبات. أعد المحاولة</button>;

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Full-Screen Authentication View
  if (showAuth || (!isAuthenticated && ['account','admin'].includes(currentTab))) {
    return (
      <AuthPage
        onSuccess={handleAuthSuccess}
        onClose={() => {
          setShowAuth(false);
          handleNavigate('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FBF8F2] text-[#211814] flex flex-col font-sans selection:bg-[#ff7b00] selection:text-white">
      {/* Header */}
      <Header
        settings={settings}
        cartCount={totalCartCount}
        currentTab={currentTab}
        onNavigate={handleNavigate}
        onOpenCart={() => handleNavigate('checkout')}
        onOpenAuth={() => setShowAuth(true)}
      />

      {/* Main Content Pages with smooth fade & slide-up */}
      <main
        key={currentTab === 'product-details' ? `prod-${currentProductId}` : currentTab}
        className={currentTab === 'studio' ? 'flex-1' : currentTab === 'home' ? 'home-main flex-1 pb-20 md:pb-0' : 'flex-1 animate-soft-slide-up pb-20 md:pb-0'}
      >
        {currentTab === 'home' && (
          <HomePage
            products={products}
            offers={offers}
            reviews={reviews}
            settings={settings}
            onNavigate={handleNavigate}
            onNavigateToProduct={handleNavigateToProduct}
            onAddToCart={handleAddToCart}
            onOpenDeliverySurvey={() => setIsDeliverySurveyOpen(true)}
          />
        )}

        {(currentTab === 'home' || currentTab === 'offers') && <GeoOffers settings={settings} offers={offers} onNavigate={handleNavigate}/> }

        {currentTab === 'studio' && (
          <React.Suspense fallback={<p role="status" className="min-h-[100svh] p-10 text-center">بنجهّز الصينية…</p>}>
            <StudioPage
              key={editId}
              initial={editId ? restoreTray(cart, editId) : []}
              editId={editId}
              products={products}
              status={catalogStatus}
              retry={loadCatalog}
              settings={settings}
              onSave={lines => {
                setCart(previous => [...previous.filter(line => !editId || line.tray?.id !== editId), ...lines]);
                handleNavigate('checkout');
              }}
              onNavigate={handleNavigate}
            />
          </React.Suspense>
        )}

        {currentTab === 'menu' && (
          <MenuPage
            filters={menuFilters}
            onFilterChange={setMenuFilters}
            products={products}
            onAddToCart={handleAddToCart}
            onNavigateToProduct={handleNavigateToProduct}
            onOpenDeliverySurvey={() => setIsDeliverySurveyOpen(true)}
            onOpenStudio={() => handleNavigate('studio')}
          />
        )}

        {currentTab === 'product-details' && (
          <ProductDetailsPage
            productId={currentProductId}
            products={products}
            onNavigate={handleNavigate}
            onNavigateToProduct={handleNavigateToProduct}
            onAddToCart={handleAddToCart}
            onOpenCart={() => handleNavigate('checkout')}
          />
        )}

        {currentTab === 'checkout' && (
          <CheckoutPage key={user?.id || 'guest'}
            cart={cart}
            products={products}
            settings={settings}
            onEditTray={id => {
              void loadCatalog();
              handleNavigate('studio', id);
            }}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onNavigate={handleNavigate}
          />
        )}

        {currentTab === 'track' && (
          <OrderTrackingPage key={user?.id || 'guest'}
            products={products}
            settings={settings}
            onNavigate={handleNavigate}
          />
        )}

        {currentTab === 'offers' && (
          <OffersPage
            offers={offers}
            onNavigate={handleNavigate}
          />
        )}

        {currentTab === 'reviews' && (
          <ReviewsPage
            reviews={reviews}
            onRefreshReviews={() => loadAllData()}
          />
        )}

        {currentTab === 'contact' && (
          <ContactPage
            settings={settings}
            onNavigate={handleNavigate}
          />
        )}

        {currentTab === 'account' && user && (
          <AccountSettingsPage key={user.id}
            user={user}
            isAdmin={isAdmin}
            settings={settings}
            products={products}
            onNavigate={handleNavigate}
            onSaveSettings={handleSaveStoreSettings}
          />
        )}

        {currentTab === 'admin' && user && !isAdmin && <p role="alert" className="p-16 text-center">هذا الحساب ما عنده صلاحية الإدارة.</p>}
        {currentTab === 'admin' && isAdmin && (
          <AdminPage key={user?.id || 'guest'}
            settings={settings}
            onRefreshGlobalSettings={() => loadAllData()}
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      {/* Delivery Survey Popup Modal */}
      <DeliverySurveyModal
        isOpen={isDeliverySurveyOpen}
        onClose={() => setIsDeliverySurveyOpen(false)}
      />

      {/* Footer */}
      <Footer settings={settings} onNavigate={handleNavigate} />

      {/* Mobile Fixed Bottom Navigation Bar */}
      {currentTab !== 'studio' && <MobileNav
        currentTab={currentTab}
        cartCount={totalCartCount}
        onNavigate={handleNavigate}
        onOpenCart={() => handleNavigate('checkout')}
      />}

      {/* Leave the builder's persistent action unobstructed. */}
      {currentTab !== 'studio' && <ChatbotWidget />}
    </div>
  );
}

// ─── Root Application Component ──────────────────────────────────────────────

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
