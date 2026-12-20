import { useCallback, useEffect, useRef, useState } from "react";
import api from "../lib/api";
import { FiAlertCircle, FiCheck, FiCopy, FiInbox, FiRefreshCw, FiSearch, FiUser, FiX } from "react-icons/fi";

const TABS = [
  { id: "perlu-diproses", label: "Perlu Diproses", empty: "Tidak ada pesanan yang perlu diproses." },
  { id: "sedang-diproses", label: "Sedang Diproses", empty: "Tidak ada pesanan yang sedang dikerjakan." },
  { id: "selesai", label: "Pesanan Selesai", empty: "Belum ada pesanan selesai." },
  { id: "perlu-refund", label: "Perlu Refund", empty: "Tidak ada refund yang menunggu." },
  { id: "semua", label: "Semua Pesanan", empty: "Belum ada pesanan." },
];
const JENIS = [{ id: "", label: "Semua" }, { id: "joki", label: "Joki" }, { id: "gift", label: "Gift Item" }];
const REFRESH_MS = 20000;

const money = (value) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value) || 0);
const dateTime = (value) => new Date(value).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const needsRefund = (order) => order.paymentStatus === "refund_required" || (order.paymentStatus === "paid" && order.status === "cancelled");
const isReady = (order) => order.paymentStatus === "paid" && ["new", "confirmed"].includes(order.status);

// Midtrans hanya bisa mengembalikan dana untuk QRIS dan e-wallet. VA harus ditransfer manual.
const canRefundInMidtrans = (order) => ["qris", "gopay", "shopeepay"].includes(order.paymentType);
const refundGuide = (order) => canRefundInMidtrans(order)
  ? "Buka transaksi ini di dashboard Midtrans, lalu pilih Refund."
  : "Minta nomor rekening pembeli lewat WhatsApp, lalu transfer manual.";

function statusBadge(order) {
  if (needsRefund(order)) return { label: "Perlu refund", tone: "bg-rose-100 text-rose-800" };
  if (order.paymentStatus === "refunded") return { label: "Sudah direfund", tone: "bg-slate-100 text-slate-700" };
  if (order.status === "cancelled") return { label: "Dibatalkan", tone: "bg-slate-100 text-slate-700" };
  if (order.status === "completed") return { label: "Selesai", tone: "bg-emerald-100 text-emerald-800" };
  if (order.status === "processing") return { label: "Sedang diproses", tone: "bg-blue-100 text-blue-800" };
  if (isReady(order)) return { label: "Perlu diproses", tone: "bg-amber-100 text-amber-900" };
  return { label: "Belum dibayar", tone: "bg-slate-100 text-slate-700" };
}

const primaryButton = "min-h-10 rounded-lg bg-blue-900 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60";
const quietButton = "min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60";

function AccountAccess({ order }) {
  const [access, setAccess] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!access) return;
    const timer = setTimeout(() => setAccess(null), 30000);
    const hide = () => { if (document.hidden) setAccess(null); };
    document.addEventListener("visibilitychange", hide);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", hide); };
  }, [access]);
  const reveal = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post(`/api/orders/${order._id}/credentials`);
      setAccess(data);
    } catch (err) {
      setError(err.response?.data?.message || "Akses akun gagal dibuka");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="mt-3">
      <button type="button" disabled={loading} onClick={access ? () => setAccess(null) : reveal} className={quietButton}>
        {loading ? "Membuka…" : access ? "Sembunyikan akses akun" : "Lihat akses akun"}
      </button>
      {access && <dl className="mt-2 grid gap-3 rounded-lg bg-slate-100 p-3 sm:grid-cols-2">
        <Detail label="Password"><span className="select-all break-all">{access.password}</span></Detail>
        <Detail label="Kode backup">{access.backupCodes?.length ? <ul>{access.backupCodes.map((code, index) => <li key={index} className="select-all break-all">{code}</li>)}</ul> : "Tidak diisi pembeli"}</Detail>
      </dl>}
      {error && <p role="alert" className="mt-2 text-sm text-rose-800">{error}</p>}
    </div>
  );
}

function Detail({ label, children }) {
  return <div className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 break-words text-sm font-semibold text-slate-800">{children}</dd></div>;
}

