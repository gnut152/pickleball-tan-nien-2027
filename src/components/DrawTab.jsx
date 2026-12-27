import { useState, useRef, useMemo } from 'react';
import {
  Shuffle,
  CalendarCheck,
  ShieldAlert,
  Ban,
  Plus,
  Trash2,
  Lock,
  Unlock,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Clock,
  ArrowLeftRight,
} from 'lucide-react';
import {
  generateHiddenDrawPlan,
  generateGroupSchedule,
} from '../utils/tournamentLogic';

function getPhoneLast4(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 4) return null;
  return digits.slice(-4);
}

export default function DrawTab({
  config,
  btcConfig,
  draws,
  players,
  teams,
  isAdmin,
  onUpdateConfig,
  onUpdateBtcConfig,
  onClaimDrawSlot,
  onResetDrawOnly,
  onSaveMatches,
  onNavigate,
}) {
  // --- BTC state (chỉ dùng khi isAdmin = true) ---
  const [btcError, setBtcError] = useState('');
  const [btcWarnings, setBtcWarnings] = useState([]);
  const [fpP1, setFpP1] = useState('');
  const [fpP2, setFpP2] = useState('');
  const [fpGroup, setFpGroup] = useState('auto');
  const [blP1, setBlP1] = useState('');
  const [blP2, setBlP2] = useState('');
  const [swapP1, setSwapP1] = useState('');
  const [swapP2, setSwapP2] = useState('');

  // --- Player Self-Draw popup state ---
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [spinCode, setSpinCode] = useState('A1');
  const [claimResult, setClaimResult] = useState(null);
  const [claimError, setClaimError] = useState('');
  const [phoneLast4Input, setPhoneLast4Input] = useState('');
  const claimLockRef = useRef(false);

  const drawStatus = btcConfig?.drawStatus || 'draft';
  const safeDraws = draws && typeof draws === 'object' ? draws : {};
  const forcedPairs = Array.isArray(btcConfig?.forcedPairs) ? btcConfig.forcedPairs : [];
  const blacklistPairs = Array.isArray(btcConfig?.blacklistPairs) ? btcConfig.blacklistPairs : [];
  const drawPlan = btcConfig?.drawPlan && typeof btcConfig.drawPlan === 'object' ? btcConfig.drawPlan : {};

  const playerMap = useMemo(() => {
    const map = {};
    players.forEach((p) => {
      if (p && p.id) map[p.id] = p;
    });
    return map;
  }, [players]);

  const teamMap = useMemo(() => {
    const map = {};
    teams.forEach((t) => {
      const code = t.teamCode || t.id;
      if (code) map[code] = t;
    });
    return map;
  }, [teams]);

  // Danh sách mã đội co giãn theo số đội thực tế (VD: 16 VĐV -> A1..A4, B1..B4)
  const expectedCodes = useMemo(() => {
    const totalTeams = Math.floor(players.length / 2);
    if (totalTeams === 0) return [];
    if (config.groupCount < 2) {
      return Array.from({ length: totalTeams }, (_, i) => `A${i + 1}`);
    }
    const perGroup = Math.ceil(totalTeams / 2);
    const codes = [];
    for (let i = 1; i <= perGroup; i++) codes.push(`A${i}`);
    for (let i = 1; i <= totalTeams - perGroup; i++) codes.push(`B${i}`);
    return codes;
  }, [players.length, config.groupCount]);

  // Danh sách đội để hiển thị ở bảng tổng hợp (chỉ dựa trên dữ liệu đã bốc công khai `teams` & `draws`)
  const publicTeamCodes = useMemo(() => {
    const fromTeams = teams.map((t) => t.teamCode || t.id).filter(Boolean);
    const merged = [...new Set([...expectedCodes, ...fromTeams])];
    return merged.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  }, [expectedCodes, teams]);

  const drawnCount = useMemo(
    () => players.filter((p) => Boolean(safeDraws[p.id])).length,
    [players, safeDraws]
  );

  // Sơ đồ preview chỉ dùng trong panel BTC
  const previewTeamsByGroup = useMemo(() => {
    if (!isAdmin) return { A: [], B: [] };
    const byCode = {};
    Object.entries(drawPlan).forEach(([pid, info]) => {
      if (!info || !info.teamCode) return;
      if (!byCode[info.teamCode]) {
        byCode[info.teamCode] = {
          teamCode: info.teamCode,
          group: info.group || info.teamCode[0],
          slots: [null, null],
        };
      }
      const p = playerMap[pid];
      byCode[info.teamCode].slots[info.slotIndex === 1 ? 1 : 0] = p || { id: pid, name: pid, tier: '?' };
    });
    const list = Object.values(byCode).sort((a, b) =>
      a.teamCode.localeCompare(b.teamCode, 'en', { numeric: true })
    );
    return {
      A: list.filter((x) => x.group === 'A'),
      B: list.filter((x) => x.group === 'B'),
    };
  }, [isAdmin, drawPlan, playerMap]);

  // --- BTC Handlers ---
  const handleAddForcedPair = async () => {
    if (!fpP1 || !fpP2 || fpP1 === fpP2) return;
    setBtcError('');
    const next = [
      ...forcedPairs,
      { id: `fp_${Date.now()}`, p1Id: fpP1, p2Id: fpP2, groupPreference: fpGroup },
    ];
    await onUpdateBtcConfig({ forcedPairs: next });
    setFpP1('');
    setFpP2('');
    setFpGroup('auto');
  };

  const handleRemoveForcedPair = async (id) => {
    const next = forcedPairs.filter((x) => x.id !== id);
    await onUpdateBtcConfig({ forcedPairs: next });
  };

  const handleAddBlacklist = async () => {
    if (!blP1 || !blP2 || blP1 === blP2) return;
    const exists = blacklistPairs.some(
      (item) =>
        (item.p1Id === blP1 && item.p2Id === blP2) ||
        (item.p1Id === blP2 && item.p2Id === blP1)
    );
    if (exists) return;
    const next = [...blacklistPairs, { id: `bl_${Date.now()}`, p1Id: blP1, p2Id: blP2 }];
    await onUpdateBtcConfig({ blacklistPairs: next });
    setBlP1('');
    setBlP2('');
  };

  const handleRemoveBlacklist = async (id) => {
    const next = blacklistPairs.filter((x) => x.id !== id);
    await onUpdateBtcConfig({ blacklistPairs: next });
  };

  const handleBuildHiddenPlan = async () => {
    setBtcError('');
    setBtcWarnings([]);
    try {
      const { drawPlan: newPlan, warnings } = generateHiddenDrawPlan(players, {
        drawRule: config.drawRule,
        avoidSameDept: config.avoidSameDept,
        forcedPairs,
        blacklistPairs,
        groupCount: config.groupCount,
      });
      setBtcWarnings(warnings || []);
      await onUpdateBtcConfig({
        drawPlan: newPlan,
        drawStatus: 'draft',
      });
    } catch (err) {
      setBtcError(err.message || 'Không thể tạo sơ đồ bốc thăm.');
    }
  };

  const handleSwapInPlan = async () => {
    if (!swapP1 || !swapP2 || swapP1 === swapP2) return;
    if (!drawPlan[swapP1] || !drawPlan[swapP2]) {
      setBtcError('Cả 2 VĐV cần có trong sơ đồ ngầm để hoán đổi.');
      return;
    }
    const nextPlan = {
      ...drawPlan,
      [swapP1]: { ...drawPlan[swapP2] },
      [swapP2]: { ...drawPlan[swapP1] },
    };
    await onUpdateBtcConfig({ drawPlan: nextPlan });
    setSwapP1('');
    setSwapP2('');
  };

  const handleOpenDrawPortal = async () => {
    if (Object.keys(drawPlan).length < players.length || players.length < 4) {
      setBtcError('Vui lòng bấm "Tạo sơ đồ ngầm" hợp lệ trước khi mở cổng tự bốc thăm.');
      return;
    }
    setBtcError('');
    await onUpdateBtcConfig({ drawStatus: 'open' });
  };

  const handleResetDraw = async () => {
    if (
      !window.confirm(
        'Đặt lại toàn bộ lượt bốc, danh sách đội và lịch thi đấu? (Vẫn giữ nguyên danh sách VĐV và luật đã khóa)'
      )
    ) {
      return;
    }
    await onResetDrawOnly();
    setBtcError('');
  };

  const handleGenerateSchedule = async () => {
    const completeTeams = teams.filter((t) => t.player1Id && t.player2Id);
    if (completeTeams.length < 2) {
      setBtcError('Cần ít nhất 2 cặp đấu hoàn chỉnh để sinh lịch thi đấu.');
      return;
    }
    if (
      !window.confirm(
        'Sinh lịch thi đấu vòng bảng mới sẽ ghi đè lịch hiện tại (nếu có). Tiếp tục?'
      )
    ) {
      return;
    }
    const groupMatches = generateGroupSchedule(completeTeams, config.courtCount);
    await onSaveMatches(groupMatches);
    onNavigate('schedule');
  };

  // --- Player Self-Draw Handlers ---
  const openDrawModal = (player) => {
    if (drawStatus !== 'open' || safeDraws[player.id]) return;
    setSelectedPlayer(player);
    setSpinning(false);
    setClaimResult(null);
    setClaimError('');
    setPhoneLast4Input('');
    setSpinCode(expectedCodes[0] || 'A1');
  };

  const closeDrawModal = () => {
    if (spinning) return;
    setSelectedPlayer(null);
    setClaimResult(null);
    setClaimError('');
    setPhoneLast4Input('');
  };

  const handleConfirmClaim = async () => {
    if (!selectedPlayer || claimLockRef.current || spinning || claimResult) return;

    const expectedLast4 = getPhoneLast4(selectedPlayer.phone);
    if (!isAdmin && expectedLast4) {
      if (phoneLast4Input !== expectedLast4) {
        setClaimError('4 số cuối SĐT chưa khớp, vui lòng kiểm tra lại.');
        return;
      }
    }

    claimLockRef.current = true;
    setSpinning(true);
    setClaimError('');

    const pool = expectedCodes.length > 0 ? expectedCodes : ['A1', 'A2', 'B1', 'B2'];
    const interval = setInterval(() => {
      const rand = pool[Math.floor(Math.random() * pool.length)];
      setSpinCode(rand);
    }, 90);

    try {
      const res = await onClaimDrawSlot(selectedPlayer.id);
      await new Promise((r) => setTimeout(r, 1400));
      clearInterval(interval);
      setSpinCode(res.teamCode);
      setClaimResult(res);
    } catch (err) {
      clearInterval(interval);
      setClaimError(err.message || 'Không thể bốc thăm, vui lòng thử lại.');
    } finally {
      setSpinning(false);
      claimLockRef.current = false;
    }
  };

  const hasPlan = Object.keys(drawPlan).length > 0;
  const planMismatch = hasPlan && Object.keys(drawPlan).length !== players.length;

  return (
    <div>
      <div
        style={{
          borderRadius: 14,
          overflow: 'hidden',
          marginBottom: 18,
          background: '#0D4B2E',
          boxShadow: 'var(--shadow-sm)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <img
          src="/images/draw-banner.webp"
          alt="Bốc thăm chia cặp Pickleball Tân Niên 2027"
          loading="lazy"
          style={{
            width: '100%',
            maxHeight: 360,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </div>

      {/* ===== PHẦN 1: CHỈ HIỂN THỊ KHI ĐĂNG NHẬP BTC ===== */}
      {isAdmin && (
        <section className="panel" style={{ borderColor: 'var(--primary)' }}>
          <div className="panel-header">
            <h3 className="panel-title">
              <Lock size={18} color="var(--primary)" /> Cấu hình bốc thăm &amp; Ghép cặp ẩn (Chỉ BTC thấy)
            </h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-b">
                Trạng thái:{' '}
                {drawStatus === 'draft'
                  ? 'Nháp'
                  : drawStatus === 'open'
                  ? 'Đang mở bốc'
                  : 'Hoàn tất'}
              </span>
            </div>
          </div>

          <div
            className="form-row"
            style={{
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Luật ghép phần còn lại</label>
              <select
                value={config.drawRule}
                onChange={(e) => onUpdateConfig({ drawRule: e.target.value })}
              >
                <option value="balanced">Cân bằng (A + C, B + B)</option>
                <option value="mixed">Ưu tiên Đôi Nam - Nữ</option>
                <option value="random">Ngẫu nhiên hoàn toàn</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Số bảng đấu</label>
              <select
                value={config.groupCount}
                onChange={(e) => onUpdateConfig({ groupCount: Number(e.target.value) })}
              >
                <option value={1}>1 bảng (Vòng tròn)</option>
                <option value={2}>2 bảng (A &amp; B)</option>
              </select>
            </div>
            <label className="checkbox-row" style={{ marginTop: 18 }}>
              <input
                type="checkbox"
                checked={config.avoidSameDept}
                onChange={(e) => onUpdateConfig({ avoidSameDept: e.target.checked })}
              />
              Ưu tiên tránh cùng phòng ban
            </label>
          </div>

          {/* 1. Cặp bắt buộc */}
          <div style={{ marginBottom: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Lock size={15} color="var(--primary)" /> Cặp bắt buộc (Forced Pairs)
              </strong>
              <span className="badge badge-b">{forcedPairs.length} cặp khóa</span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 150px auto',
                gap: 8,
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <select id="forced-p1" value={fpP1} onChange={(e) => setFpP1(e.target.value)}>
                <option value="">-- Chọn VĐV X --</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.tier})
                  </option>
                ))}
              </select>
              <select id="forced-p2" value={fpP2} onChange={(e) => setFpP2(e.target.value)}>
                <option value="">-- Chọn VĐV Y --</option>
                {players
                  .filter((p) => p.id !== fpP1)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.tier})
                    </option>
                  ))}
              </select>
              <select id="forced-group" value={fpGroup} onChange={(e) => setFpGroup(e.target.value)}>
                <option value="auto">Bảng: Ngẫu nhiên</option>
                <option value="A">Khóa Bảng A</option>
                <option value="B">Khóa Bảng B</option>
              </select>
              <button
                id="forced-add-btn"
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!fpP1 || !fpP2 || fpP1 === fpP2}
                onClick={handleAddForcedPair}
              >
                <Lock size={14} /> Khóa cặp
              </button>
            </div>
            {forcedPairs.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {forcedPairs.map((fp) => (
                  <div
                    key={fp.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '5px 10px',
                      borderRadius: 8,
                      background: 'var(--primary-soft)',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                    }}
                  >
                    <span>{playerMap[fp.p1Id]?.name || fp.p1Id}</span>
                    <span>+</span>
                    <span>{playerMap[fp.p2Id]?.name || fp.p2Id}</span>
                    <span className="badge badge-b">
                      {fp.groupPreference === 'auto' ? 'Auto' : `Bảng ${fp.groupPreference}`}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '2px 4px', background: 'transparent', color: 'var(--danger)' }}
                      onClick={() => handleRemoveForcedPair(fp.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Cặp cấm ghép */}
          <div style={{ marginBottom: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Ban size={15} color="var(--danger)" /> Cặp cấm ghép (Blacklist Pairs)
              </strong>
              <span className="badge badge-pending">{blacklistPairs.length} cặp cấm</span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr auto',
                gap: 8,
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <select id="blacklist-p1" value={blP1} onChange={(e) => setBlP1(e.target.value)}>
                <option value="">-- Chọn VĐV X --</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.tier})
                  </option>
                ))}
              </select>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--danger)' }}>
                KHÔNG CẶP
              </span>
              <select id="blacklist-p2" value={blP2} onChange={(e) => setBlP2(e.target.value)}>
                <option value="">-- Chọn VĐV Y --</option>
                {players
                  .filter((p) => p.id !== blP1)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.tier})
                    </option>
                  ))}
              </select>
              <button
                id="blacklist-add-btn"
                type="button"
                className="btn btn-danger btn-sm"
                disabled={!blP1 || !blP2 || blP1 === blP2}
                onClick={handleAddBlacklist}
              >
                <Plus size={14} /> Thêm
              </button>
            </div>
            {blacklistPairs.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {blacklistPairs.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '5px 10px',
                      borderRadius: 8,
                      background: 'var(--danger-soft)',
                      border: '1px solid #fecaca',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                    }}
                  >
                    <span>{playerMap[item.p1Id]?.name || item.p1Id}</span>
                    <span style={{ color: 'var(--danger)' }}>✕</span>
                    <span>{playerMap[item.p2Id]?.name || item.p2Id}</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '2px 4px', background: 'transparent', color: 'var(--danger)' }}
                      onClick={() => handleRemoveBlacklist(item.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Hành động & Preview Sơ đồ ngầm */}
          <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <button
                id="build-plan-btn"
                type="button"
                className="btn btn-primary"
                onClick={handleBuildHiddenPlan}
              >
                <Shuffle size={16} /> Tạo sơ đồ ngầm
              </button>
              <button
                id="open-draw-portal-btn"
                type="button"
                className="btn btn-accent"
                disabled={!hasPlan || planMismatch || drawStatus === 'open'}
                onClick={handleOpenDrawPortal}
              >
                <Unlock size={16} /> Mở cổng tự bốc thăm
              </button>
              <button
                id="reset-draw-btn"
                type="button"
                className="btn btn-danger"
                onClick={handleResetDraw}
              >
                <RotateCcw size={16} /> Đặt lại lượt bốc
              </button>
              {drawnCount >= players.length && players.length >= 4 && (
                <button
                  id="generate-schedule-btn"
                  type="button"
                  className="btn btn-primary"
                  onClick={handleGenerateSchedule}
                >
                  <CalendarCheck size={16} /> Sinh lịch thi đấu
                </button>
              )}
            </div>

            {planMismatch && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--amber-soft)',
                  color: '#92400e',
                  fontSize: '0.84rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <ShieldAlert size={16} /> Quân số đã thay đổi so với sơ đồ ngầm hiện tại. Hãy bấm "Tạo sơ đồ ngầm" lại!
              </div>
            )}

            {btcWarnings.map((w, idx) => (
              <div
                key={idx}
                style={{
                  marginBottom: 8,
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: 'var(--amber-soft)',
                  color: '#92400e',
                  fontSize: '0.83rem',
                }}
              >
                {w}
              </div>
            ))}

            {btcError && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                {btcError}
              </div>
            )}

            {hasPlan && (
              <div style={{ background: 'var(--surface-muted)', padding: 14, borderRadius: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <strong style={{ fontSize: '0.88rem' }}>
                    Preview sơ đồ ngầm (Chỉ BTC thấy)
                  </strong>
                  {drawStatus === 'draft' && (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        value={swapP1}
                        onChange={(e) => setSwapP1(e.target.value)}
                        style={{ width: 145, padding: '4px 8px', fontSize: '0.8rem' }}
                      >
                        <option value="">Đổi VĐV 1</option>
                        {players.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <ArrowLeftRight size={14} />
                      <select
                        value={swapP2}
                        onChange={(e) => setSwapP2(e.target.value)}
                        style={{ width: 145, padding: '4px 8px', fontSize: '0.8rem' }}
                      >
                        <option value="">Đổi VĐV 2</option>
                        {players
                          .filter((p) => p.id !== swapP1)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={!swapP1 || !swapP2}
                        onClick={handleSwapInPlan}
                      >
                        Hoán đổi
                      </button>
                    </div>
                  )}
                </div>

                <div className="bracket-grid">
                  {['A', 'B']
                    .filter((g) => previewTeamsByGroup[g].length > 0)
                    .map((g) => (
                      <div key={g}>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: 6 }}>
                          Bảng {g}
                        </div>
                        <div style={{ display: 'grid', gap: 6 }}>
                          {previewTeamsByGroup[g].map((row) => (
                            <div
                              key={row.teamCode}
                              style={{
                                background: '#fff',
                                border: '1px solid var(--border)',
                                borderRadius: 8,
                                padding: '6px 10px',
                                fontSize: '0.82rem',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                              }}
                            >
                              <span>
                                <strong className="mono" style={{ color: 'var(--primary)' }}>
                                  {row.teamCode}
                                </strong>{' '}
                                {row.slots[0]?.name || '?'} &amp; {row.slots[1]?.name || '?'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===== PHẦN 2: GÓC NHÌN VĐV (MẶC ĐỊNH — HOÀN TOÀN TRUNG TÍNH) ===== */}
      {drawStatus === 'draft' ? (
        <section className="panel empty-state">
          <Clock size={32} color="var(--primary)" style={{ marginBottom: 10 }} />
          <h3 style={{ marginBottom: 6 }}>Ban Tổ Chức chưa mở cổng bốc thăm.</h3>
          <p>Vui lòng chờ thông báo để bấm chọn tên của bạn và nhận mã đội thi đấu!</p>
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                <Sparkles size={18} color="var(--primary)" /> Bấm vào tên của bạn để nhận mã đội
              </h3>
              <span className="badge badge-done">
                Tiến độ: {drawnCount} / {players.length} đã bốc
              </span>
            </div>

            <div
              style={{
                width: '100%',
                height: 8,
                background: 'var(--surface-muted)',
                borderRadius: 999,
                overflow: 'hidden',
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${players.length > 0 ? Math.round((drawnCount / players.length) * 100) : 0}%`,
                  background: 'var(--primary)',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                gap: 10,
              }}
            >
              {players.map((p) => {
                const myDraw = safeDraws[p.id];
                const isDrawn = Boolean(myDraw);
                return (
                  <button
                    key={p.id}
                    id={`player-draw-card-${p.id}`}
                    type="button"
                    disabled={isDrawn || drawStatus !== 'open'}
                    onClick={() => openDrawModal(p)}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: `1px solid ${isDrawn ? 'var(--border)' : '#99f6e4'}`,
                      background: isDrawn ? 'var(--surface-muted)' : '#ffffff',
                      color: isDrawn ? 'var(--text-muted)' : 'var(--text)',
                      cursor: isDrawn || drawStatus !== 'open' ? 'default' : 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      fontFamily: 'inherit',
                      transition: 'transform 0.12s, border-color 0.12s',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '0.92rem',
                          textDecoration: isDrawn ? 'line-through' : 'none',
                        }}
                      >
                        {p.name}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {p.dept || 'Nội bộ'}
                      </div>
                    </div>
                    {isDrawn ? (
                      <span className="badge badge-b mono">{myDraw.teamCode}</span>
                    ) : (
                      <span className="badge badge-c">Bốc</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Bảng tổng hợp các đội theo mã</h3>
              <span className="badge badge-pending">{publicTeamCodes.length} mã đội</span>
            </div>

            <div className="teams-grid">
              {publicTeamCodes.map((code) => {
                const t = teamMap[code];
                const p1Name = t?.player1Name || null;
                const p2Name = t?.player2Name || null;
                const complete = Boolean(p1Name && p2Name);
                return (
                  <div
                    className="team-card"
                    key={code}
                    style={{
                      background: complete ? 'var(--primary-soft)' : 'var(--surface)',
                      borderColor: complete ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    <div className="team-card-head">
                      <span
                        className="mono"
                        style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--primary)' }}
                      >
                        {code}
                      </span>
                      {complete ? (
                        <span className="badge badge-done">
                          <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Đủ cặp
                        </span>
                      ) : (
                        <span className="badge badge-pending">Đang chờ</span>
                      )}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: 4 }}>
                      {p1Name || <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>Đang chờ đồng đội...</span>}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {p2Name || <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>Đang chờ đồng đội...</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Popup Quay Số Nhận Mã Đội */}
      {selectedPlayer && (
        <div className="modal-backdrop" onClick={closeDrawModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ textAlign: 'center' }}>
            <h3 style={{ marginBottom: 6 }}>Xác nhận bốc thăm</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 16 }}>
              VĐV: <strong style={{ color: 'var(--text)' }}>{selectedPlayer.name}</strong>
            </p>

            <div
              className="mono"
              style={{
                fontSize: '2.6rem',
                fontWeight: 800,
                padding: '18px 0',
                borderRadius: 12,
                background: claimResult ? 'var(--primary-soft)' : 'var(--surface-muted)',
                color: 'var(--primary)',
                marginBottom: 16,
                letterSpacing: '0.06em',
              }}
            >
              {spinning || claimResult ? spinCode : '??'}
            </div>

            {claimResult && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--accent-soft)',
                  color: '#3f6212',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  marginBottom: 16,
                }}
              >
                {claimResult.teammateName ? (
                  <>Đồng đội của bạn: <strong>{claimResult.teammateName}</strong></>
                ) : (
                  <>Đang chờ người bốc trúng mã <strong>{claimResult.teamCode}</strong> còn lại!</>
                )}
              </div>
            )}

            {!claimResult && !isAdmin && Boolean(getPhoneLast4(selectedPlayer.phone)) && (
              <div className="form-group" style={{ textAlign: 'left', marginBottom: 14 }}>
                <label htmlFor="draw-phone-last4" style={{ textAlign: 'center', marginBottom: 6 }}>
                  Nhập 4 số cuối SĐT đăng ký để xác nhận
                </label>
                <input
                  id="draw-phone-last4"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  placeholder="••••"
                  value={phoneLast4Input}
                  disabled={spinning}
                  onChange={(e) => {
                    const nextVal = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setPhoneLast4Input(nextVal);
                    if (claimError) setClaimError('');
                  }}
                  style={{
                    textAlign: 'center',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    letterSpacing: '0.35em',
                  }}
                />
              </div>
            )}

            {claimError && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  fontSize: '0.84rem',
                  marginBottom: 14,
                }}
              >
                {claimError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              {!claimResult ? (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={spinning}
                    onClick={closeDrawModal}
                  >
                    Đóng
                  </button>
                  <button
                    id="confirm-claim-draw-btn"
                    type="button"
                    className="btn btn-primary"
                    disabled={
                      spinning ||
                      (!isAdmin &&
                        Boolean(getPhoneLast4(selectedPlayer.phone)) &&
                        phoneLast4Input.length !== 4)
                    }
                    onClick={handleConfirmClaim}
                  >
                    {spinning ? 'Đang quay...' : 'Quay số nhận mã'}
                  </button>
                </>
              ) : (
                <button
                  id="close-draw-result-btn"
                  type="button"
                  className="btn btn-primary"
                  onClick={closeDrawModal}
                >
                  Hoàn tất
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
