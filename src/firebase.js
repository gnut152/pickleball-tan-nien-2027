import { initializeApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  remove,
  runTransaction,
} from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyAEXtLm2Pn17A4iaUh-tBnT_OS221PzuB4",
  authDomain: "pickle-bia.firebaseapp.com",
  databaseURL: "https://pickle-bia-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "pickle-bia",
  storageBucket: "pickle-bia.firebasestorage.app",
  messagingSenderId: "730253573841",
  appId: "1:730253573841:web:37210a6c8334fa8edb4ff0",
  measurementId: "G-TCJ7S9ZK5L",
};

// Namespace riêng biệt cho giải Tân Niên 2027 để tuyệt đối không ghi đè dữ liệu khác
export const DB_ROOT = 'tournaments/tan_nien_2027';
const LOCAL_STORAGE_KEY = 'pickleball_tan_nien_2027_fallback_v2';

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

export const dbRef = (subPath = '') =>
  ref(db, subPath ? `${DB_ROOT}/${subPath}` : DB_ROOT);

/**
 * Chuẩn hóa dữ liệu từ Firebase (có thể là object, sparse array chứa null, hoặc null/undefined)
 * thành mảng sạch 100% không chứa phần tử null/undefined.
 */
export function normalizeArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.filter((item) => item !== null && item !== undefined);
  }
  if (typeof val === 'object') {
    return Object.values(val).filter((item) => item !== null && item !== undefined);
  }
  return [];
}

/**
 * Chuẩn hóa object map `teams` từ Firebase về mảng an toàn (không chứa null).
 */
export function normalizeTeams(val) {
  return normalizeArray(val).filter((t) => t && (t.id || t.teamCode));
}

export const DEFAULT_PAYMENT_CONFIG = {
  bankId: '',
  accountNo: '',
  accountName: '',
  feeAmount: 300000,
  memoPrefix: 'PICKLEBIA',
  paymentNote: '',
};

export const DEFAULT_CONFIG = {
  title: 'Pickleball Nội Bộ Tân Niên 2027',
  date: '2027-01-09T13:30:00+07:00',
  venue: 'Cụm Sân Pickleball Nội Bộ',
  registrationOpen: true,
  adminPin: '2027',
  groupCount: 2,
  courtCount: 4,
  pointsToWinGroup: 11,
  pointsToWinKnockout: 15,
  drawRule: 'balanced', // 'balanced' | 'random' | 'mixed'
  avoidSameDept: true,
  payment: DEFAULT_PAYMENT_CONFIG,
};

export const DEFAULT_BTC_CONFIG = {
  forcedPairs: [],
  blacklistPairs: [],
  drawPlan: {}, // { [playerId]: { teamCode: 'A1', group: 'A', slotIndex: 0 | 1 } }
  drawStatus: 'draft', // 'draft' | 'open' | 'completed'
};

// --- LocalStorage Fallback (chỉ dùng khi Firebase báo permission_denied và luôn cảnh báo nổi bật) ---
let useLocalFallback = false;
const localListeners = new Set();
const statusListeners = new Set();

function notifyStatus(status, detail = '') {
  statusListeners.forEach((cb) => cb({ status, detail }));
}

