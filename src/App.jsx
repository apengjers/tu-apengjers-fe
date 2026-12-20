import './App.css';
import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from './components/Layout';
import ScrollToTop from './components/ScrollToTop';
const HomeSections = lazy(() => import('./components/HomeSections'));
const NotFound = lazy(() => import('./components/NotFound'));
const CekTransaksi = lazy(() => import('./pages/CekTransaksi'));
const PaymentPage = lazy(() => import('./pages/PaymentPage'));
const AdminProduct = lazy(() => import('./pages/AdminProduct'));
const JokiRobloxPage = lazy(() => import('./pages/JokiRobloxPage'));
const GiftItemPage = lazy(() => import('./pages/GiftItemPage'));
const OrderFormPage = lazy(() => import('./pages/OrderFormPage'));
const CaraOrderPage = lazy(() => import('./pages/CaraOrderPage'));
const RiwayatTransaksi = lazy(() => import('./pages/RiwayatTransaksi'));
const ProfilePage = lazy(() => import('./pages/ProfilPage'));

function PageLoading() {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-7xl items-center justify-center px-4 py-12" aria-live="polite">
      <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-800" aria-hidden="true" />
        Memuat halaman…
      </div>
    </main>
  );
}

function LazyPage({ component: Component, ...props }) {
  return <Suspense fallback={<PageLoading />}><Component {...props} /></Suspense>;
}


function HomePage() {
  return <Suspense fallback={<PageLoading />}><HomeSections /></Suspense>;
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="joki-roblox" element={<LazyPage component={JokiRobloxPage} />} />
          <Route path="joki-roblox/:gameSlug" element={<LazyPage component={JokiRobloxPage} />} />
          <Route path="gift-item" element={<LazyPage component={GiftItemPage} />} />
          <Route path="gift-item/:gameSlug" element={<LazyPage component={GiftItemPage} />} />
          <Route path="pesan/joki-roblox" element={<LazyPage component={OrderFormPage} orderType="joki" />} />
          <Route path="pesan/gift-item" element={<LazyPage component={OrderFormPage} orderType="gift" />} />
          <Route path="cara-order" element={<LazyPage component={CaraOrderPage} />} />
          <Route path="riwayat" element={<LazyPage component={RiwayatTransaksi} />} />
          <Route path="profil" element={<LazyPage component={ProfilePage} />} />
          <Route path="admin" element={<LazyPage component={AdminProduct} />} />
          <Route path="*" element={<LazyPage component={NotFound} />} />
          <Route path="cek-transaksi" element={<LazyPage component={CekTransaksi} />} />
          <Route path="pembayaran/:orderCode" element={<LazyPage component={PaymentPage} />} />
          <Route path="adminproduct" element={<LazyPage component={AdminProduct} />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