function OrderCard({ order, tab, busy, onClaim, onAsk }) {
  const [copied, setCopied] = useState(false);
  const badge = statusBadge(order);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(order.orderCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* kode tetap terlihat dan bisa disalin manual */ }
  };
  const unpaid = order.status !== "cancelled" && order.status !== "completed" && order.paymentStatus === "unpaid";
  // Pesanan yang sedang dikerjakan hanya bisa dibatalkan dari Semua Pesanan.
  const canCancel = ["new", "confirmed"].includes(order.status) || (order.status === "processing" && tab === "semua");

  return (
    <li className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
          <span className="truncate font-semibold text-slate-700" title={order.orderCode}>{order.orderCode}</span>
          <button type="button" onClick={copyCode} aria-label={copied ? "Nomor pesanan tersalin" : "Salin nomor pesanan"} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">{copied ? <FiCheck className="text-emerald-700" /> : <FiCopy />}</button>
          <span className="shrink-0">{dateTime(order.createdAt)}</span>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.tone}`}>{badge.label}</span>
      </div>

      <div className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">{order.productName} × {order.quantity}</h3>
            <p className="mt-0.5 text-sm text-slate-600">{order.jenis === "gift" ? "Gift Item" : "Joki Roblox"}{order.gameName && `, ${order.gameName}`}</p>
          </div>
          <p className="text-base font-bold tabular-nums text-slate-900">{money(order.totalPrice)}</p>
        </div>

        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <Detail label="Username Roblox">{order.recipientUsername || order.robloxUsername || "Tidak ada"}</Detail>
          <Detail label="WhatsApp"><a href={`https://wa.me/${String(order.whatsapp).replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="text-blue-800 hover:underline">{order.whatsapp}</a></Detail>
          <Detail label="Metode bayar">{order.paymentType || order.paymentChannel || order.requestedPaymentMethod || "Belum dipilih"}</Detail>
          {order.notes && <div className="sm:col-span-3"><Detail label="Catatan"><span className="whitespace-pre-line">{order.notes}</span></Detail></div>}
        </dl>

        {order.jenis === "joki" && order.status === "processing" && order.paymentStatus === "paid" && <AccountAccess order={order} />}

        {needsRefund(order) && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm leading-6 text-rose-900">Kembalikan {money(order.totalPrice)} ke pembeli. {refundGuide(order)}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-sm text-slate-600">
            {order.handledByName && <p className="flex items-center gap-1.5"><FiUser aria-hidden="true" className="shrink-0" /><span>Diproses oleh <strong className="text-slate-900">{order.handledByName}</strong>{order.handledAt && `, ${dateTime(order.handledAt)}`}</span></p>}
            {order.completedByName && order.completedByName !== order.handledByName && <p>Diselesaikan oleh <strong className="text-slate-900">{order.completedByName}</strong></p>}
            {order.cancelledByName && <p>Dibatalkan oleh <strong className="text-slate-900">{order.cancelledByName}</strong></p>}
            {order.refundedByName && <p>Refund oleh <strong className="text-slate-900">{order.refundedByName}</strong></p>}
          </div>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {canCancel && <button type="button" disabled={busy} onClick={() => onAsk("cancel", order)} className={quietButton}>Batalkan pesanan</button>}
            {unpaid && <button type="button" disabled={busy} onClick={() => onAsk("paid", order)} className={quietButton}>Tandai lunas</button>}
            {isReady(order) && <button type="button" disabled={busy} onClick={() => onClaim(order)} className={primaryButton}>{busy ? "Memproses…" : "Konfirmasi pesanan"}</button>}
            {order.status === "processing" && <button type="button" disabled={busy} onClick={() => onAsk("complete", order)} className={primaryButton}>Selesaikan pesanan</button>}
            {needsRefund(order) && <button type="button" disabled={busy} onClick={() => onAsk("refunded", order)} className={primaryButton}>Dana sudah dikembalikan</button>}
          </div>
        </div>
      </div>
    </li>
  );
}