function normalizeSnapshot(val = {}) {
  const rawConfig = val.config && typeof val.config === 'object' ? val.config : {};
  const rawPayment =
    rawConfig.payment && typeof rawConfig.payment === 'object' ? rawConfig.payment : {};
  const rawBtc = val.btcConfig && typeof val.btcConfig === 'object' ? val.btcConfig : {};
  const rawDraws = val.draws && typeof val.draws === 'object' ? val.draws : {};
  const cleanDraws = {};
  Object.entries(rawDraws).forEach(([k, v]) => {
    if (v && typeof v === 'object') cleanDraws[k] = v;
  });

  const rawPlan = rawBtc.drawPlan && typeof rawBtc.drawPlan === 'object' ? rawBtc.drawPlan : {};
  const cleanPlan = {};
  Object.entries(rawPlan).forEach(([k, v]) => {
    if (v && typeof v === 'object') cleanPlan[k] = v;
  });

  const rawDateVotes = val.dateVotes && typeof val.dateVotes === 'object' ? val.dateVotes : {};
  const cleanDateVotes = {};
  Object.entries(rawDateVotes).forEach(([k, v]) => {
    if (v && typeof v === 'object' && v.dateOption) cleanDateVotes[k] = v;
  });

  const normalizedPlayers = normalizeArray(val.players).map((p) => ({
    ...p,
    phone: typeof p.phone === 'string' ? p.phone : '',
    isPaid: Boolean(p.isPaid),
  }));

  const rawFinance = val.finance && typeof val.finance === 'object' ? val.finance : {};
  const normalizedExtraIncomes = normalizeArray(rawFinance.extraIncomes).map((item) => ({
    ...item,
    amount: Math.max(0, Number(item.amount) || 0),
    sourceType: item.sourceType === 'sponsor' ? 'sponsor' : 'other',
    status: item.status === 'pledged' ? 'pledged' : 'received',
  }));
  const normalizedExpenses = normalizeArray(rawFinance.expenses).map((item) => ({
    ...item,
    plannedAmount: Math.max(0, Number(item.plannedAmount) || 0),
    actualAmount: Math.max(0, Number(item.actualAmount) || 0),
    status: ['planned', 'deposited', 'paid'].includes(item.status) ? item.status : 'planned',
    isReimbursed: Boolean(item.isReimbursed),
  }));

  return {
    config: {
      ...DEFAULT_CONFIG,
      ...rawConfig,
      payment: {
        ...DEFAULT_PAYMENT_CONFIG,
        ...rawPayment,
        feeAmount: Number(rawPayment.feeAmount) || 0,
      },
    },
    btcConfig: {
      ...DEFAULT_BTC_CONFIG,
      ...rawBtc,
      forcedPairs: normalizeArray(rawBtc.forcedPairs),
      blacklistPairs: normalizeArray(rawBtc.blacklistPairs),
      drawPlan: cleanPlan,
      drawStatus: ['draft', 'open', 'completed'].includes(rawBtc.drawStatus)
        ? rawBtc.drawStatus
        : 'draft',
    },
    draws: cleanDraws,
    dateVotes: cleanDateVotes,
    finance: {
      extraIncomes: normalizedExtraIncomes,
      expenses: normalizedExpenses,
    },
    players: normalizedPlayers,
    teams: normalizeTeams(val.teams),
    matches: normalizeArray(val.matches),
  };
}

function readLocalState() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return normalizeSnapshot({});
    return normalizeSnapshot(JSON.parse(raw));
  } catch {
    return normalizeSnapshot({});
  }
}

function writeLocalState(nextState) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextState));
  localListeners.forEach((cb) => cb(nextState));
}

function isPermissionError(err) {
  const msg = String(err?.message || err?.code || '').toLowerCase();
  return msg.includes('permission_denied') || msg.includes('permission denied');
}

function activateLocalFallback(detail = 'permission_denied') {
  useLocalFallback = true;
  notifyStatus('local_fallback', detail);
}

export function subscribeTournament(onData, onError, onStatusChange) {
  localListeners.add(onData);
  if (onStatusChange) statusListeners.add(onStatusChange);
  const rootRef = dbRef();
  const unsub = onValue(
    rootRef,
    (snapshot) => {
      useLocalFallback = false;
      notifyStatus('firebase', '');
      onData(normalizeSnapshot(snapshot.val() || {}));
    },
    (error) => {
      if (isPermissionError(error)) {
        activateLocalFallback(error?.message || 'permission_denied');
        onData(readLocalState());
      } else {
        notifyStatus('reconnecting', error?.message || 'Mất kết nối Firebase');
      }
      if (onError) onError(error);
    }
  );
  return () => {
    localListeners.delete(onData);
    if (onStatusChange) statusListeners.delete(onStatusChange);
    unsub();
  };
}

