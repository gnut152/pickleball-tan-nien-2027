import { useState, useEffect, useMemo } from 'react';
import {
  UserPlus,
  Trash2,
  Search,
  Sparkles,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  Wallet,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  CheckCircle2,
  X,
} from 'lucide-react';
import { SAMPLE_PLAYERS } from '../utils/tournamentLogic';

const INITIAL_FORM = {
  name: '',
  dept: '',
  gender: 'Nam',
  tier: 'B',
  phone: '',
  shirtSize: 'L',
  joinGala: true,
};

const POPULAR_BANKS = [
  { id: 'VCB', name: 'Vietcombank (VCB)' },
  { id: 'BIDV', name: 'BIDV' },
  { id: 'TCB', name: 'Techcombank (TCB)' },
  { id: 'MB', name: 'MB Bank (MB)' },
  { id: 'ACB', name: 'ACB' },
  { id: 'VPB', name: 'VPBank (VPB)' },
  { id: 'TPB', name: 'TPBank (TPB)' },
  { id: 'ICB', name: 'VietinBank (ICB)' },
  { id: 'STB', name: 'Sacombank (STB)' },
  { id: 'VIB', name: 'VIB' },
  { id: 'OCB', name: 'OCB' },
  { id: 'BVB', name: 'BVBank (BVB)' },
  { id: 'OTHER', name: 'Ngân hàng khác (nhập mã)' },
];

export function stripVietnamese(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function buildVietQrMemo(prefix = 'PICKLEBIA', playerName = '') {
  const cleanPrefix = stripVietnamese(prefix)
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanName = stripVietnamese(playerName)
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${cleanPrefix || 'PICKLEBIA'} ${cleanName}`.trim().slice(0, 45).trim();
}

export function buildVietQrUrl(payment, memo) {
  const bankId = (payment?.bankId || '').trim().toUpperCase();
  const accountNo = (payment?.accountNo || '').trim().replace(/\s+/g, '');
  const accountName = (payment?.accountName || '').trim().toUpperCase();
  const feeAmount = Math.max(0, Math.round(Number(payment?.feeAmount) || 0));
  if (!bankId || !accountNo || feeAmount <= 0) return '';
  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(
    accountNo
  )}-compact2.png?amount=${feeAmount}&addInfo=${encodeURIComponent(
    memo
  )}&accountName=${encodeURIComponent(accountName)}`;
}

export function normalizePhoneForZalo(raw = '') {
  let digits = String(raw || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+84')) {
    digits = '0' + digits.slice(3);
  } else if (digits.startsWith('84') && digits.length >= 11) {
    digits = '0' + digits.slice(2);
  }
  digits = digits.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 11) return '';
  return digits;
}