function confirmation({ action, order }) {
  if (action === "cancel") {
    return order.paymentStatus === "paid"
      ? { title: "Batalkan pesanan yang sudah dibayar?", text: `Pesanan masuk ke Perlu Refund dan ${money(order.totalPrice)} harus dikembalikan ke pembeli. Uangnya tidak kembali otomatis. ${refundGuide(order)}`, confirm: "Batalkan pesanan", danger: true, update: { status: "cancelled" } }
      : { title: "Batalkan pesanan ini?", text: "Pesanan belum dibayar, jadi tidak perlu refund. Stok akan dikembalikan.", confirm: "Batalkan pesanan", danger: true, update: { status: "cancelled" } };
  }
  if (action === "complete") return { title: "Selesaikan pesanan ini?", text: order.jenis === "joki" ? "Pastikan joki sudah selesai. Password dan kode backup pembeli akan dihapus, dan status tidak bisa dikembalikan." : "Pastikan item sudah diterima pembeli. Status tidak bisa dikembalikan.", confirm: "Selesaikan pesanan", update: { status: "completed" } };
  if (action === "paid") return { title: "Tandai sudah lunas?", text: `Lakukan ini hanya kalau ${money(order.totalPrice)} sudah kamu terima di luar Midtrans.`, confirm: "Tandai lunas", update: { paymentStatus: "paid" } };
  return { title: "Dana sudah dikembalikan?", text: `Pastikan ${money(order.totalPrice)} benar-benar sudah dikirim ke pembeli. Tombol ini hanya mencatat, tidak mengirim uang.`, confirm: "Ya, sudah dikembalikan", update: { paymentStatus: "refunded" } };
}

function ConfirmDialog({ request, busy, onClose, onConfirm }) {
  const ref = useRef(null);
  const content = confirmation(request);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }} aria-labelledby="order-confirm-title" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-left shadow-xl backdrop:bg-slate-950/50">
      <h3 id="order-confirm-title" className="text-lg font-bold text-slate-900">{content.title}</h3>
      <p className="mt-2 text-sm font-semibold text-slate-700">{request.order.productName} × {request.order.quantity}</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">{content.text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" disabled={busy} onClick={onClose} className={quietButton}>Kembali</button>
        <button type="button" disabled={busy} onClick={() => onConfirm(request.order, content.update)} className={content.danger ? `${primaryButton} !bg-rose-700 hover:!bg-rose-800` : primaryButton}>{busy ? "Menyimpan…" : content.confirm}</button>
      </div>
    </dialog>
  );
}

