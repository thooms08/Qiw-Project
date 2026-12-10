import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, CheckCircle, ChevronLeft, ExternalLink, MessageCircle, Upload, X } from 'lucide-react';
import {
  cancelOrderRequest,
  continuePaymentRequest,
  getOrderRequest,
  switchToDpRequest,
  uploadCustomerProofRequest,
} from '../api';
import { startConversationRequest } from '../../chat/api';
import { useGeolocation } from '../../../hooks/useGeolocation';
import OrderStatusBadge from '../components/OrderStatusBadge';
import CameraCapture from '../components/CameraCapture';
import { formatRupiah } from '../../../lib/format';
import { useNavigate } from 'react-router-dom';

export default function CustomerOrderDetailPage() {
  const { code } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { coords } = useGeolocation();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Batalkan
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelText, setCancelText] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Ubah ke DP
  const [switchDpOpen, setSwitchDpOpen] = useState(false);
  const [switchingDp, setSwitchingDp] = useState(false);

  // Foto bukti
  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const intervalRef = useRef(null);

  const load = useCallback(() => {
    getOrderRequest(code)
      .then(setOrder)
      .catch(() => setError('Pesanan tidak ditemukan atau tidak dapat diakses.'))
      .finally(() => setLoading(false));
  }, [code]);

  useEffect(() => {
    load();
    // Polling ringan saat status aktif
    intervalRef.current = window.setInterval(load, 15000);
    return () => window.clearInterval(intervalRef.current);
  }, [load]);

  // Tampilkan toast dari redirect pembayaran
  useEffect(() => {
    const payStatus = sp.get('payment');
    if (payStatus === 'success') showToast('Pembayaran berhasil. Menunggu verifikasi.');
    if (payStatus === 'failed') showToast('Pembayaran tidak berhasil. Coba lagi.');
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleCancel = async () => {
    if (!cancelReason) return;
    setCancelling(true);
    try {
      const { message } = await cancelOrderRequest(code, {
        reason_code: cancelReason,
        reason_text: cancelReason === 'other' ? cancelText : null,
      });
      showToast(message);
      setCancelOpen(false);
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? 'Gagal membatalkan.');
    } finally {
      setCancelling(false);
    }
  };

  const handleUploadProof = async (file) => {
    setUploading(true);
    setCameraOpen(false);
    try {
      const result = await uploadCustomerProofRequest(code, file, coords, setUploadProgress);
      showToast(`Foto terunggah (${result.count}/3${result.count >= 3 ? ' - syarat terpenuhi' : ''}).`);
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleContinuePayment = async () => {
    try {
      const { invoice_url } = await continuePaymentRequest(code);
      window.location.href = invoice_url;
    } catch (err) {
      showToast(err.response?.data?.message ?? 'Gagal memuat halaman pembayaran.');
    }
  };

  const handleSwitchToDp = async () => {
    setSwitchingDp(true);
    try {
      const result = await switchToDpRequest(code);
      setSwitchDpOpen(false);
      if (result.invoice_url) {
        window.location.href = result.invoice_url;
      } else {
        showToast(result.message ?? 'Metode diubah ke DP.');
        load();
      }
    } catch (err) {
      showToast(err.response?.data?.message ?? 'Gagal mengubah metode pembayaran.');
    } finally {
      setSwitchingDp(false);
    }
  };

  const handleOpenChat = async () => {
    if (!order?.partner?.id) return;
    try {
      const conv = await startConversationRequest({ partner_id: order.partner.id, service_id: order.service_id });
      navigate(`/chat/${conv.uuid}`);
    } catch {
      showToast('Gagal membuka chat.');
    }
  };

  if (loading) return <div className="flex flex-col gap-4 px-4 py-6">{[1,2,3].map(i=><div key={i} className="h-24 animate-pulse rounded-2xl bg-surface"/>)}</div>;
  if (error) return <div className="px-4 py-10 text-center text-sm text-ink-500">{error}</div>;

  const proofCount = order.customer_proofs_count ?? 0;
  const canUploadProof = order.status === 'in_progress' && proofCount < 10;
  const canCancel = order.status === 'waiting_payment' || order.status === 'waiting_confirmation';
  const canSwitchToDp = order.payment_method === 'cash'
    && ['waiting_confirmation', 'on_the_way', 'in_progress'].includes(order.status);

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md">
        <button onClick={() => navigate(-1)} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line active:scale-95" aria-label="Kembali">
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true"/>
        </button>
        <h1 className="text-base font-bold text-ink-900">Detail Pesanan</h1>
      </header>

      <div className="mx-auto max-w-2xl px-4 pb-32 pt-4 space-y-4">
        {/* Ringkasan status */}
        <div className="rounded-2xl bg-canvas p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-ink-900">{order.service_title}</p>
              <p className="text-xs text-ink-500 mt-0.5">{order.code}</p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>
          <div className="mt-3 flex flex-col gap-1 text-sm">
            <div className="flex justify-between"><span className="text-ink-500">Mitra</span><span className="font-semibold">{order.partner?.name}</span></div>
            <div className="flex justify-between"><span className="text-ink-500">Durasi</span><span className="font-semibold">{order.duration} {order.price_unit}</span></div>
            <div className="flex justify-between"><span className="text-ink-500">Total</span><span className="font-bold text-ink-900">{formatRupiah(order.total)}</span></div>
            <div className="flex justify-between"><span className="text-ink-500">Bayar</span><span className="font-semibold">{order.payment_method === 'xendit' ? `DP ${formatRupiah(order.dp_amount)} + Sisa ${formatRupiah(order.remaining_amount)} tunai` : 'Lunas tunai ke Mitra'}</span></div>
          </div>
        </div>

        {/* Aksi utama */}
        <div className="flex flex-col gap-2">
          {order.status === 'waiting_payment' && order.payment?.invoice_url && (
            <button onClick={handleContinuePayment} className="h-12 w-full rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95">
              Lanjutkan Pembayaran DP
            </button>
          )}

          {canUploadProof && (
            <div className="rounded-2xl bg-canvas p-4 shadow-sm">
              <p className="text-sm font-bold text-ink-900 mb-2">
                Foto bukti pelaksanaan ({proofCount}/3{proofCount >= 3 ? ' - terpenuhi' : ''})
              </p>
              <p className="text-xs text-ink-500 mb-3">Minimal 3 foto saat Mitra sedang bekerja. Pastikan Mitra bersedia difoto.</p>
              {uploading ? (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                  <span className="text-xs text-ink-500">{uploadProgress}%</span>
                </div>
              ) : (
                <button onClick={() => setCameraOpen(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-btn bg-brand text-white font-semibold hover:bg-brand-hover active:scale-95">
                  <Camera size={18} strokeWidth={2} aria-hidden="true"/>
                  Ambil Foto
                </button>
              )}
            </div>
          )}

          <button onClick={handleOpenChat} className="flex h-12 items-center justify-center gap-2 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95">
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true"/>
            Chat dengan Mitra
          </button>

          {canCancel && (
            <button onClick={() => setCancelOpen(true)} className="h-11 rounded-btn border border-line text-sm font-semibold text-danger hover:bg-brand-light active:scale-95">
              Batalkan Pesanan
            </button>
          )}

          {canSwitchToDp && (
            <button onClick={() => setSwitchDpOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-btn border border-link bg-link-light text-sm font-semibold text-link-dark hover:bg-link/10 active:scale-95">
              Ubah ke Bayar DP (40%)
            </button>
          )}
        </div>

        {/* Alamat */}
        {order.location && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            <p className="text-sm font-bold text-ink-900 mb-2">Lokasi pekerjaan</p>
            <p className="text-sm text-ink-700">{order.location.address_detail || `${order.location.regency_name}, ${order.location.province_name}`}</p>
            {order.location.latitude && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${order.location.latitude},${order.location.longitude}`} target="_blank" rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline">
                Buka di Google Maps <ExternalLink size={13} strokeWidth={2} aria-hidden="true"/>
              </a>
            )}
          </div>
        )}

        {/* Pengembalian dana */}
        {order.refund && (
          <div className={`rounded-2xl p-4 ${order.refund.status === 'succeeded' ? 'bg-success/10' : order.refund.status === 'manual' ? 'bg-accent-light' : 'bg-surface'}`}>
            <p className="text-sm font-bold text-ink-900">Status pengembalian dana</p>
            <p className="text-sm text-ink-700 mt-1">
              {order.refund.status === 'succeeded' && `Rp ${formatRupiah(order.refund.amount)} berhasil dikembalikan.`}
              {order.refund.status === 'manual' && 'Dana sedang diproses tim QIW. Harap tunggu beberapa hari kerja.'}
              {order.refund.status === 'pending' && 'Pengembalian dana sedang diproses.'}
              {order.refund.status === 'failed' && 'Pengembalian dana gagal. Sedang dicoba ulang.'}
            </p>
          </div>
        )}
      </div>

      {/* Dialog ubah ke DP */}
      <AnimatePresence>
        {switchDpOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center">
            <motion.div initial={{y:100}} animate={{y:0}} exit={{y:100}} className="flex max-h-[85dvh] w-full flex-col rounded-t-3xl bg-canvas p-6 md:mx-auto md:max-w-sm md:rounded-2xl">
              <div className="overflow-y-auto">
                <p className="text-lg font-bold text-ink-900 mb-2">Ubah ke Bayar DP?</p>
                <p className="text-sm text-ink-500 mb-4">Kamu akan diarahkan ke halaman pembayaran Xendit untuk membayar DP.</p>
                <div className="mb-4 rounded-2xl bg-surface p-4 flex flex-col gap-1.5 text-sm">
                  <div className="flex justify-between"><span className="text-ink-500">Total biaya</span><span className="font-semibold tabular-nums">{formatRupiah(order.total)}</span></div>
                  <div className="flex justify-between"><span className="text-ink-500">DP sekarang (40%)</span><span className="font-bold tabular-nums text-ink-900">{formatRupiah(Math.floor(order.total * 0.4))}</span></div>
                  <div className="flex justify-between"><span className="text-ink-500">Sisa ke Mitra setelah selesai</span><span className="font-semibold tabular-nums text-accent-dark">{formatRupiah(order.total - Math.floor(order.total * 0.4))}</span></div>
                </div>
              </div>
              <div className="flex shrink-0 gap-2 border-t border-line pt-3 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
                <button onClick={() => setSwitchDpOpen(false)} className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line">Batal</button>
                <button onClick={handleSwitchToDp} disabled={switchingDp}
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
                  {switchingDp ? 'Memproses...' : 'Bayar DP Sekarang'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog batalkan */}
      <AnimatePresence>
        {cancelOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center">
            <motion.div initial={{y:100}} animate={{y:0}} exit={{y:100}} className="w-full rounded-t-3xl bg-canvas p-6 md:mx-auto md:max-w-sm md:rounded-2xl">
              <p className="text-lg font-bold text-ink-900 mb-4">Batalkan pesanan?</p>
              {order.payment?.status === 'paid' && (
                <div className="mb-4 rounded-btn bg-link-light p-3 text-sm text-link-dark">Dana DP akan dikembalikan dalam beberapa hari kerja.</div>
              )}
              <div className="flex flex-col gap-2 mb-4">
                {[
                  {v:'wrong_service',l:'Salah pilih layanan'},{v:'reschedule',l:'Ingin ubah jadwal'},
                  {v:'price',l:'Harga tidak sesuai'},{v:'found_alternative',l:'Menemukan alternatif'},{v:'other',l:'Alasan lain'},
                ].map((r) => (
                  <button key={r.v} type="button" onClick={() => setCancelReason(r.v)}
                    className={`h-10 rounded-btn text-sm font-semibold transition-all ${cancelReason === r.v ? 'bg-ink-900 text-white' : 'bg-surface text-ink-700 hover:bg-line'}`}>
                    {r.l}
                  </button>
                ))}
              </div>
              {cancelReason === 'other' && (
                <textarea value={cancelText} onChange={(e) => setCancelText(e.target.value)} rows={3}
                  placeholder="Tuliskan alasanmu..."
                  className="w-full rounded-btn border border-line bg-canvas px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-link mb-4" />
              )}
              <div className="flex gap-2">
                <button onClick={() => setCancelOpen(false)} className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line">Batal</button>
                <button onClick={handleCancel} disabled={!cancelReason || cancelling || (cancelReason === 'other' && !cancelText)}
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
                  {cancelling ? 'Memproses...' : 'Konfirmasi'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog kamera */}
      <AnimatePresence>
        {cameraOpen && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 bg-ink-900 flex flex-col">
            <div className="flex items-center gap-3 px-4 py-3">
              <button onClick={() => setCameraOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white" aria-label="Tutup">
                <X size={20} strokeWidth={2} aria-hidden="true"/>
              </button>
              <p className="text-sm font-semibold text-white">Foto bukti ({proofCount}/3 sudah diunggah)</p>
            </div>
            <div className="flex-1 p-4">
              <CameraCapture onCapture={handleUploadProof} onCancel={() => setCameraOpen(false)}
                hint="Pastikan Mitra terlihat sedang bekerja di foto." />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:16}}
            className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float" role="status">
            <CheckCircle size={15} strokeWidth={2} aria-hidden="true"/>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