export async function saveConfig(partialConfig) {
  if (useLocalFallback) {
    const state = readLocalState();
    state.config = { ...state.config, ...partialConfig };
    writeLocalState(state);
    return;
  }
  try {
    return await update(dbRef('config'), partialConfig);
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return saveConfig(partialConfig);
    }
    throw err;
  }
}

export async function savePaymentConfig(payment) {
  const payload = {
    bankId: (payment.bankId || '').trim().toUpperCase(),
    accountNo: (payment.accountNo || '').trim().replace(/\s+/g, ''),
    accountName: (payment.accountName || '').trim().toUpperCase(),
    feeAmount: Math.max(0, Math.round(Number(payment.feeAmount) || 0)),
    memoPrefix: (payment.memoPrefix || 'PICKLEBIA').trim().toUpperCase(),
    paymentNote: (payment.paymentNote || '').trim(),
  };

  if (useLocalFallback) {
    const state = readLocalState();
    state.config = {
      ...state.config,
      payment: payload,
    };
    writeLocalState(state);
    return payload;
  }
  try {
    await update(dbRef('config/payment'), payload);
    return payload;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return savePaymentConfig(payload);
    }
    throw err;
  }
}

export async function togglePlayerPaid(playerId, isPaid) {
  if (!playerId) return;
  const paidVal = Boolean(isPaid);
  if (useLocalFallback) {
    const state = readLocalState();
    state.players = state.players.map((p) =>
      p.id === playerId ? { ...p, isPaid: paidVal } : p
    );
    writeLocalState(state);
    return paidVal;
  }
  try {
    await update(dbRef(`players/${playerId}`), {
      isPaid: paidVal,
      paidAt: paidVal ? Date.now() : null,
    });
    return paidVal;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return togglePlayerPaid(playerId, paidVal);
    }
    throw err;
  }
}