export default function OrdersAdminPanel({ initialTab = "perlu-diproses" }) {
  const [tab, setTab] = useState(initialTab);
  const [jenis, setJenis] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ orders: [], total: 0, pages: 0 });
  const [counts, setCounts] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [savingId, setSavingId] = useState("");
  const [request, setRequest] = useState(null);
  const latestLoad = useRef(0);

  const load = useCallback(async (silent = false) => {
    const loadId = ++latestLoad.current;
    if (!silent) setIsLoading(true);
    try {
      const params = { tab, page, ...(jenis ? { jenis } : {}), ...(search ? { search } : {}) };
      const [list, tabCounts] = await Promise.all([api.get("/api/orders", { params }), api.get("/api/orders/tab-counts")]);
      if (loadId !== latestLoad.current) return; // tab sudah diganti; abaikan jawaban lama
      setResult(list.data);
      setCounts(tabCounts.data);
      // Pesanan terakhir di halaman ini sudah pindah: mundur ke halaman yang masih ada isinya.
      if (!list.data.orders.length && page > 1) setPage(Math.max(list.data.pages, 1));
    } catch {
      if (loadId === latestLoad.current && !silent) setErrorMessage("Daftar pesanan gagal dimuat. Periksa koneksi lalu muat ulang.");
    } finally {
      if (loadId === latestLoad.current) setIsLoading(false);
    }
  }, [tab, page, jenis, search]);

  useEffect(() => { load(); }, [load]);

  // Supaya pesanan yang diambil admin lain cepat hilang dari antrean.
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) load(true); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const openTab = (nextTab) => {
    setErrorMessage("");
    setNotice("");
    if (nextTab === tab) return;
    setResult({ orders: [], total: 0, pages: 0 });
    setIsLoading(true);
    setPage(1);
    setTab(nextTab);
  };

  const save = async (order, send, { nextTab, message }) => {
    setSavingId(order._id);
    setErrorMessage("");
    setNotice("");
    try {
      await send();
      setRequest(null);
      if (nextTab && nextTab !== tab) openTab(nextTab);
      else await load(true);
      setNotice(message);
    } catch (error) {
      setRequest(null);
      await load(true);
      setErrorMessage(error.response?.data?.message || "Perubahan gagal disimpan. Coba lagi.");
    } finally {
      setSavingId("");
    }
  };

  const claim = (order) => save(order, () => api.post(`/api/orders/${order._id}/claim`), {
    nextTab: "sedang-diproses",
    message: `${order.productName} sekarang kamu yang proses.`,
  });

  const update = (order, change) => save(order, () => api.patch(`/api/orders/${order._id}`, change), {
    nextTab: change.status === "cancelled" && order.paymentStatus === "paid" ? "perlu-refund" : undefined,
    message: change.status === "completed" ? "Pesanan selesai."
      : change.status === "cancelled" ? (order.paymentStatus === "paid" ? "Pesanan dibatalkan. Kembalikan dananya ke pembeli." : "Pesanan dibatalkan.")
        : change.paymentStatus === "refunded" ? "Refund sudah dicatat." : "Pesanan ditandai lunas.",
  });

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const activeTab = TABS.find((item) => item.id === tab);
  const isFiltered = Boolean(search || jenis);

  return (
    <section className="text-left">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900">Riwayat Pesanan</h2>
        <button type="button" onClick={() => { setErrorMessage(""); load(); }} disabled={isLoading} className={`${quietButton} inline-flex items-center gap-2`}><FiRefreshCw aria-hidden="true" className={isLoading ? "animate-spin" : ""} /> Muat ulang</button>
      </div>

      <nav aria-label="Status pesanan" className="mt-4 flex overflow-x-auto border-b border-slate-200">
        {TABS.map((item) => (
          <button key={item.id} type="button" aria-current={tab === item.id ? "page" : undefined} onClick={() => openTab(item.id)} className={`flex min-h-12 flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-4 text-sm ${tab === item.id ? "border-blue-800 font-bold text-blue-800" : "border-transparent font-semibold text-slate-600 hover:text-slate-900"}`}>
            {item.label}
            {counts[item.id] > 0 && <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs font-bold tabular-nums ${item.id === "sedang-diproses" ? "bg-slate-200 text-slate-700" : "bg-rose-600 text-white"}`}>{counts[item.id]}</span>}
          </button>
        ))}
      </nav>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <form onSubmit={submitSearch} role="search" className="relative min-w-0 flex-1 basis-64">
          <FiSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input type="text" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} aria-label="Cari pesanan" placeholder="Nomor pesanan, username, WA, atau produk" className="min-h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-10 text-sm outline-none placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
          {searchInput && <button type="button" aria-label="Hapus pencarian" onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }} className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded text-slate-500 hover:bg-slate-100"><FiX /></button>}
        </form>
        <div role="group" aria-label="Jenis pesanan" className="flex gap-2">
          {JENIS.map((item) => <button key={item.id} type="button" aria-pressed={jenis === item.id} onClick={() => { setJenis(item.id); setPage(1); }} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${jenis === item.id ? "border-blue-800 bg-blue-50 text-blue-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{item.label}</button>)}
        </div>
      </div>

      {errorMessage && <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-900"><FiAlertCircle aria-hidden="true" className="shrink-0" />{errorMessage}</p>}
      {notice && <p role="status" className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"><FiCheck aria-hidden="true" className="shrink-0" />{notice}</p>}

      {isLoading && !result.orders.length ? <p className="py-16 text-center text-sm text-slate-600">Memuat pesanan…</p>
        : result.orders.length ? <ul className="mt-4 space-y-3">{result.orders.map((order) => <OrderCard key={order._id} order={order} tab={tab} busy={savingId === order._id} onClaim={claim} onAsk={(action, target) => setRequest({ action, order: target })} />)}</ul>
          : <div className="mt-4 rounded-xl border border-slate-200 py-16 text-center text-sm text-slate-600"><FiInbox aria-hidden="true" className="mx-auto mb-3 h-8 w-8 text-slate-400" />{isFiltered ? "Tidak ada pesanan yang cocok dengan pencarian ini." : activeTab.empty}</div>}

      {result.pages > 1 && <div className="mt-5 flex items-center justify-center gap-3 text-sm text-slate-700">
        <button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage(page - 1)} className={quietButton}>Sebelumnya</button>
        <span className="tabular-nums">Halaman {page} dari {result.pages}</span>
        <button type="button" disabled={page >= result.pages || isLoading} onClick={() => setPage(page + 1)} className={quietButton}>Berikutnya</button>
      </div>}

      {request && <ConfirmDialog request={request} busy={savingId === request.order._id} onClose={() => setRequest(null)} onConfirm={update} />}
    </section>
  );
}
