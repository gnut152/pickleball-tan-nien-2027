import { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Copy,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  Search,
  ExternalLink,
  Wallet,
  X,
} from 'lucide-react';

const EXPENSE_CATEGORIES = [
  'Sân bãi',
  'Bóng thi đấu',
  'Cúp & Giải thưởng',
  'Backdrop & In ấn',
  'Nước uống & Y tế',
  'Trọng tài & Vận hành',
  'Khác (thi giải)',
];

const EXPENSE_STATUS_META = {
  planned: { label: 'Dự kiến', badge: 'badge-pending' },
  deposited: { label: 'Đã cọc', badge: 'badge-a' },
  paid: { label: 'Đã tất toán', badge: 'badge-done' },
};

const EMPTY_EXPENSE = {
  id: null,
  title: '',
  category: 'Sân bãi',
  plannedAmount: '',
  actualAmount: '',
  status: 'planned',
  paidBy: '',
  isReimbursed: false,
  note: '',
  receiptUrl: '',
};

const EMPTY_INCOME = {
  id: null,
  title: '',
  amount: '',
  sourceType: 'sponsor',
  payerName: '',
  status: 'received',
  note: '',
};

function formatVnd(amount) {
  const num = Math.round(Number(amount) || 0);
  const abs = Math.abs(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${num < 0 ? '-' : ''}${abs}đ`;
}

function formatInputMoney(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseInputMoney(formatted) {
  const digits = String(formatted || '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatShortDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

function isSafeHttpUrl(url) {
  return /^https?:\/\//i.test((url || '').trim());
}

export default function FundTransparencyView({
  config,
  players = [],
  finance = { extraIncomes: [], expenses: [] },
  isAdmin,
  onBack,
  onTogglePlayerPaid,
  onSaveExpense,
  onRemoveExpense,
  onToggleExpenseReimbursed,
  onSaveIncome,
  onRemoveIncome,
}) {
  const payment = config?.payment || {};
  const feeAmount = Math.max(0, Number(payment.feeAmount) || 0);
  const extraIncomes = Array.isArray(finance?.extraIncomes) ? finance.extraIncomes : [];
  const expenses = Array.isArray(finance?.expenses) ? finance.expenses : [];

  const [feeFilter, setFeeFilter] = useState('ALL'); // 'ALL' | 'PAID' | 'PENDING'
  const [feeSearch, setFeeSearch] = useState('');
  const [financeTab, setFinanceTab] = useState('expenses'); // 'expenses' | 'incomes'

  // BTC forms
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE);
  const [expenseErr, setExpenseErr] = useState('');

  const [showIncomeForm, setShowIncomeForm] = useState(false);
  const [incomeForm, setIncomeForm] = useState(EMPTY_INCOME);
  const [incomeErr, setIncomeErr] = useState('');

  // Zalo Template modal
  const [zaloModal, setZaloModal] = useState(null); // { title, text } | null
  const [toast, setToast] = useState('');

  const showToast = (text) => {
    setToast(text);
    setTimeout(() => setToast(''), 2800);
  };

  const handleCopyText = async (text, label = 'Đã copy!') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(label);
    }
  };

  // --- KPI Calculations ---
  const paidPlayers = useMemo(() => players.filter((p) => Boolean(p.isPaid)), [players]);
  const pendingPlayers = useMemo(() => players.filter((p) => !p.isPaid), [players]);

  const receivedExtraTotal = useMemo(
    () =>
      extraIncomes
        .filter((i) => i.status === 'received')
        .reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    [extraIncomes]
  );

  const allExtraTotal = useMemo(
    () => extraIncomes.reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    [extraIncomes]
  );

  const feeCollectedActual = paidPlayers.length * feeAmount;
  const totalActualIncome = feeCollectedActual + receivedExtraTotal;

  const actualExpenses = useMemo(
    () => expenses.filter((e) => e.status !== 'planned'),
    [expenses]
  );
  const totalActualExpense = useMemo(
    () => actualExpenses.reduce((sum, e) => sum + (Number(e.actualAmount) || 0), 0),
    [actualExpenses]
  );

  const currentBalance = totalActualIncome - totalActualExpense;

  const totalProjectedIncome = players.length * feeAmount + allExtraTotal;
  const totalProjectedExpense = useMemo(
    () =>
      expenses.reduce((sum, e) => {
        const planned = Number(e.plannedAmount) || 0;
        const actual = Number(e.actualAmount) || 0;
        return sum + (planned > 0 ? planned : actual);
      }, 0),
    [expenses]
  );
  const projectedRemaining = totalProjectedIncome - totalProjectedExpense;

  const feePct = players.length > 0 ? Math.round((paidPlayers.length / players.length) * 100) : 0;

  // --- Sorted & Filtered Player Fee List ---
  const sortedPlayers = useMemo(() => {
    const q = feeSearch.trim().toLowerCase();
    const list = players.filter((p) => {
      if (q && !(p.name || '').toLowerCase().includes(q)) return false;
      if (feeFilter === 'PAID') return Boolean(p.isPaid);
      if (feeFilter === 'PENDING') return !p.isPaid;
      return true;
    });
    return [...list].sort((a, b) => {
      if (Boolean(a.isPaid) !== Boolean(b.isPaid)) {
        return a.isPaid ? -1 : 1;
      }
      if (a.isPaid && b.isPaid && (a.paidAt || b.paidAt)) {
        return (Number(b.paidAt) || 0) - (Number(a.paidAt) || 0);
      }
      return (a.name || '').localeCompare(b.name || '', 'vi');
    });
  }, [players, feeFilter, feeSearch]);

  // --- Category Summary ---
  const categoryTotals = useMemo(() => {
    const map = {};
    expenses.forEach((e) => {
      const cat = e.category || 'Khác (thi giải)';
      const val = e.status === 'planned' ? Number(e.plannedAmount) || 0 : Number(e.actualAmount) || 0;
      map[cat] = (map[cat] || 0) + val;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  // --- Handlers: Expense ---
  const openNewExpense = () => {
    setExpenseForm(EMPTY_EXPENSE);
    setExpenseErr('');
    setShowExpenseForm(true);
  };

  const openEditExpense = (exp) => {
    setExpenseForm({
      id: exp.id,
      title: exp.title || '',
      category: exp.category || 'Sân bãi',
      plannedAmount: exp.plannedAmount ? formatInputMoney(exp.plannedAmount) : '',
      actualAmount: exp.actualAmount ? formatInputMoney(exp.actualAmount) : '',
      status: exp.status || 'planned',
      paidBy: exp.paidBy || '',
      isReimbursed: Boolean(exp.isReimbursed),
      note: exp.note || '',
      receiptUrl: exp.receiptUrl || '',
    });
    setExpenseErr('');
    setShowExpenseForm(true);
  };

  const handleExpenseStatusChange = (nextStatus) => {
    setExpenseForm((prev) => {
      const next = { ...prev, status: nextStatus };
      if (nextStatus === 'paid' && !prev.actualAmount && prev.plannedAmount) {
        next.actualAmount = prev.plannedAmount;
      }
      return next;
    });
  };

  const handleSubmitExpense = async (e) => {
    e.preventDefault();
    if (!expenseForm.title.trim()) {
      setExpenseErr('Vui lòng nhập tên khoản chi.');
      return;
    }
    const rawUrl = expenseForm.receiptUrl.trim();
    if (rawUrl && !isSafeHttpUrl(rawUrl)) {
      setExpenseErr('Link hóa đơn chỉ chấp nhận bắt đầu bằng http:// hoặc https://');
      return;
    }
    setExpenseErr('');
    await onSaveExpense({
      ...expenseForm,
      plannedAmount: parseInputMoney(expenseForm.plannedAmount),
      actualAmount: parseInputMoney(expenseForm.actualAmount),
    });
    setShowExpenseForm(false);
    setExpenseForm(EMPTY_EXPENSE);
    showToast(expenseForm.id ? 'Đã cập nhật khoản chi!' : 'Đã thêm khoản chi!');
  };

  // --- Handlers: Income ---
  const openNewIncome = () => {
    setIncomeForm(EMPTY_INCOME);
    setIncomeErr('');
    setShowIncomeForm(true);
  };

  const openEditIncome = (inc) => {
    setIncomeForm({
      id: inc.id,
      title: inc.title || '',
      amount: inc.amount ? formatInputMoney(inc.amount) : '',
      sourceType: inc.sourceType || 'sponsor',
      payerName: inc.payerName || '',
      status: inc.status || 'received',
      note: inc.note || '',
    });
    setIncomeErr('');
    setShowIncomeForm(true);
  };

  const handleSubmitIncome = async (e) => {
    e.preventDefault();
    if (!incomeForm.title.trim()) {
      setIncomeErr('Vui lòng nhập tên khoản thu / tài trợ.');
      return;
    }
    setIncomeErr('');
    await onSaveIncome({
      ...incomeForm,
      amount: parseInputMoney(incomeForm.amount),
    });
    setShowIncomeForm(false);
    setIncomeForm(EMPTY_INCOME);
    showToast(incomeForm.id ? 'Đã cập nhật khoản thu!' : 'Đã thêm khoản tài trợ / thu khác!');
  };

  // --- Zalo Templates ---
  const openFeeListTemplate = () => {
    const paidList = [...paidPlayers]
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'))
      .map((p, i) => `${i + 1}. ${p.name}`)
      .join('\n');
    const pendingList = [...pendingPlayers]
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi'))
      .map((p, i) => `${i + 1}. ${p.name}`)
      .join('\n');
    const note = (payment.paymentNote || '').trim();

    const text = [
      `📊 CẬP NHẬT LỆ PHÍ — PICKLE BIA TÂN NIÊN 2027`,
      `(Chỉ tính lệ phí thi đấu, không bao gồm Gala Dinner)`,
      `• Tiến độ: ${paidPlayers.length}/${players.length} VĐV đã hoàn tất (${feePct}%)`,
      `• Đã vào quỹ: ${formatVnd(feeCollectedActual)}`,
      '',
      `✅ Đã hoàn tất (${paidPlayers.length}):`,
      paidList || '(Chưa có)',
      '',
      `⏳ Đang chờ xác nhận (${pendingPlayers.length}):`,
      pendingList || '(Tất cả đã hoàn tất!)',
      note ? `\n${note}` : '',
      `\nXem chi tiết & chi phí giải trực tiếp tại: https://pickle-bia.web.app/#quy`,
      `Mọi người xem có sai sót gì báo BTC điều chỉnh nhé!`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    setZaloModal({ title: 'Mẫu 1 — Danh sách đóng lệ phí (Zalo)', text });
  };

  const openReportTemplate = () => {
    const nowStr = formatShortDateTime(Date.now());
    const expLines =
      expenses.length > 0
        ? expenses
            .map((e) => {
              const st = EXPENSE_STATUS_META[e.status]?.label || 'Dự kiến';
              const amt = e.status === 'planned' ? e.plannedAmount : e.actualAmount;
              return `• ${e.title} [${st}]: ${formatVnd(amt)}`;
            })
            .join('\n')
        : '• Chưa có khoản chi thi đấu nào được ghi nhận.';

    const text = [
      `🧾 BÁO CÁO QUỸ THI ĐẤU — PICKLE BIA TÂN NIÊN 2027`,
      `(Cập nhật: ${nowStr} · Không gồm Gala Dinner)`,
      '',
      `💰 THU THỰC TẾ: ${formatVnd(totalActualIncome)}`,
      `• Lệ phí VĐV (${paidPlayers.length}/${players.length} đã hoàn tất): ${formatVnd(feeCollectedActual)}`,
      `• Tài trợ / Thu khác: ${formatVnd(receivedExtraTotal)}`,
      '',
      `💸 CHI THỰC TẾ (Đã cọc / Đã chi): ${formatVnd(totalActualExpense)}`,
      expLines,
      '',
      `📌 Tồn quỹ thực tế hiện tại: ${formatVnd(currentBalance)}`,
      `📌 Dự kiến còn lại sau giải: ${formatVnd(projectedRemaining)}`,
      '',
      `Chi tiết từng mục (kèm người ứng & hóa đơn nếu có): https://pickle-bia.web.app/#quy`,
    ].join('\n');

    setZaloModal({ title: 'Mẫu 2 — Báo cáo thu – chi (Zalo)', text });
  };

  const depositedCount = expenses.filter((e) => e.status === 'deposited').length;
  const paidExpenseCount = expenses.filter((e) => e.status === 'paid').length;

  return (
    <div id="fund-transparency-view">
      {/* Header */}
      <section className="panel" style={{ borderColor: 'var(--primary)' }}>
        <div className="panel-header" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
              <ArrowLeft size={15} /> Quay lại
            </button>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Wallet size={20} color="var(--primary)" /> Minh bạch Quỹ Thi Đấu
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCopyText('https://pickle-bia.web.app/#quy', 'Đã copy link #quy!')}
          >
            <Copy size={14} /> Copy link quỹ
          </button>
        </div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '5px 11px',
            borderRadius: 999,
            background: '#EFF3F0',
            border: '1px solid var(--border)',
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--text)',
          }}
        >
          Phạm vi: Chỉ tính lệ phí &amp; chi phí tổ chức thi đấu — Không bao gồm Gala Dinner
        </div>

        {feeAmount <= 0 && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--amber-soft)',
              color: '#92400e',
              fontSize: '0.85rem',
            }}
          >
            BTC chưa cấu hình mức lệ phí thi đấu — số tiền thu từ VĐV sẽ tự cập nhật ngay sau khi cấu hình.
          </div>
        )}
      </section>

      {/* KPIs */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Đã thu vào quỹ (Thực tế)</div>
          <div className="kpi-value mono" style={{ fontSize: '1.35rem', color: 'var(--primary)' }}>
            {formatVnd(totalActualIncome)}
          </div>
          <div className="kpi-note">
            Lệ phí: {formatVnd(feeCollectedActual)} · Thu khác: {formatVnd(receivedExtraTotal)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Đã chi / Đặt cọc (Thực tế)</div>
          <div className="kpi-value mono" style={{ fontSize: '1.35rem', color: '#FF6B1A' }}>
            {formatVnd(totalActualExpense)}
          </div>
          <div className="kpi-note">
            {depositedCount} đã cọc · {paidExpenseCount} đã tất toán
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Tồn quỹ thực tế hiện tại</div>
          <div
            className="kpi-value mono"
            style={{
              fontSize: '1.35rem',
              color: currentBalance < 0 ? '#ea580c' : '#15803d',
            }}
          >
            {formatVnd(currentBalance)}
          </div>
          <div className="kpi-note">
            {currentBalance < 0 ? 'BTC đang tạm ứng trước' : 'Dương quỹ tiền mặt'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Dự kiến còn lại sau giải</div>
          <div className="kpi-value mono" style={{ fontSize: '1.35rem' }}>
            {formatVnd(projectedRemaining)}
          </div>
          <div className="kpi-note">
            Thu DK: {formatVnd(totalProjectedIncome)} · Chi DK: {formatVnd(totalProjectedExpense)}
          </div>
        </div>
      </section>

      {/* BTC Quick Zalo Templates */}
      {isAdmin && (
        <section className="panel" style={{ borderColor: 'var(--primary)', padding: '14px 18px' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <strong style={{ fontSize: '0.88rem', color: 'var(--primary)' }}>
              Tiện ích BTC — Báo cáo Zalo
            </strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={openFeeListTemplate}>
                <Copy size={14} /> Copy DS đóng lệ phí (Zalo)
              </button>
              <button type="button" className="btn btn-accent btn-sm" onClick={openReportTemplate}>
                <Copy size={14} /> Copy báo cáo thu – chi (Zalo)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleCopyText('https://pickle-bia.web.app/#quy', 'Đã copy link #quy!')}
              >
                Copy link #quy
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Khu vực 1: Danh sách đóng lệ phí VĐV */}
      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Danh sách đóng lệ phí VĐV</h3>
          <span className="badge badge-done">
            Đã hoàn tất: {paidPlayers.length} / {players.length} VĐV ({feePct}%)
          </span>
        </div>

        <div
          style={{
            height: 8,
            borderRadius: 999,
            background: '#EFF3F0',
            overflow: 'hidden',
            marginBottom: 14,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${feePct}%`,
              background: 'var(--primary)',
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'ALL', label: `Tất cả (${players.length})` },
              { id: 'PAID', label: `Đã hoàn tất (${paidPlayers.length})` },
              { id: 'PENDING', label: `Chờ xác nhận (${pendingPlayers.length})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`btn btn-sm ${feeFilter === f.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFeeFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Tìm tên VĐV..."
              value={feeSearch}
              onChange={(e) => setFeeSearch(e.target.value)}
              style={{ padding: '7px 10px 7px 30px', fontSize: '0.85rem' }}
            />
          </div>
        </div>

        {sortedPlayers.length === 0 ? (
          <div className="empty-state">Không có VĐV phù hợp bộ lọc.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Họ tên</th>
                  <th>Trạng thái</th>
                  <th>Ghi nhận</th>
                  {isAdmin && <th>Đối chiếu BTC</th>}
                </tr>
              </thead>
              <tbody>
                {sortedPlayers.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="mono">{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td>
                      {p.isPaid ? (
                        <span className="badge badge-done">Đã hoàn tất</span>
                      ) : (
                        <span className="badge badge-a" style={{ background: '#fef9c3', color: '#854d0e' }}>
                          Chờ xác nhận
                        </span>
                      )}
                    </td>
                    <td className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {p.isPaid
                        ? `${feeAmount > 0 ? formatVnd(feeAmount) : 'Đã đóng'}${
                            p.paidAt ? ` · ${formatShortDateTime(p.paidAt)}` : ''
                          }`
                        : '—'}
                    </td>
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
                          <span style={{ fontSize: '0.8rem' }}>Đã đóng quỹ</span>
                        </label>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Khu vực 2: Chi phí thi đấu & Thu khác / Tài trợ */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${financeTab === 'expenses' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFinanceTab('expenses')}
            >
              Chi phí thi đấu ({expenses.length})
            </button>
            {(extraIncomes.length > 0 || isAdmin) && (
              <button
                type="button"
                className={`btn btn-sm ${financeTab === 'incomes' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFinanceTab('incomes')}
              >
                Tài trợ &amp; Thu khác ({extraIncomes.length})
              </button>
            )}
          </div>

          {isAdmin && financeTab === 'expenses' && (
            <button id="add-expense-btn" type="button" className="btn btn-primary btn-sm" onClick={openNewExpense}>
              <Plus size={14} /> Thêm khoản chi
            </button>
          )}
          {isAdmin && financeTab === 'incomes' && (
            <button id="add-income-btn" type="button" className="btn btn-primary btn-sm" onClick={openNewIncome}>
              <Plus size={14} /> Thêm khoản thu / tài trợ
            </button>
          )}
        </div>

        {financeTab === 'expenses' ? (
          <>
            {categoryTotals.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {categoryTotals.map(([cat, total]) => (
                  <span
                    key={cat}
                    className="badge badge-pending"
                    style={{ background: '#EFF3F0', border: '1px solid var(--border)' }}
                  >
                    {cat}: <strong className="mono" style={{ marginLeft: 4 }}>{formatVnd(total)}</strong>
                  </span>
                ))}
              </div>
            )}

            {expenses.length === 0 ? (
              <div className="empty-state">Chưa có khoản chi thi đấu nào được ghi nhận.</div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {expenses.map((exp) => {
                  const meta = EXPENSE_STATUS_META[exp.status] || EXPENSE_STATUS_META.planned;
                  return (
                    <div
                      key={exp.id}
                      className="team-card"
                      style={{ display: 'grid', gap: 8 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{exp.title}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {exp.category}
                          </div>
                        </div>
                        <span className={`badge ${meta.badge}`}>{meta.label}</span>
                      </div>

                      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.84rem' }}>
                        <span>
                          Dự toán: <strong className="mono">{formatVnd(exp.plannedAmount)}</strong>
                        </span>
                        <span>
                          Thực chi:{' '}
                          <strong className="mono" style={{ color: exp.status !== 'planned' ? '#FF6B1A' : 'inherit' }}>
                            {formatVnd(exp.actualAmount)}
                          </strong>
                        </span>
                      </div>

                      {(exp.paidBy || exp.note || isSafeHttpUrl(exp.receiptUrl)) && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                          {exp.paidBy && (
                            <span>
                              Ứng tiền: <strong>{exp.paidBy}</strong>{' '}
                              {exp.status !== 'planned' && (
                                <span className={`badge ${exp.isReimbursed ? 'badge-done' : 'badge-a'}`} style={{ marginLeft: 4 }}>
                                  {exp.isReimbursed ? 'Đã hoàn ứng' : 'Chờ hoàn ứng'}
                                </span>
                              )}
                            </span>
                          )}
                          {exp.note && <span>Ghi chú: {exp.note}</span>}
                          {isSafeHttpUrl(exp.receiptUrl) && (
                            <a
                              href={exp.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                            >
                              Xem hóa đơn <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      )}

                      {isAdmin && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                          {exp.paidBy && exp.status !== 'planned' && (
                            <label className="checkbox-row" style={{ fontSize: '0.8rem', marginRight: 'auto' }}>
                              <input
                                type="checkbox"
                                checked={Boolean(exp.isReimbursed)}
                                onChange={(e) => onToggleExpenseReimbursed(exp.id, e.target.checked)}
                              />
                              Đã hoàn ứng
                            </label>
                          )}
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditExpense(exp)}>
                            <Pencil size={13} /> Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => {
                              if (window.confirm(`Xóa khoản chi "${exp.title}"?`)) {
                                onRemoveExpense(exp.id);
                              }
                            }}
                          >
                            <Trash2 size={13} /> Xóa
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            {extraIncomes.length === 0 ? (
              <div className="empty-state">Chưa có khoản tài trợ / thu khác nào phục vụ thi đấu.</div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {extraIncomes.map((inc) => (
                  <div key={inc.id} className="team-card" style={{ display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{inc.title}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {inc.sourceType === 'sponsor' ? 'Tài trợ' : 'Thu khác'}
                          {inc.payerName ? ` · ${inc.payerName}` : ''}
                        </div>
                      </div>
                      <span className={`badge ${inc.status === 'received' ? 'badge-done' : 'badge-pending'}`}>
                        {inc.status === 'received' ? 'Đã nhận' : 'Cam kết'}
                      </span>
                    </div>
                    <div className="mono" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                      {formatVnd(inc.amount)}
                    </div>
                    {inc.note && <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{inc.note}</div>}
                    {isAdmin && (
                      <div style={{ display: 'flex', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditIncome(inc)}>
                          <Pencil size={13} /> Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => {
                            if (window.confirm(`Xóa khoản thu "${inc.title}"?`)) {
                              onRemoveIncome(inc.id);
                            }
                          }}
                        >
                          <Trash2 size={13} /> Xóa
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Modal Thêm / Sửa khoản chi (BTC) */}
      {isAdmin && showExpenseForm && (
        <div className="modal-backdrop" onClick={() => setShowExpenseForm(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3>{expenseForm.id ? 'Sửa khoản chi' : 'Thêm khoản chi thi đấu'}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowExpenseForm(false)}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSubmitExpense}>
              <div className="form-group">
                <label>Tên khoản chi *</label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  placeholder="VD: Thuê 4 sân thi đấu"
                  value={expenseForm.title}
                  onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Danh mục</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Trạng thái</label>
                  <select
                    id="exp-status"
                    value={expenseForm.status}
                    onChange={(e) => handleExpenseStatusChange(e.target.value)}
                  >
                    <option value="planned">Dự kiến</option>
                    <option value="deposited">Đã cọc</option>
                    <option value="paid">Đã tất toán</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Dự toán (VNĐ)</label>
                  <input
                    id="exp-planned"
                    type="text"
                    inputMode="numeric"
                    placeholder="500.000"
                    value={expenseForm.plannedAmount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, plannedAmount: formatInputMoney(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Thực chi / Đã cọc (VNĐ)</label>
                  <input
                    id="exp-actual"
                    type="text"
                    inputMode="numeric"
                    placeholder="500.000"
                    value={expenseForm.actualAmount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, actualAmount: formatInputMoney(e.target.value) })}
                  />
                </div>
              </div>
              {expenseForm.status === 'deposited' && (
                <div style={{ fontSize: '0.78rem', color: '#92400e', background: 'var(--amber-soft)', padding: '6px 10px', borderRadius: 6, marginBottom: 10 }}>
                  Gợi ý: Điền đúng số tiền đã đặt cọc vào ô <strong>Thực chi / Đã cọc</strong> (giữ Dự toán là tổng chi dự kiến).
                </div>
              )}
              <div className="form-row">
                <div className="form-group">
                  <label>Người ứng tiền</label>
                  <input
                    type="text"
                    placeholder="VD: Anh Tùng"
                    value={expenseForm.paidBy}
                    onChange={(e) => setExpenseForm({ ...expenseForm, paidBy: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Link hóa đơn (tùy chọn)</label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={expenseForm.receiptUrl}
                    onChange={(e) => setExpenseForm({ ...expenseForm, receiptUrl: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Ghi chú</label>
                <input
                  type="text"
                  placeholder="Chi tiết thêm..."
                  value={expenseForm.note}
                  onChange={(e) => setExpenseForm({ ...expenseForm, note: e.target.value })}
                />
              </div>
              {expenseErr && (
                <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginBottom: 10 }}>{expenseErr}</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowExpenseForm(false)}>
                  Hủy
                </button>
                <button id="exp-submit-btn" type="submit" className="btn btn-primary">
                  Lưu khoản chi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thêm / Sửa thu khác / tài trợ (BTC) */}
      {isAdmin && showIncomeForm && (
        <div className="modal-backdrop" onClick={() => setShowIncomeForm(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3>{incomeForm.id ? 'Sửa khoản thu' : 'Thêm tài trợ / thu khác'}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowIncomeForm(false)}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSubmitIncome}>
              <div className="form-group">
                <label>Tên khoản thu / tài trợ *</label>
                <input
                  id="inc-title"
                  type="text"
                  required
                  placeholder="VD: Tài trợ giải phụ"
                  value={incomeForm.title}
                  onChange={(e) => setIncomeForm({ ...incomeForm, title: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Số tiền (VNĐ)</label>
                  <input
                    id="inc-amount"
                    type="text"
                    inputMode="numeric"
                    placeholder="1.000.000"
                    value={incomeForm.amount}
                    onChange={(e) => setIncomeForm({ ...incomeForm, amount: formatInputMoney(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Trạng thái</label>
                  <select
                    value={incomeForm.status}
                    onChange={(e) => setIncomeForm({ ...incomeForm, status: e.target.value })}
                  >
                    <option value="received">Đã nhận</option>
                    <option value="pledged">Cam kết</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Loại</label>
                  <select
                    value={incomeForm.sourceType}
                    onChange={(e) => setIncomeForm({ ...incomeForm, sourceType: e.target.value })}
                  >
                    <option value="sponsor">Tài trợ</option>
                    <option value="other">Thu khác</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Người tài trợ / Đóng</label>
                  <input
                    type="text"
                    placeholder="VD: Mạnh thường quân"
                    value={incomeForm.payerName}
                    onChange={(e) => setIncomeForm({ ...incomeForm, payerName: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Ghi chú</label>
                <input
                  type="text"
                  value={incomeForm.note}
                  onChange={(e) => setIncomeForm({ ...incomeForm, note: e.target.value })}
                />
              </div>
              {incomeErr && (
                <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginBottom: 10 }}>{incomeErr}</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowIncomeForm(false)}>
                  Hủy
                </button>
                <button id="inc-submit-btn" type="submit" className="btn btn-primary">
                  Lưu khoản thu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal mẫu tin nhắn Zalo */}
      {zaloModal && (
        <div className="modal-backdrop" onClick={() => setZaloModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: '1rem' }}>{zaloModal.title}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setZaloModal(null)}>
                <X size={15} />
              </button>
            </div>
            <textarea
              rows={12}
              value={zaloModal.text}
              onChange={(e) => setZaloModal({ ...zaloModal, text: e.target.value })}
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: '1px solid var(--border)',
                fontFamily: 'inherit',
                fontSize: '0.84rem',
                lineHeight: 1.45,
                marginBottom: 12,
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setZaloModal(null)}>
                Đóng
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleCopyText(zaloModal.text, 'Đã copy!')}
              >
                <Copy size={14} /> Copy tin nhắn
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