export async function saveFinanceIncome(item) {
  const id = item.id || `inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const record = {
    id,
    title: (item.title || '').trim(),
    amount: Math.max(0, Math.round(Number(item.amount) || 0)),
    sourceType: item.sourceType === 'sponsor' ? 'sponsor' : 'other',
    payerName: (item.payerName || '').trim(),
    status: item.status === 'pledged' ? 'pledged' : 'received',
    note: (item.note || '').trim(),
    createdAt: item.createdAt || Date.now(),
  };

  if (useLocalFallback) {
    const state = readLocalState();
    const list = normalizeArray(state.finance?.extraIncomes).filter((x) => x.id !== id);
    state.finance = {
      ...(state.finance || { extraIncomes: [], expenses: [] }),
      extraIncomes: [...list, record],
    };
    writeLocalState(state);
    return record;
  }
  try {
    await set(dbRef(`finance/extraIncomes/${id}`), record);
    return record;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return saveFinanceIncome(record);
    }
    throw err;
  }
}

export async function removeFinanceIncome(id) {
  if (!id) return;
  if (useLocalFallback) {
    const state = readLocalState();
    state.finance = {
      ...(state.finance || { extraIncomes: [], expenses: [] }),
      extraIncomes: normalizeArray(state.finance?.extraIncomes).filter((x) => x.id !== id),
    };
    writeLocalState(state);
    return;
  }
  try {
    return await remove(dbRef(`finance/extraIncomes/${id}`));
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return removeFinanceIncome(id);
    }
    throw err;
  }
}

export async function saveFinanceExpense(item) {
  const id = item.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const rawUrl = (item.receiptUrl || '').trim();
  const safeReceiptUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
  const record = {
    id,
    title: (item.title || '').trim(),
    category: (item.category || 'Khác (thi giải)').trim(),
    plannedAmount: Math.max(0, Math.round(Number(item.plannedAmount) || 0)),
    actualAmount: Math.max(0, Math.round(Number(item.actualAmount) || 0)),
    status: ['planned', 'deposited', 'paid'].includes(item.status) ? item.status : 'planned',
    paidBy: (item.paidBy || '').trim(),
    isReimbursed: Boolean(item.isReimbursed),
    note: (item.note || '').trim(),
    receiptUrl: safeReceiptUrl,
    updatedAt: Date.now(),
  };

  if (useLocalFallback) {
    const state = readLocalState();
    const list = normalizeArray(state.finance?.expenses).filter((x) => x.id !== id);
    state.finance = {
      ...(state.finance || { extraIncomes: [], expenses: [] }),
      expenses: [...list, record],
    };
    writeLocalState(state);
    return record;
  }
  try {
    await set(dbRef(`finance/expenses/${id}`), record);
    return record;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return saveFinanceExpense(record);
    }
    throw err;
  }
}

export async function removeFinanceExpense(id) {
  if (!id) return;
  if (useLocalFallback) {
    const state = readLocalState();
    state.finance = {
      ...(state.finance || { extraIncomes: [], expenses: [] }),
      expenses: normalizeArray(state.finance?.expenses).filter((x) => x.id !== id),
    };
    writeLocalState(state);
    return;
  }
  try {
    return await remove(dbRef(`finance/expenses/${id}`));
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return removeFinanceExpense(id);
    }
    throw err;
  }
}

export async function toggleExpenseReimbursed(id, isReimbursed) {
  if (!id) return;
  const val = Boolean(isReimbursed);
  if (useLocalFallback) {
    const state = readLocalState();
    state.finance = {
      ...(state.finance || { extraIncomes: [], expenses: [] }),
      expenses: normalizeArray(state.finance?.expenses).map((x) =>
        x.id === id ? { ...x, isReimbursed: val, updatedAt: Date.now() } : x
      ),
    };
    writeLocalState(state);
    return val;
  }
  try {
    await update(dbRef(`finance/expenses/${id}`), {
      isReimbursed: val,
      updatedAt: Date.now(),
    });
    return val;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return toggleExpenseReimbursed(id, val);
    }
    throw err;
  }
}

/**
 * Bình chọn ngày tổ chức (2027-01-09 hoặc 2027-01-16).
 * Mỗi người dùng 1 key chuẩn hóa theo tên để có thể đổi phiếu mà không bị trùng.
 */
export async function voteTournamentDate({ name, dateOption }) {
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Vui lòng nhập tên của bạn để bình chọn.');
  if (!['2027-01-09', '2027-01-16'].includes(dateOption)) {
    throw new Error('Ngày bình chọn không hợp lệ.');
  }

  // Firebase key không cho phép . # $ [ ] /
  const voterKey = cleanName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `v_${Date.now()}`;

  const record = {
    id: voterKey,
    name: cleanName,
    dateOption,
    votedAt: Date.now(),
  };

  if (useLocalFallback) {
    const state = readLocalState();
    state.dateVotes = { ...(state.dateVotes || {}), [voterKey]: record };
    writeLocalState(state);
    return record;
  }

  try {
    await runTransaction(dbRef('dateVotes'), (current) => {
      const next = current && typeof current === 'object' ? { ...current } : {};
      next[voterKey] = record;
      return next;
    });
    return record;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return voteTournamentDate({ name: cleanName, dateOption });
    }
    throw err;
  }
}

export async function removeDateVote(voterKey) {
  if (!voterKey) return;
  if (useLocalFallback) {
    const state = readLocalState();
    const next = { ...(state.dateVotes || {}) };
    delete next[voterKey];
    state.dateVotes = next;
    writeLocalState(state);
    return;
  }
  try {
    return await remove(dbRef(`dateVotes/${voterKey}`));
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return removeDateVote(voterKey);
    }
    throw err;
  }
}

export async function saveBtcConfig(partialBtcConfig) {
  if (useLocalFallback) {
    const state = readLocalState();
    state.btcConfig = {
      ...state.btcConfig,
      ...partialBtcConfig,
      forcedPairs: normalizeArray(
        partialBtcConfig.forcedPairs !== undefined
          ? partialBtcConfig.forcedPairs
          : state.btcConfig.forcedPairs
      ),
      blacklistPairs: normalizeArray(
        partialBtcConfig.blacklistPairs !== undefined
          ? partialBtcConfig.blacklistPairs
          : state.btcConfig.blacklistPairs
      ),
    };
    writeLocalState(state);
    return;
  }
  try {
    return await update(dbRef('btcConfig'), partialBtcConfig);
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return saveBtcConfig(partialBtcConfig);
    }
    throw err;
  }
}

/**
 * Đăng ký VĐV bằng runTransaction để chống double-click và chống trùng người (trùng tên + phòng ban hoặc SĐT).
 */
export async function addPlayer(player) {
  const normName = (player.name || '').trim().toLowerCase();
  const normDept = (player.dept || 'Nội bộ').trim().toLowerCase();
  const normPhone = (player.phone || '').trim();

  const checkDuplicate = (existingList) =>
    existingList.some((p) => {
      const sameNameAndDept =
        (p.name || '').trim().toLowerCase() === normName &&
        (p.dept || 'Nội bộ').trim().toLowerCase() === normDept;
      const samePhone = normPhone && (p.phone || '').trim() === normPhone;
      return sameNameAndDept || samePhone;
    });

  if (useLocalFallback) {
    const state = readLocalState();
    if (checkDuplicate(state.players)) {
      throw new Error('VĐV này (trùng tên & phòng ban hoặc SĐT) đã có trong danh sách!');
    }
    const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      ...player,
      name: (player.name || '').trim(),
      dept: (player.dept || '').trim() || 'Nội bộ',
      phone: normPhone,
      id,
      createdAt: Date.now(),
    };
    state.players = [...state.players, record];
    writeLocalState(state);
    return record;
  }

  const playersRef = dbRef('players');
  let createdRecord = null;
  let duplicateReason = null;

  try {
    const result = await runTransaction(playersRef, (currentData) => {
      const existingList = normalizeArray(currentData);
      if (checkDuplicate(existingList)) {
        duplicateReason = 'VĐV này (trùng tên & phòng ban hoặc SĐT) đã có trong danh sách!';
        return; // Hủy transaction
      }

      const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      createdRecord = {
        ...player,
        name: (player.name || '').trim(),
        dept: (player.dept || '').trim() || 'Nội bộ',
        phone: normPhone,
        id,
        createdAt: Date.now(),
      };

      const nextMap = {};
      existingList.forEach((p) => {
        if (p && p.id) nextMap[p.id] = p;
      });
      nextMap[id] = createdRecord;
      return nextMap;
    });

    if (!result.committed) {
      throw new Error(duplicateReason || 'Không thể đăng ký do xung đột dữ liệu, vui lòng thử lại.');
    }
    return createdRecord;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return addPlayer(player);
    }
    throw err;
  }
}

export async function removePlayer(playerId) {
  if (useLocalFallback) {
    const state = readLocalState();
    state.players = state.players.filter((p) => p.id !== playerId);
    writeLocalState(state);
    return;
  }
  try {
    return await remove(dbRef(`players/${playerId}`));
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return removePlayer(playerId);
    }
    throw err;
  }
}

/**
 * VĐV tự bấm nhận mã đội (Atomic Transaction):
 * - Kiểm tra drawStatus === 'open', drawPlan[playerId] tồn tại, và !draws[playerId]
 * - Nếu đã bốc thì abort chống double-click / race condition
 * - Ghi atomically draws[playerId] và cập nhật teams[teamCode]
 * - Khi đủ toàn bộ VĐV đã bốc -> tự động chuyển drawStatus = 'completed'
 */
export async function claimDrawSlot(playerId) {
  const applyClaim = (root) => {
    const btc = root.btcConfig && typeof root.btcConfig === 'object' ? root.btcConfig : {};
    const status = btc.drawStatus || 'draft';
    const plan = btc.drawPlan && typeof btc.drawPlan === 'object' ? btc.drawPlan : {};
    const draws = root.draws && typeof root.draws === 'object' ? { ...root.draws } : {};
    const playersList = normalizeArray(root.players);
    const playersMap = {};
    playersList.forEach((p) => {
      if (p && p.id) playersMap[p.id] = p;
    });

    if (status !== 'open') {
      return { abort: 'Cổng bốc thăm hiện chưa mở hoặc đã hoàn tất.' };
    }
    const assignment = plan[playerId];
    if (!assignment || !assignment.teamCode) {
      return { abort: 'Không tìm thấy vị trí bốc thăm của bạn. Vui lòng báo Ban Tổ Chức.' };
    }
    if (draws[playerId]) {
      return { abort: 'Bạn đã bốc thăm rồi! Mỗi VĐV chỉ được bốc 1 lần.' };
    }

    const drawnAt = Date.now();
    const myDraw = {
      teamCode: assignment.teamCode,
      group: assignment.group,
      slotIndex: assignment.slotIndex,
      drawnAt,
    };
    draws[playerId] = myDraw;

    // Cập nhật object map teams[teamCode]
    const teamsMap = root.teams && typeof root.teams === 'object' ? { ...root.teams } : {};
    const tc = assignment.teamCode;
    const existingTeam =
      teamsMap[tc] && typeof teamsMap[tc] === 'object'
        ? { ...teamsMap[tc] }
        : {
            id: tc,
            teamCode: tc,
            group: assignment.group,
            player1Id: null,
            player2Id: null,
            player1Name: null,
            player2Name: null,
            player1Tier: null,
            player2Tier: null,
            name: tc,
          };

    const me = playersMap[playerId] || { name: playerId, tier: 'B' };
    if (assignment.slotIndex === 0) {
      existingTeam.player1Id = playerId;
      existingTeam.player1Name = me.name;
      existingTeam.player1Tier = me.tier || 'B';
    } else {
      existingTeam.player2Id = playerId;
      existingTeam.player2Name = me.name;
      existingTeam.player2Tier = me.tier || 'B';
    }
    const nameParts = [existingTeam.player1Name, existingTeam.player2Name].filter(Boolean);
    existingTeam.name = nameParts.length === 2 ? `${nameParts[0]} & ${nameParts[1]}` : nameParts[0] || tc;
    teamsMap[tc] = existingTeam;

    // Kiểm tra đồng đội đã bốc chưa (chỉ trả về tên đồng đội NẾU họ đã bốc)
    const teammateId = assignment.slotIndex === 0 ? existingTeam.player2Id : existingTeam.player1Id;
    const teammateName = teammateId && draws[teammateId] ? (playersMap[teammateId]?.name || null) : null;

    // Kiểm tra hoàn thành tất cả
    const totalPlayers = playersList.length;
    const drawnCount = Object.keys(draws).filter((pid) => draws[pid]).length;
    const nextStatus = totalPlayers > 0 && drawnCount >= totalPlayers ? 'completed' : 'open';

    return {
      nextRoot: {
        ...root,
        btcConfig: {
          ...btc,
          drawStatus: nextStatus,
        },
        draws,
        teams: teamsMap,
      },
      result: {
        ...myDraw,
        teammateName,
        drawStatus: nextStatus,
      },
    };
  };

  if (useLocalFallback) {
    const state = readLocalState();
    const rawRoot = {
      config: state.config,
      btcConfig: state.btcConfig,
      draws: state.draws,
      players: state.players,
      teams: state.teams.reduce((acc, t) => {
        if (t && (t.teamCode || t.id)) acc[t.teamCode || t.id] = t;
        return acc;
      }, {}),
      matches: state.matches,
    };
    const outcome = applyClaim(rawRoot);
    if (outcome.abort) throw new Error(outcome.abort);
    writeLocalState(normalizeSnapshot(outcome.nextRoot));
    return outcome.result;
  }

  let abortReason = null;
  let claimedResult = null;
  try {
    const tx = await runTransaction(dbRef(), (currentRoot) => {
      if (!currentRoot) return currentRoot;
      const outcome = applyClaim(currentRoot);
      if (outcome.abort) {
        abortReason = outcome.abort;
        return; // Abort transaction
      }
      claimedResult = outcome.result;
      return outcome.nextRoot;
    });

    if (!tx.committed) {
      throw new Error(abortReason || 'Không thể bốc thăm do xung đột dữ liệu. Vui lòng thử lại.');
    }
    return claimedResult;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return claimDrawSlot(playerId);
    }
    throw err;
  }
}

/**
 * Đặt lại lượt bốc: xóa draws, teams, matches nhưng giữ nguyên players, forcedPairs, blacklistPairs
 * và đưa drawStatus về 'draft'.
 */
export async function resetDrawOnly() {
  if (useLocalFallback) {
    const state = readLocalState();
    state.draws = {};
    state.teams = [];
    state.matches = [];
    state.btcConfig = {
      ...state.btcConfig,
      drawStatus: 'draft',
    };
    writeLocalState(state);
    return;
  }
  try {
    return await update(dbRef(), {
      draws: null,
      teams: null,
      matches: null,
      'btcConfig/drawStatus': 'draft',
    });
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return resetDrawOnly();
    }
    throw err;
  }
}

/**
 * Lưu kết quả teams bằng runTransaction.
 */
export async function saveTeams(teamsArray) {
  const cleanTeams = normalizeTeams(teamsArray);
  if (useLocalFallback) {
    const state = readLocalState();
    state.teams = cleanTeams;
    writeLocalState(state);
    return true;
  }
  try {
    const teamsRef = dbRef('teams');
    const result = await runTransaction(teamsRef, () => {
      const map = {};
      cleanTeams.forEach((t) => {
        const key = t.teamCode || t.id;
        if (key) map[key] = t;
      });
      return map;
    });
    return result.committed;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return saveTeams(cleanTeams);
    }
    throw err;
  }
}

export async function saveMatches(matchesArray) {
  const cleanMatches = normalizeArray(matchesArray);
  if (useLocalFallback) {
    const state = readLocalState();
    state.matches = cleanMatches;
    writeLocalState(state);
    return true;
  }
  try {
    const matchesRef = dbRef('matches');
    const result = await runTransaction(matchesRef, () => {
      const map = {};
      cleanMatches.forEach((m) => {
        if (m && m.id) map[m.id] = m;
      });
      return map;
    });
    return result.committed;
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return saveMatches(cleanMatches);
    }
    throw err;
  }
}

export async function updateMatch(matchId, patch) {
  if (useLocalFallback) {
    const state = readLocalState();
    state.matches = state.matches.map((m) => (m.id === matchId ? { ...m, ...patch } : m));
    writeLocalState(state);
    return;
  }
  try {
    return await update(dbRef(`matches/${matchId}`), patch);
  } catch (err) {
    if (isPermissionError(err)) {
      activateLocalFallback(err?.message || 'permission_denied');
      return updateMatch(matchId, patch);
    }
    throw err;
  }
}

export async function clearTournamentData() {
  if (useLocalFallback) {
    writeLocalState(normalizeSnapshot({}));
    return;
  }
  return set(dbRef(), {
    config: DEFAULT_CONFIG,
    btcConfig: DEFAULT_BTC_CONFIG,
    draws: null,
    players: null,
    teams: null,
    matches: null,
  });
}
