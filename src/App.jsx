import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Shuffle,
  Calendar,
  Trophy,
  Shield,
  LogOut,
} from 'lucide-react';
import {
  DEFAULT_CONFIG,
  DEFAULT_BTC_CONFIG,
  subscribeTournament,
  saveConfig,
  savePaymentConfig,
  togglePlayerPaid,
  saveBtcConfig,
  claimDrawSlot,
  resetDrawOnly,
  addPlayer,
  removePlayer,
  saveFinanceIncome,
  removeFinanceIncome,
  saveFinanceExpense,
  removeFinanceExpense,
  toggleExpenseReimbursed,
  voteTournamentDate,
  removeDateVote,
  saveMatches,
  updateMatch,
} from './firebase';
import OverviewTab from './components/OverviewTab';
import RegisterTab from './components/RegisterTab';
import DrawTab from './components/DrawTab';
import ScheduleTab from './components/ScheduleTab';
import StandingsBracketTab from './components/StandingsBracketTab';
import FundTransparencyView from './components/FundTransparencyView';

const TABS = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'register', label: 'Đăng ký VĐV', icon: UserPlus },
  { id: 'draw', label: 'Bốc thăm & Bảng', icon: Shuffle },
  { id: 'schedule', label: 'Lịch & Tỉ số', icon: Calendar },
  { id: 'standings', label: 'BXH & Knockout', icon: Trophy },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [showFundView, setShowFundView] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#quy'
  );
  const [data, setData] = useState({
    config: DEFAULT_CONFIG,
    btcConfig: DEFAULT_BTC_CONFIG,
    draws: {},
    dateVotes: {},
    finance: { extraIncomes: [], expenses: [] },
    players: [],
    teams: [],
    matches: [],
  });
  const [syncState, setSyncState] = useState({ status: 'firebase', detail: '' });
  const [isAdmin, setIsAdmin] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    const onHashChange = () => {
      setShowFundView(window.location.hash === '#quy');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openFundView = () => {
    if (window.location.hash !== '#quy') {
      window.location.hash = '#quy';
    }
    setShowFundView(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectMainTab = (tabId) => {
    if (window.location.hash === '#quy') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setShowFundView(false);
    setActiveTab(tabId);
  };

  useEffect(() => {
    const unsub = subscribeTournament(
      (nextData) => {
        setData(nextData);
      },
      () => {},
      (nextStatus) => {
        setSyncState(nextStatus);
      }
    );
    return () => unsub();
  }, []);

  const handlePinSubmit = (e) => {
    e.preventDefault();
    if (pinInput === (data.config.adminPin || '2027')) {
      setIsAdmin(true);
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('Mã PIN không đúng. Vui lòng thử lại.');
    }
  };

  const isSynced = syncState.status === 'firebase';

  return (
    <div>
      {!isSynced && (
        <div
          id="firebase-sync-warning"
          role="alert"
          style={{
            background: '#dc2626',
            color: '#ffffff',
            padding: '10px 20px',
            textAlign: 'center',
            fontSize: '0.88rem',
            fontWeight: 700,
            letterSpacing: '0.01em',
          }}
        >
          ⚠️ Đang lưu cục bộ (mất đồng bộ Firebase) — Kiểm tra lại Firebase Rules (tournaments/tan_nien_2027) hoặc kết nối mạng!
        </div>
      )}

      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark">
              <Trophy size={22} />
            </div>
            <div>
              <h1>Pickleball Nội Bộ Tân Niên 2027</h1>
              <div className="brand-sub">
                <span className={`sync-dot ${isSynced ? '' : 'offline'}`} />
                {isSynced
                  ? 'Đồng bộ thời gian thực (Firebase)'
                  : 'Đang lưu cục bộ (mất đồng bộ Firebase)'}
              </div>
            </div>
          </div>

          <div className="header-actions">
            {isAdmin ? (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setIsAdmin(false)}
              >
                <LogOut size={15} /> Thoát chế độ BTC
              </button>
            ) : (
              <button
                id="admin-login-btn"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowPinModal(true)}
              >
                <Shield size={15} /> Chế độ BTC
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="nav-bar">
        <div className="nav-inner">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                className={`nav-tab ${!showFundView && activeTab === t.id ? 'active' : ''}`}
                onClick={() => selectMainTab(t.id)}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="main-container">
        {showFundView ? (
          <FundTransparencyView
            config={data.config}
            players={data.players}
            finance={data.finance}
            isAdmin={isAdmin}
            onBack={() => selectMainTab('overview')}
            onTogglePlayerPaid={togglePlayerPaid}
            onSaveExpense={saveFinanceExpense}
            onRemoveExpense={removeFinanceExpense}
            onToggleExpenseReimbursed={toggleExpenseReimbursed}
            onSaveIncome={saveFinanceIncome}
            onRemoveIncome={removeFinanceIncome}
          />
        ) : (
          <>
        {activeTab === 'overview' && (
          <OverviewTab
            config={data.config}
            dateVotes={data.dateVotes}
            players={data.players}
            teams={data.teams}
            matches={data.matches}
            isAdmin={isAdmin}
            onNavigate={selectMainTab}
            onOpenFund={openFundView}
            onUpdateConfig={saveConfig}
            onVoteDate={voteTournamentDate}
            onRemoveVote={removeDateVote}
          />
        )}

        {activeTab === 'register' && (
          <RegisterTab
            config={data.config}
            btcConfig={isAdmin ? data.btcConfig : null}
            players={data.players}
            isAdmin={isAdmin}
            onAddPlayer={addPlayer}
            onRemovePlayer={removePlayer}
            onSavePaymentConfig={savePaymentConfig}
            onTogglePlayerPaid={togglePlayerPaid}
          />
        )}

        {activeTab === 'draw' && (
          <DrawTab
            config={data.config}
            btcConfig={data.btcConfig}
            draws={data.draws}
            players={data.players}
            teams={data.teams}
            isAdmin={isAdmin}
            onUpdateConfig={saveConfig}
            onUpdateBtcConfig={saveBtcConfig}
            onClaimDrawSlot={claimDrawSlot}
            onResetDrawOnly={resetDrawOnly}
            onSaveMatches={saveMatches}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleTab
            teams={data.teams}
            matches={data.matches}
            isAdmin={isAdmin}
            onUpdateMatch={updateMatch}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsBracketTab
            teams={data.teams}
            matches={data.matches}
            isAdmin={isAdmin}
            onSaveMatches={saveMatches}
            onUpdateMatch={updateMatch}
          />
        )}
          </>
        )}
      </main>

      {showPinModal && (
        <div className="modal-backdrop" onClick={() => setShowPinModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 8 }}>Đăng nhập Ban Tổ Chức</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 14 }}>
              Nhập mã PIN BTC để quản lý bốc thăm, sinh lịch và nhập tỉ số.
            </p>
            <form onSubmit={handlePinSubmit}>
              <div className="form-group">
                <input
                  type="password"
                  autoFocus
                  placeholder="Nhập mã PIN..."
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                />
              </div>
              {pinError && (
                <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginBottom: 10 }}>
                  {pinError}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowPinModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