export function formatVnd(amount) {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  return `${num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
}

function buildZaloMessage(player, payment, memo) {
  const name = player?.name || 'bạn';
  const feeText = formatVnd(payment?.feeAmount || 0);
  const bankId = (payment?.bankId || '').trim().toUpperCase();
  const accountNo = (payment?.accountNo || '').trim();
  const accountName = (payment?.accountName || '').trim().toUpperCase();
  const note = (payment?.paymentNote || '').trim();

  if (player?.isPaid) {
    return [
      `Chào ${name}! 🏓`,
      `BTC xác nhận bạn đã đăng ký thành công VÀ đã đóng đủ lệ phí (${feeText}) giải Pickle Bia Tân Niên 2027.`,
      '',
      `• Thời gian: 09/01/2027 (Check-in 13:30 · Gala 18:00)`,
      `• Địa điểm: Dankbar Resort, Quy Nhơn`,
      `• Theo dõi danh sách, bốc thăm & lịch đấu: https://pickle-bia.web.app`,
      '',
      `Cảm ơn bạn rất nhiều! Hẹn gặp trên sân nhé!`,
    ].join('\n');
  }

  return [
    `Chào ${name}! 🏓`,
    `BTC xác nhận bạn đã đăng ký thành công giải Pickle Bia Tân Niên 2027.`,
    '',
    `• Thời gian: 09/01/2027 (Check-in 13:30 · Gala 18:00)`,
    `• Địa điểm: Dankbar Resort, Quy Nhơn`,
    `• Theo dõi danh sách, bốc thăm & lịch đấu: https://pickle-bia.web.app`,
    '',
    `💰 Lệ phí: ${feeText}/VĐV`,
    `• Ngân hàng: ${bankId || '[chưa cấu hình]'} - STK: ${accountNo || '[chưa cấu hình]'}`,
    `• Chủ TK: ${accountName || '[chưa cấu hình]'}`,
    `• Nội dung CK: ${memo}`,
    note ? `\n${note}` : '',
    `Bạn chuyển khoản xong nhắn lại BTC xác nhận nhé. Hẹn gặp trên sân!`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export default function RegisterTab({
  config,
  btcConfig,
  players,
  isAdmin,
  onAddPlayer,
  onRemovePlayer,
  onSavePaymentConfig,
  onTogglePlayerPaid,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [agreedRules, setAgreedRules] = useState(false);

  // BTC Payment & Zalo state
  const payment = config?.payment || {};
  const [showPaymentPanel, setShowPaymentPanel] = useState(false);
  const [payForm, setPayForm] = useState({
    bankId: payment.bankId || 'VCB',
    customBankId: '',
    accountNo: payment.accountNo || '',
    accountName: payment.accountName || '',
    feeAmount: payment.feeAmount || 300000,
    memoPrefix: payment.memoPrefix || 'PICKLEBIA',
    paymentNote: payment.paymentNote || '',
  });
  const [savingPay, setSavingPay] = useState(false);
  const [paidFilter, setPaidFilter] = useState('ALL'); // 'ALL' | 'UNPAID' | 'PAID'
  const [modalPlayerId, setModalPlayerId] = useState(null);
  const [modalMsg, setModalMsg] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const known = POPULAR_BANKS.some((b) => b.id === payment.bankId && b.id !== 'OTHER');
    setPayForm({
      bankId: payment.bankId ? (known ? payment.bankId : 'OTHER') : 'VCB',
      customBankId: payment.bankId && !known ? payment.bankId : '',
      accountNo: payment.accountNo || '',
      accountName: payment.accountName || '',
      feeAmount: payment.feeAmount || 300000,
      memoPrefix: payment.memoPrefix || 'PICKLEBIA',
      paymentNote: payment.paymentNote || '',
    });
  }, [
    payment.bankId,
    payment.accountNo,
    payment.accountName,
    payment.feeAmount,
    payment.memoPrefix,
    payment.paymentNote,
  ]);

  const showToast = (text) => {
    setToast(text);
    setTimeout(() => setToast(''), 3000);
  };

  const drawStatus = btcConfig?.drawStatus || 'draft';
  const hasDrawPlan = btcConfig?.drawPlan && Object.keys(btcConfig.drawPlan).length > 0;

  const isPaymentConfigured = Boolean(
    payment.bankId && payment.accountNo && Number(payment.feeAmount) > 0
  );

  const modalPlayer = useMemo(
    () => players.find((p) => p.id === modalPlayerId) || null,
    [players, modalPlayerId]
  );

  const modalMemo = useMemo(
    () =>
      modalPlayer ? buildVietQrMemo(payment.memoPrefix || 'PICKLEBIA', modalPlayer.name) : '',
    [modalPlayer, payment.memoPrefix]
  );

  const modalQrUrl = useMemo(
    () => (modalPlayer ? buildVietQrUrl(payment, modalMemo) : ''),
    [modalPlayer, payment, modalMemo]
  );

  const modalNormalizedPhone = useMemo(
    () => (modalPlayer ? normalizePhoneForZalo(modalPlayer.phone) : ''),
    [modalPlayer]
  );

  useEffect(() => {
    if (modalPlayer) {
      setModalMsg(buildZaloMessage(modalPlayer, payment, modalMemo));
    }
  }, [modalPlayerId, modalPlayer?.isPaid, modalMemo, payment.bankId, payment.accountNo, payment.feeAmount]);

  const effectivePayBankId =
    payForm.bankId === 'OTHER' ? payForm.customBankId.trim().toUpperCase() : payForm.bankId;
  const previewMemo = buildVietQrMemo(payForm.memoPrefix || 'PICKLEBIA', 'NGUYEN VAN A');
  const previewQrUrl = buildVietQrUrl(
    {
      bankId: effectivePayBankId,
      accountNo: payForm.accountNo,
      accountName: payForm.accountName,
      feeAmount: payForm.feeAmount,
    },
    previewMemo
  );

  const paidCount = players.filter((p) => p.isPaid).length;
  const totalCollected = paidCount * (Number(payment.feeAmount) || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !form.name.trim()) return;
    if (!agreedRules) {
      setErrorMsg('Vui lòng tick đồng ý với Điều lệ giải trước khi đăng ký.');
      return;
    }
    if (isAdmin && drawStatus === 'open') {
      if (
        !window.confirm(
          'Cổng tự bốc thăm đang MỞ. Thêm VĐV lúc này sẽ làm lệch danh sách bốc thăm. Tiếp tục?'
        )
      ) {
        return;
      }
    }
    setSubmitting(true);
    setErrorMsg('');
    setMsg('');
    try {
      await onAddPlayer({
        ...form,
        joinGala: true,
        isPaid: false,
        name: form.name.trim(),
        dept: form.dept.trim() || 'Nội bộ',
      });
      setForm(INITIAL_FORM);
      setAgreedRules(false);
      setMsg(
        isAdmin && drawStatus === 'draft' && hasDrawPlan
          ? 'Đăng ký thành công! Lưu ý: hãy tạo lại sơ đồ ngầm trong tab Bốc thăm.'
          : 'Đăng ký thành công! Tên bạn đã xuất hiện trong danh sách.'
      );
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      setErrorMsg(err.message || 'Đăng ký thất bại, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePlayer = async (playerId) => {
    if (isAdmin && drawStatus === 'open') {
      if (
        !window.confirm(
          'Cổng tự bốc thăm đang MỞ. Xóa VĐV lúc này có thể làm hỏng kết quả bốc thăm. Tiếp tục?'
        )
      ) {
        return;
      }
    }
    await onRemovePlayer(playerId);
  };

  const handleSeedSample = async () => {
    if (!window.confirm('Thêm 16 VĐV mẫu vào danh sách để test bốc thăm?')) return;
    for (const p of SAMPLE_PLAYERS) {
      try {
        await onAddPlayer({ ...p, isPaid: false });
      } catch {
        // Bỏ qua nếu đã tồn tại
      }
    }
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!onSavePaymentConfig) return;
    setSavingPay(true);
    try {
      await onSavePaymentConfig({
        bankId: effectivePayBankId,
        accountNo: payForm.accountNo,
        accountName: payForm.accountName,
        feeAmount: payForm.feeAmount,
        memoPrefix: payForm.memoPrefix,
        paymentNote: payForm.paymentNote,
      });
      showToast('Đã lưu cấu hình tài khoản nhận lệ phí!');
    } catch (err) {
      showToast(err.message || 'Không thể lưu cấu hình.');
    } finally {
      setSavingPay(false);
    }
  };

  const handleCopyText = async (text, okLabel = 'Đã copy nội dung!') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okLabel);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(okLabel);
    }
  };

  const handleCopyGroupReminder = () => {
    const unpaid = players.filter((p) => !p.isPaid);
    if (unpaid.length === 0) {
      showToast('Tất cả VĐV đã đóng quỹ đầy đủ!');
      return;
    }
    const feeText = formatVnd(payment.feeAmount || 0);
    const listText = unpaid.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
    const text = [
      `📣 NHẮC NHỞ LỆ PHÍ PICKLE BIA TÂN NIÊN 2027 (${feeText}/VĐV)`,
      `Hiện còn ${unpaid.length} VĐV chưa hoàn tất đóng quỹ:`,
      listText,
      '',
      `Mọi người chuyển khoản xong nhắn lại BTC xác nhận nhé!`,
      `Xem danh sách & lịch đấu: https://pickle-bia.web.app`,
    ].join('\n');
    handleCopyText(text, 'Đã copy danh sách nhắc quỹ!');
  };

  const handleDownloadQr = async () => {
    if (!modalQrUrl || !modalPlayer) return;
    const slug = stripVietnamese(modalPlayer.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    try {
      const res = await fetch(modalQrUrl, { mode: 'cors' });
      if (!res.ok) throw new Error('HTTP error');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `QR-${slug || 'vdv'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      showToast('Đã tải ảnh QR!');
    } catch {
      window.open(modalQrUrl, '_blank', 'noopener,noreferrer');
      showToast('Trình duyệt chặn tải trực tiếp — đã mở ảnh QR ở tab mới!');
    }
  };

  const handleCopyQrImage = async () => {
    if (!modalQrUrl) return;
    try {
      if (!navigator.clipboard?.write || typeof window.ClipboardItem === 'undefined') {
        throw new Error('ClipboardItem unsupported');
      }
      const res = await fetch(modalQrUrl, { mode: 'cors' });
      if (!res.ok) throw new Error('Fetch failed');
      const blob = await res.blob();
      const pngBlob = blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' });
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pngBlob })]);
      showToast('Đã copy ảnh QR! Dán trực tiếp vào Zalo.');
    } catch {
      try {
        await navigator.clipboard.writeText(modalQrUrl);
        showToast('Trình duyệt không hỗ trợ copy ảnh — đã copy link ảnh QR!');
      } catch {
        window.open(modalQrUrl, '_blank', 'noopener,noreferrer');
        showToast('Đã mở ảnh QR ở tab mới để bạn lưu/gửi!');
      }
    }
  };

  const handleNextUnpaid = () => {
    const unpaid = players.filter((p) => !p.isPaid);
    if (unpaid.length === 0) {
      showToast('Tất cả VĐV đã đóng quỹ!');
      setModalPlayerId(null);
      return;
    }
    const curIdx = unpaid.findIndex((p) => p.id === modalPlayerId);
    const next = unpaid[(curIdx + 1) % unpaid.length];
    setModalPlayerId(next.id);
  };

  const filtered = players.filter((p) => {
    const matchText =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.dept || '').toLowerCase().includes(search.toLowerCase());
    if (!matchText) return false;
    if (!isAdmin) return true;
    if (paidFilter === 'PAID') return Boolean(p.isPaid);
    if (paidFilter === 'UNPAID') return !p.isPaid;
    return true;
  });

  return (
    <div className="two-col">
      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            <UserPlus size={18} color="var(--primary)" /> Tự đăng ký tham gia
          </h3>
        </div>

        <div
          style={{
            background: '#EFF3F0',
            borderRadius: 12,
            padding: 10,
            marginBottom: 16,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <img
            src="/images/register-card.webp"
            alt="Minh họa đăng ký vận động viên Pickleball"
            loading="lazy"
            style={{
              width: '100%',
              maxWidth: 260,
              maxHeight: 170,
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>

        {!config.registrationOpen && !isAdmin ? (
          <div className="empty-state">
            <p style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 6 }}>
              Cổng đăng ký đã đóng!
            </p>
            <p>BTC đã chốt danh sách để tiến hành bốc thăm. Vui lòng liên hệ BTC nếu cần hỗ trợ.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="reg-name">Họ và tên *</label>
              <input
                id="reg-name"
                type="text"
                required
                placeholder="VD: Nguyễn Minh Quân"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-phone">SĐT / Zalo</label>
              <input
                id="reg-phone"
                type="tel"
                placeholder="090xxxxxxx"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-gender">Giới tính</label>
              <select
                id="reg-gender"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </div>

            <div className="form-group">
              <label className="checkbox-row" style={{ cursor: 'default', flexWrap: 'wrap' }}>
                <input type="checkbox" checked={true} disabled={true} readOnly />
                <span>Tham gia Gala Dinner</span>
                <span className="badge badge-b">Bắt buộc</span>
              </label>
            </div>

            <div className="form-group">
              <label className="checkbox-row" style={{ cursor: 'pointer', alignItems: 'flex-start' }}>
                <input
                  id="reg-agree-rules"
                  type="checkbox"
                  checked={agreedRules}
                  onChange={(e) => {
                    setAgreedRules(e.target.checked);
                    if (e.target.checked && errorMsg) setErrorMsg('');
                  }}
                  style={{ marginTop: 3 }}
                />
                <span>
                  Tôi đã đọc và đồng ý với <strong>Điều lệ giải</strong> bên dưới
                </span>
              </label>
            </div>

            <button
              id="reg-submit-btn"
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting || !agreedRules}
            >
              {submitting ? 'Đang gửi...' : 'Xác nhận đăng ký'}
            </button>

            {msg && (
              <div
                style={{
                  marginTop: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--primary-soft)',
                  color: 'var(--primary)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                {msg}
              </div>
            )}

            {errorMsg && (
              <div
                style={{
                  marginTop: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                {errorMsg}
              </div>
            )}

            <div
              id="tournament-rules-box"
              style={{
                marginTop: 18,
                padding: '14px 16px',
                borderRadius: 12,
                background: '#EFF3F0',
                border: '1px solid var(--border)',
                fontSize: '0.84rem',
                lineHeight: 1.6,
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  color: 'var(--primary)',
                  marginBottom: 8,
                  fontSize: '0.9rem',
                }}
              >
                📜 Điều lệ giải (Mục đích vui vẻ &amp; gắn kết)
              </div>
              <ol
                style={{
                  paddingLeft: 18,
                  margin: 0,
                  display: 'grid',
                  gap: 6,
                  color: 'var(--text)',
                }}
              >
                <li>
                  <strong>Tinh thần số 1:</strong> Vui vẻ – An toàn – Giao lưu là chính. Cúp chỉ là
                  phụ, <strong>Gala Dinner 18:00</strong> mới là &ldquo;chung kết&rdquo; thật sự!
                </li>
                <li>
                  <strong>Trang phục &amp; Dụng cụ:</strong> Đồ thể thao thoải mái, giày thể thao
                  bám sân. BTC có bóng &amp; vợt dự phòng cho ai chưa có.
                </li>
                <li>
                  <strong>Bốc thăm công bằng:</strong> Ghép cặp theo kết quả bốc thăm, đã bốc là
                  vui vẻ chơi hết mình cùng đồng đội.
                </li>
                <li>
                  <strong>Đúng giờ:</strong> Check-in đúng giờ buổi chiều; đến trễ quá{' '}
                  <strong>10 phút</strong> coi như &ldquo;nhường điểm lấy vía&rdquo; cho đội bạn.
                </li>
                <li>
                  <strong>Fair-play &amp; An toàn:</strong> Tự giác gọi bóng, tình huống chưa rõ
                  thì đánh lại (Let). Mệt hoặc chấn thương thì báo nghỉ ngay, sức khỏe là trên hết.
                </li>
                <li>
                  <strong>Gala Dinner bắt buộc:</strong> Đã ra sân là có mặt ăn mừng lúc{' '}
                  <strong>18:00</strong> (được phép &ldquo;hòa giải&rdquo; mọi pha bỏ bóng trên sân
                  tại bàn tiệc!).
                </li>
              </ol>
            </div>
          </form>
        )}
      </section>

      <div style={{ display: 'grid', gap: 20 }}>
        {/* === CHỈ HIỂN THỊ TRONG CHẾ ĐỘ BTC === */}
        {isAdmin && (
          <section className="panel" style={{ marginBottom: 0, borderColor: 'var(--primary)' }}>
            <div
              className="panel-header"
              style={{ marginBottom: showPaymentPanel ? 16 : 0, cursor: 'pointer' }}
              onClick={() => setShowPaymentPanel((v) => !v)}
            >
              <h3 className="panel-title">
                <Wallet size={18} color="var(--primary)" /> Cấu hình tài khoản nhận lệ phí (Chỉ BTC thấy)
              </h3>
              <button type="button" className="btn btn-secondary btn-sm">
                {showPaymentPanel ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                {showPaymentPanel ? 'Thu gọn' : 'Mở cấu hình'}
              </button>
            </div>

            {showPaymentPanel && (
              <form onSubmit={handleSavePayment}>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="pay-bank">Ngân hàng VietQR</label>
                    <select
                      id="pay-bank"
                      value={payForm.bankId}
                      onChange={(e) => setPayForm({ ...payForm, bankId: e.target.value })}
                    >
                      {POPULAR_BANKS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {payForm.bankId === 'OTHER' ? (
                    <div className="form-group">
                      <label htmlFor="pay-custom-bank">Mã ngân hàng (VD: SHB, HDB)</label>
                      <input
                        id="pay-custom-bank"
                        type="text"
                        placeholder="SHB"
                        value={payForm.customBankId}
                        onChange={(e) => setPayForm({ ...payForm, customBankId: e.target.value })}
                      />
                    </div>
                  ) : (
                    <div className="form-group">
                      <label htmlFor="pay-fee">Lệ phí / VĐV (VNĐ)</label>
                      <input
                        id="pay-fee"
                        type="number"
                        min={0}
                        step={1000}
                        value={payForm.feeAmount}
                        onChange={(e) => setPayForm({ ...payForm, feeAmount: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                {payForm.bankId === 'OTHER' && (
                  <div className="form-group">
                    <label htmlFor="pay-fee-other">Lệ phí / VĐV (VNĐ)</label>
                    <input
                      id="pay-fee-other"
                      type="number"
                      min={0}
                      step={1000}
                      value={payForm.feeAmount}
                      onChange={(e) => setPayForm({ ...payForm, feeAmount: e.target.value })}
                    />
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="pay-account-no">Số tài khoản nhận tiền</label>
                    <input
                      id="pay-account-no"
                      type="text"
                      placeholder="Nhập STK..."
                      value={payForm.accountNo}
                      onChange={(e) => setPayForm({ ...payForm, accountNo: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="pay-account-name">Chủ tài khoản (in hoa không dấu)</label>
                    <input
                      id="pay-account-name"
                      type="text"
                      placeholder="NGUYEN VAN A"
                      value={payForm.accountName}
                      onChange={(e) => setPayForm({ ...payForm, accountName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="pay-prefix">Tiền tố nội dung CK</label>
                    <input
                      id="pay-prefix"
                      type="text"
                      placeholder="PICKLEBIA"
                      value={payForm.memoPrefix}
                      onChange={(e) => setPayForm({ ...payForm, memoPrefix: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="pay-note">Ghi chú / Hạn đóng (tùy chọn)</label>
                    <input
                      id="pay-note"
                      type="text"
                      placeholder="VD: Hạn đóng trước 07/01/2027"
                      value={payForm.paymentNote}
                      onChange={(e) => setPayForm({ ...payForm, paymentNote: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    id="save-payment-btn"
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingPay}
                  >
                    {savingPay ? 'Đang lưu...' : 'Lưu cấu hình'}
                  </button>

                  {previewQrUrl && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        background: '#EFF3F0',
                        padding: 8,
                        borderRadius: 10,
                      }}
                    >
                      <img
                        src={previewQrUrl}
                        alt="Xem trước VietQR mẫu"
                        style={{ width: 88, height: 88, objectFit: 'contain', borderRadius: 6, background: '#fff' }}
                      />
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text)' }}>QR mẫu (quét thử)</div>
                        <div className="mono">{previewMemo}</div>
                      </div>
                    </div>
                  )}
                </div>
              </form>
            )}
          </section>
        )}

        <section className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <h3 className="panel-title">Danh sách VĐV ({players.length})</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {isAdmin && players.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleCopyGroupReminder}
                >
                  <Copy size={14} /> Copy nhắc quỹ (nhóm Zalo)
                </button>
              )}
              {isAdmin && players.length === 0 && (
                <button className="btn btn-secondary btn-sm" onClick={handleSeedSample}>
                  <Sparkles size={14} /> Nạp 16 VĐV mẫu
                </button>
              )}
            </div>
          </div>

          {isAdmin && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                background: '#EFF3F0',
                padding: '10px 12px',
                borderRadius: 10,
                marginBottom: 14,
              }}
            >
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--primary)' }}>
                Đã đóng: {paidCount} / {players.length} VĐV — Đã thu:{' '}
                <span className="mono">{formatVnd(totalCollected)}</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'UNPAID', label: 'Chưa đóng' },
                  { id: 'PAID', label: 'Đã đóng' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`btn btn-sm ${paidFilter === f.id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPaidFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: 12, color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                placeholder="Tìm theo tên..."
                style={{ paddingLeft: 32 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">Chưa có VĐV nào phù hợp.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Họ tên</th>
                    <th>Giới tính</th>
                    <th>Gala</th>
                    {isAdmin && <th>Đã đóng quỹ</th>}
                    {isAdmin && <th>Thao tác</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="mono">{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>{p.name}</td>
                      <td>{p.gender}</td>
                      <td>{p.joinGala ? 'Có' : 'Không'}</td>
                      {isAdmin && (
                        <td>
                          <label className="checkbox-row" style={{ gap: 6 }}>
                            <input
                              type="checkbox"
                              checked={Boolean(p.isPaid)}
                              onChange={(e) =>
                                onTogglePlayerPaid && onTogglePlayerPaid(p.id, e.target.checked)
                              }
                            />
                            <span
                              className={`badge ${p.isPaid ? 'badge-done' : 'badge-pending'}`}
                            >
                              {p.isPaid ? 'Đã đóng' : 'Chưa đóng'}
                            </span>
                          </label>
                        </td>
                      )}
                      {isAdmin && (
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              title="Gửi thông tin & Mã VietQR qua Zalo"
                              onClick={() => setModalPlayerId(p.id)}
                            >
                              <QrCode size={14} /> Zalo / QR
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              title="Xóa VĐV"
                              onClick={() => handleDeletePlayer(p.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* === MODAL GỬI THÔNG TIN & MÃ VIETQR QUA ZALO (CHỈ BTC) === */}
      {isAdmin && modalPlayer && (
        <div className="modal-backdrop" onClick={() => setModalPlayerId(null)}>
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 560, maxHeight: '92vh', overflowY: 'auto' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.05rem', margin: 0 }}>
                Gửi thông tin &amp; Mã QR — {modalPlayer.name}
              </h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setModalPlayerId(null)}
              >
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                background: '#EFF3F0',
                padding: '8px 12px',
                borderRadius: 8,
                marginBottom: 12,
              }}
            >
              <label className="checkbox-row" style={{ fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={Boolean(modalPlayer.isPaid)}
                  onChange={(e) =>
                    onTogglePlayerPaid && onTogglePlayerPaid(modalPlayer.id, e.target.checked)
                  }
                />
                Đã đóng quỹ ({formatVnd(payment.feeAmount || 0)})
              </label>
              <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                CK: {modalMemo}
              </span>
            </div>

            {!isPaymentConfigured ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--amber-soft)',
                  color: '#92400e',
                  fontSize: '0.86rem',
                  marginBottom: 12,
                }}
              >
                Chưa cấu hình tài khoản ngân hàng / lệ phí. Hãy mở mục{' '}
                <strong>Cấu hình tài khoản nhận lệ phí</strong> để điền thông tin trước khi gửi mã QR.
              </div>
            ) : (
              <div style={{ textAlign: 'center', marginBottom: 12 }}>
                <img
                  src={modalQrUrl}
                  alt={`Mã VietQR cho ${modalPlayer.name}`}
                  style={{
                    width: '100%',
                    maxWidth: 260,
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: '#fff',
                  }}
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="zalo-msg-textarea">Nội dung tin nhắn (có thể sửa nhanh)</label>
              <textarea
                id="zalo-msg-textarea"
                rows={9}
                value={modalMsg}
                onChange={(e) => setModalMsg(e.target.value)}
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  fontFamily: 'inherit',
                  fontSize: '0.84rem',
                  lineHeight: 1.45,
                }}
              />
            </div>

            {!modalNormalizedPhone && (
              <div
                style={{
                  fontSize: '0.8rem',
                  color: '#92400e',
                  background: 'var(--amber-soft)',
                  padding: '6px 10px',
                  borderRadius: 6,
                  marginBottom: 10,
                }}
              >
                VĐV chưa để lại SĐT — hãy Copy tin nhắn &amp; ảnh QR gửi thủ công.
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleCopyText(modalMsg, 'Đã copy nội dung!')}
              >
                <Copy size={14} /> Copy tin nhắn
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!isPaymentConfigured}
                onClick={handleCopyQrImage}
              >
                <QrCode size={14} /> Copy ảnh QR
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!isPaymentConfigured}
                onClick={handleDownloadQr}
              >
                <Download size={14} /> Tải ảnh QR
              </button>
              <a
                href={modalNormalizedPhone ? `https://zalo.me/${modalNormalizedPhone}` : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={`btn btn-accent btn-sm ${!modalNormalizedPhone ? 'disabled' : ''}`}
                style={{
                  pointerEvents: modalNormalizedPhone ? 'auto' : 'none',
                  opacity: modalNormalizedPhone ? 1 : 0.5,
                  textDecoration: 'none',
                }}
                onClick={() => {
                  if (modalNormalizedPhone) {
                    showToast('Đã mở Zalo — dán tin nhắn & ảnh QR vào khung chat!');
                  }
                }}
              >
                <ExternalLink size={14} /> Mở Zalo VĐV
              </a>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleNextUnpaid}
              >
                Chuyển VĐV chưa đóng tiếp theo <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            zIndex: 80,
            background: '#0D4B2E',
            color: '#fff',
            padding: '10px 16px',
            borderRadius: 10,
            fontSize: '0.86rem',
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <CheckCircle2 size={16} color="#a3e635" />
          {toast}
        </div>
      )}
    </div>
  );
}
