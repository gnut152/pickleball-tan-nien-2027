// Thuật toán bốc thăm chia cặp thông minh, chia bảng, sinh lịch & tính BXH

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isBlacklisted(p1Id, p2Id, blacklistSet) {
  return blacklistSet.has(`${p1Id}|${p2Id}`) || blacklistSet.has(`${p2Id}|${p1Id}`);
}

function buildBlacklistSet(blacklistPairs = []) {
  const set = new Set();
  (blacklistPairs || []).forEach((item) => {
    if (item && item.p1Id && item.p2Id) {
      set.add(`${item.p1Id}|${item.p2Id}`);
      set.add(`${item.p2Id}|${item.p1Id}`);
    }
  });
  return set;
}

/**
 * Backtracking solver đảm bảo 100% tuân thủ blacklistPairs khi tìm ghép cặp tối đa.
 */
function solveBacktrackPairs(players, blacklistSet, avoidSameDept, drawRule) {
  const targetPairs = Math.floor(players.length / 2);
  let bestPairs = [];

  const pairScore = (a, b) => {
    let score = 0;
    if (
      avoidSameDept &&
      (a.dept || '').trim().toLowerCase() !== (b.dept || '').trim().toLowerCase()
    ) {
      score += 5;
    }
    if (drawRule === 'balanced') {
      if ((a.tier === 'A' && b.tier === 'C') || (a.tier === 'C' && b.tier === 'A')) score += 10;
      else if (a.tier === 'B' && b.tier === 'B') score += 8;
      else if (a.tier !== b.tier) score += 3;
    } else if (drawRule === 'mixed') {
      if (a.gender !== b.gender) score += 10;
    }
    return score;
  };

  let nodesVisited = 0;
  const MAX_NODES = 15000;

  function dfs(remaining, current) {
    nodesVisited++;
    if (nodesVisited > MAX_NODES) return false;

    if (current.length === targetPairs) {
      bestPairs = [...current];
      return true;
    }
    if (current.length > bestPairs.length) {
      bestPairs = [...current];
    }
    if (remaining.length < 2) return false;

    // Chọn người có ít lựa chọn hợp lệ nhất (MRV heuristic) để tránh ngõ cụt
    let pivotIdx = 0;
    let minOpts = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      let opts = 0;
      for (let j = 0; j < remaining.length; j++) {
        if (i !== j && !isBlacklisted(remaining[i].id, remaining[j].id, blacklistSet)) {
          opts++;
        }
      }
      if (opts < minOpts) {
        minOpts = opts;
        pivotIdx = i;
      }
    }

    const first = remaining[pivotIdx];
    const others = remaining.filter((_, idx) => idx !== pivotIdx);

    // Sắp xếp ứng viên hợp lệ theo điểm ưu tiên + ngẫu nhiên nhẹ
    const candidates = others
      .filter((o) => !isBlacklisted(first.id, o.id, blacklistSet))
      .sort((a, b) => pairScore(first, b) - pairScore(first, a));

    for (const partner of candidates) {
      const nextRem = others.filter((o) => o.id !== partner.id);
      current.push([first, partner]);
      if (dfs(nextRem, current)) return true;
      current.pop();
    }

    // Nếu số VĐV lẻ, cho phép bỏ qua 1 người ở nhánh này
    if (remaining.length % 2 === 1) {
      if (dfs(others, current)) return true;
    }
    return false;
  }

  dfs(shuffle(players), []);
  return bestPairs;
}

/**
 * Ghép cặp thông minh theo luật động + tuân thủ 100% danh sách Cặp cấm ghép (blacklistPairs):
 * - balanced: Hạt giống A ghép với Phong trào C; Khá B ghép với Khá B
 * - mixed: Ưu tiên Nam + Nữ
 * - random: Ngẫu nhiên hoàn toàn
 * - avoidSameDept: Ưu tiên tránh 2 người cùng phòng ban
 */
export function generateSmartPairs(
  players,
  { drawRule = 'balanced', avoidSameDept = true, groupCount = 2, blacklistPairs = [] }
) {
  const cleanPlayers = (players || []).filter((p) => p && p.id);
  const blacklistSet = buildBlacklistSet(blacklistPairs);
  const targetPairCount = Math.floor(cleanPlayers.length / 2);

  let pairs = solveBacktrackPairs(cleanPlayers, blacklistSet, avoidSameDept, drawRule);

  // Kiểm tra an toàn tuyệt đối: lọc bỏ mọi cặp vi phạm blacklist (nếu có)
  pairs = pairs.filter(([p1, p2]) => !isBlacklisted(p1.id, p2.id, blacklistSet));

  if (pairs.length < targetPairCount && blacklistSet.size > 0) {
    throw new Error(
      `Không thể ghép đủ ${targetPairCount} cặp do danh sách Cặp cấm ghép quá chặt (chỉ ghép được ${pairs.length} cặp). Vui lòng giảm bớt ràng buộc cấm.`
    );
  }

  const groupLabels = ['A', 'B', 'C', 'D'].slice(0, Math.max(1, Math.min(4, groupCount)));
  const shuffledPairs = shuffle(pairs);

  return shuffledPairs.map(([p1, p2], idx) => {
    const group = groupLabels[idx % groupLabels.length];
    return {
      id: `team_${idx + 1}`,
      name: `${p1.name} & ${p2.name}`,
      player1Id: p1.id,
      player2Id: p2.id,
      player1Name: p1.name,
      player2Name: p2.name,
      player1Tier: p1.tier,
      player2Tier: p2.tier,
      group,
      seedOrder: idx + 1,
    };
  });
}

/**
 * Tạo sơ đồ bốc thăm ngầm dành riêng cho BTC:
 * - Kiểm tra chẵn/tối thiểu 4 VĐV
 * - Kiểm tra không trùng player trong forcedPairs, không xung đột forcedPairs vs blacklistPairs
 * - Bỏ qua & cảnh báo nếu rule tham chiếu VĐV đã bị xóa
 * - Kiểm tra sức chứa bảng A / B
 * - Solver MRV cho các VĐV còn lại
 * - Trộn ngẫu nhiên mã đội A1..A{k}, B1..B{k}
 */
export function generateHiddenDrawPlan(
  players,
  {
    drawRule = 'balanced',
    avoidSameDept = true,
    forcedPairs = [],
    blacklistPairs = [],
    groupCount = 2,
  } = {}
) {
  const cleanPlayers = (players || []).filter((p) => p && p.id);
  if (cleanPlayers.length < 4) {
    throw new Error('Cần tối thiểu 4 VĐV để tạo sơ đồ bốc thăm.');
  }
  if (cleanPlayers.length % 2 !== 0) {
    throw new Error(
      `Số lượng VĐV đang là số lẻ (${cleanPlayers.length} người). Vui lòng thêm hoặc bớt 1 VĐV trước khi tạo sơ đồ.`
    );
  }

  const playerMap = {};
  cleanPlayers.forEach((p) => {
    playerMap[p.id] = p;
  });

  const warnings = [];
  const validBlacklist = [];
  (blacklistPairs || []).forEach((item) => {
    if (!item || !item.p1Id || !item.p2Id) return;
    if (!playerMap[item.p1Id] || !playerMap[item.p2Id]) {
      warnings.push('Có cặp cấm ghép chứa VĐV đã bị xóa — hệ thống đã bỏ qua.');
      return;
    }
    validBlacklist.push(item);
  });
  const blacklistSet = buildBlacklistSet(validBlacklist);

  const usedIds = new Set();
  const lockedPairs = [];
  (forcedPairs || []).forEach((fp) => {
    if (!fp || !fp.p1Id || !fp.p2Id) return;
    if (!playerMap[fp.p1Id] || !playerMap[fp.p2Id]) {
      warnings.push('Có cặp bắt buộc chứa VĐV đã bị xóa — hệ thống đã bỏ qua.');
      return;
    }
    if (fp.p1Id === fp.p2Id) {
      throw new Error('Một VĐV không thể tự ghép cặp với chính mình trong Cặp bắt buộc.');
    }
    if (usedIds.has(fp.p1Id) || usedIds.has(fp.p2Id)) {
      const dupName = usedIds.has(fp.p1Id)
        ? playerMap[fp.p1Id].name
        : playerMap[fp.p2Id].name;
      throw new Error(
        `VĐV "${dupName}" đang xuất hiện ở quá 1 cặp bắt buộc. Vui lòng kiểm tra lại.`
      );
    }
    if (isBlacklisted(fp.p1Id, fp.p2Id, blacklistSet)) {
      throw new Error(
        `Xung đột luật: Cặp bắt buộc "${playerMap[fp.p1Id].name} & ${playerMap[fp.p2Id].name}" đang trùng với Cặp cấm ghép!`
      );
    }
    usedIds.add(fp.p1Id);
    usedIds.add(fp.p2Id);
    lockedPairs.push({
      p1: playerMap[fp.p1Id],
      p2: playerMap[fp.p2Id],
      groupPreference: ['A', 'B'].includes(fp.groupPreference) ? fp.groupPreference : 'auto',
      isForced: true,
    });
  });

  const totalTeams = cleanPlayers.length / 2;
  const maxPerGroup = Math.ceil(totalTeams / 2);
  const effectiveGroups = groupCount >= 2 ? 2 : 1;

  const fixedA = lockedPairs.filter((x) => x.groupPreference === 'A');
  const fixedB = lockedPairs.filter((x) => x.groupPreference === 'B');
  const autoLocked = lockedPairs.filter((x) => x.groupPreference === 'auto');

  if (effectiveGroups === 2 && fixedA.length > maxPerGroup) {
    throw new Error(
      `Bảng A chỉ chứa tối đa ${maxPerGroup} cặp, nhưng đang khóa cứng ${fixedA.length} cặp vào Bảng A.`
    );
  }
  if (effectiveGroups === 2 && fixedB.length > maxPerGroup) {
    throw new Error(
      `Bảng B chỉ chứa tối đa ${maxPerGroup} cặp, nhưng đang khóa cứng ${fixedB.length} cặp vào Bảng B.`
    );
  }

  // Ghép các VĐV còn lại bằng MRV backtracking solver tuân thủ blacklistPairs
  const remainingPlayers = cleanPlayers.filter((p) => !usedIds.has(p.id));
  let dynamicPairs = [];
  if (remainingPlayers.length > 0) {
    const solved = solveBacktrackPairs(
      remainingPlayers,
      blacklistSet,
      avoidSameDept,
      drawRule
    ).filter(([p1, p2]) => !isBlacklisted(p1.id, p2.id, blacklistSet));

    if (solved.length < remainingPlayers.length / 2) {
      throw new Error(
        `Không tìm được phương án ghép hợp lệ cho ${remainingPlayers.length} VĐV còn lại do Cặp cấm ghép quá chặt. Vui lòng giảm bớt ràng buộc cấm.`
      );
    }
    dynamicPairs = solved.map(([p1, p2]) => ({
      p1,
      p2,
      groupPreference: 'auto',
      isForced: false,
    }));
  }

  // Phân bổ các cặp vào Bảng A và Bảng B
  const groupA = [...fixedA];
  const groupB = [...fixedB];
  const autoPool = shuffle([...autoLocked, ...dynamicPairs]);

  if (effectiveGroups === 1) {
    groupA.push(...groupB, ...autoPool);
    groupB.length = 0;
  } else {
    for (const pair of autoPool) {
      if (groupA.length < maxPerGroup && groupB.length < maxPerGroup) {
        if (groupA.length <= groupB.length) groupA.push(pair);
        else groupB.push(pair);
      } else if (groupA.length < maxPerGroup) {
        groupA.push(pair);
      } else {
        groupB.push(pair);
      }
    }
  }

  // Trộn ngẫu nhiên thứ tự trong từng bảng để cặp bắt buộc không nằm cố định ở A1/B1
  const shuffledA = shuffle(groupA);
  const shuffledB = shuffle(groupB);

  const drawPlan = {};
  const previewTeams = [];

  const assignGroupCodes = (pairsArr, groupLabel) => {
    pairsArr.forEach((pair, idx) => {
      const teamCode = `${groupLabel}${idx + 1}`;
      // Ngẫu nhiên hóa slot 0 / 1
      const [first, second] = Math.random() < 0.5 ? [pair.p1, pair.p2] : [pair.p2, pair.p1];
      drawPlan[first.id] = { teamCode, group: groupLabel, slotIndex: 0 };
      drawPlan[second.id] = { teamCode, group: groupLabel, slotIndex: 1 };

      previewTeams.push({
        id: teamCode,
        teamCode,
        group: groupLabel,
        name: `${first.name} & ${second.name}`,
        player1Id: first.id,
        player2Id: second.id,
        player1Name: first.name,
        player2Name: second.name,
        player1Tier: first.tier,
        player2Tier: second.tier,
        isForced: pair.isForced,
      });
    });
  };

  assignGroupCodes(shuffledA, 'A');
  if (effectiveGroups >= 2) {
    assignGroupCodes(shuffledB, 'B');
  }

  return { drawPlan, previewTeams, warnings };
}

/**
 * Sinh lịch thi đấu vòng bảng (Round-Robin) chia đều vào các sân & khung giờ từ 08:00
 */
export function generateGroupSchedule(teams, courtCount = 4) {
  const byGroup = {};
  teams.forEach((t) => {
    if (!byGroup[t.group]) byGroup[t.group] = [];
    byGroup[t.group].push(t);
  });

  const rawMatches = [];
  Object.keys(byGroup)
    .sort()
    .forEach((group) => {
      const gTeams = byGroup[group];
      for (let i = 0; i < gTeams.length; i++) {
        for (let j = i + 1; j < gTeams.length; j++) {
          rawMatches.push({
            stage: 'group',
            group,
            round: `Vòng bảng - Bảng ${group}`,
            team1Id: gTeams[i].id,
            team2Id: gTeams[j].id,
          });
        }
      }
    });

  // Trộn xen kẽ giữa các bảng để các cặp có thời gian nghỉ
  const interleaved = [];
  const groups = Object.keys(byGroup).sort();
  const queues = groups.map((g) => rawMatches.filter((m) => m.group === g));
  let hasMore = true;
  while (hasMore) {
    hasMore = false;
    for (const q of queues) {
      if (q.length > 0) {
        interleaved.push(q.shift());
        hasMore = true;
      }
    }
  }

  const startMinutes = 8 * 60; // 08:00
  const slotDuration = 20; // 20 phút / trận

  return interleaved.map((m, idx) => {
    const slotIndex = Math.floor(idx / Math.max(1, courtCount));
    const courtNum = (idx % Math.max(1, courtCount)) + 1;
    const totalMin = startMinutes + slotIndex * slotDuration;
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');

    return {
      ...m,
      id: `m_g_${idx + 1}`,
      court: `Sân ${courtNum}`,
      time: `${hh}:${mm}`,
      score1: 0,
      score2: 0,
      status: 'pending',
      winnerId: null,
    };
  });
}

/**
 * Tính Bảng Xếp Hạng theo từng bảng (Điểm -> Hiệu số -> Tổng điểm ghi)
 */
export function computeStandings(teams, matches) {
  const stats = {};
  teams.forEach((t) => {
    stats[t.id] = {
      team: t,
      played: 0,
      won: 0,
      lost: 0,
      pf: 0,
      pa: 0,
      diff: 0,
      pts: 0,
    };
  });

  const groupMatches = matches.filter((m) => m.stage === 'group' && m.status === 'done');
  groupMatches.forEach((m) => {
    const s1 = stats[m.team1Id];
    const s2 = stats[m.team2Id];
    if (!s1 || !s2) return;

    const sc1 = Number(m.score1) || 0;
    const sc2 = Number(m.score2) || 0;

    s1.played += 1;
    s2.played += 1;
    s1.pf += sc1;
    s1.pa += sc2;
    s2.pf += sc2;
    s2.pa += sc1;

    if (sc1 > sc2) {
      s1.won += 1;
      s1.pts += 2;
      s2.lost += 1;
    } else if (sc2 > sc1) {
      s2.won += 1;
      s2.pts += 2;
      s1.lost += 1;
    }
  });

  Object.values(stats).forEach((s) => {
    s.diff = s.pf - s.pa;
  });

  const byGroup = {};
  Object.values(stats).forEach((s) => {
    const g = s.team.group;
    if (!byGroup[g]) byGroup[g] = [];
    byGroup[g].push(s);
  });

  Object.keys(byGroup).forEach((g) => {
    byGroup[g].sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.diff !== a.diff) return b.diff - a.diff;
      return b.pf - a.pf;
    });
  });

  return byGroup;
}

/**
 * Sinh nhánh Knockout (Bán kết + Tranh hạng 3 + Chung kết) từ Top 2 mỗi bảng
 */
export function generateKnockoutMatches(standingsByGroup) {
  const groups = Object.keys(standingsByGroup).sort();
  if (groups.length < 2) {
    // 1 bảng: lấy Top 4 đánh Bán kết (1 vs 4, 2 vs 3)
    const g = standingsByGroup[groups[0]] || [];
    const t1 = g[0]?.team?.id || null;
    const t2 = g[1]?.team?.id || null;
    const t3 = g[2]?.team?.id || null;
    const t4 = g[3]?.team?.id || null;
    return [
      {
        id: 'ko_sf1',
        stage: 'knockout',
        round: 'Bán kết 1',
        court: 'Sân 1',
        time: '10:45',
        team1Id: t1,
        team2Id: t4,
        score1: 0,
        score2: 0,
        status: 'pending',
        winnerId: null,
      },
      {
        id: 'ko_sf2',
        stage: 'knockout',
        round: 'Bán kết 2',
        court: 'Sân 2',
        time: '10:45',
        team1Id: t2,
        team2Id: t3,
        score1: 0,
        score2: 0,
        status: 'pending',
        winnerId: null,
      },
      {
        id: 'ko_3rd',
        stage: 'knockout',
        round: 'Tranh hạng 3',
        court: 'Sân 2',
        time: '11:20',
        team1Id: null,
        team2Id: null,
        score1: 0,
        score2: 0,
        status: 'pending',
        winnerId: null,
      },
      {
        id: 'ko_final',
        stage: 'knockout',
        round: 'Chung kết',
        court: 'Sân 1',
        time: '11:45',
        team1Id: null,
        team2Id: null,
        score1: 0,
        score2: 0,
        status: 'pending',
        winnerId: null,
      },
    ];
  }

  // 2+ bảng: Nhất A vs Nhì B, Nhất B vs Nhì A
  const gA = standingsByGroup[groups[0]] || [];
  const gB = standingsByGroup[groups[1]] || [];

  return [
    {
      id: 'ko_sf1',
      stage: 'knockout',
      round: `Bán kết 1 (Nhất ${groups[0]} vs Nhì ${groups[1]})`,
      court: 'Sân 1',
      time: '10:45',
      team1Id: gA[0]?.team?.id || null,
      team2Id: gB[1]?.team?.id || null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winnerId: null,
    },
    {
      id: 'ko_sf2',
      stage: 'knockout',
      round: `Bán kết 2 (Nhất ${groups[1]} vs Nhì ${groups[0]})`,
      court: 'Sân 2',
      time: '10:45',
      team1Id: gB[0]?.team?.id || null,
      team2Id: gA[1]?.team?.id || null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winnerId: null,
    },
    {
      id: 'ko_3rd',
      stage: 'knockout',
      round: 'Tranh hạng 3',
      court: 'Sân 2',
      time: '11:20',
      team1Id: null,
      team2Id: null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winnerId: null,
    },
    {
      id: 'ko_final',
      stage: 'knockout',
      round: 'Chung kết',
      court: 'Sân 1',
      time: '11:45',
      team1Id: null,
      team2Id: null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winnerId: null,
    },
  ];
}

export const SAMPLE_PLAYERS = [
  { name: 'Nguyễn Minh Quân', dept: 'Engineering', gender: 'Nam', tier: 'A', phone: '0901234501', shirtSize: 'L', joinGala: true },
  { name: 'Trần Hoàng Nam', dept: 'Product', gender: 'Nam', tier: 'A', phone: '0901234502', shirtSize: 'L', joinGala: true },
  { name: 'Lê Quốc Bảo', dept: 'Sales', gender: 'Nam', tier: 'A', phone: '0901234503', shirtSize: 'XL', joinGala: true },
  { name: 'Phạm Đức Anh', dept: 'Data', gender: 'Nam', tier: 'A', phone: '0901234504', shirtSize: 'M', joinGala: true },
  { name: 'Võ Thị Thu Hà', dept: 'Marketing', gender: 'Nữ', tier: 'B', phone: '0901234505', shirtSize: 'S', joinGala: true },
  { name: 'Đặng Gia Huy', dept: 'Engineering', gender: 'Nam', tier: 'B', phone: '0901234506', shirtSize: 'L', joinGala: true },
  { name: 'Bùi Thanh Tùng', dept: 'Design', gender: 'Nam', tier: 'B', phone: '0901234507', shirtSize: 'M', joinGala: true },
  { name: 'Hoàng Mỹ Linh', dept: 'HR', gender: 'Nữ', tier: 'B', phone: '0901234508', shirtSize: 'S', joinGala: true },
  { name: 'Ngô Văn Kiệt', dept: 'Finance', gender: 'Nam', tier: 'B', phone: '0901234509', shirtSize: 'L', joinGala: false },
  { name: 'Đỗ Ngọc Trâm', dept: 'Operations', gender: 'Nữ', tier: 'B', phone: '0901234510', shirtSize: 'M', joinGala: true },
  { name: 'Phan Thanh Sơn', dept: 'Sales', gender: 'Nam', tier: 'B', phone: '0901234511', shirtSize: 'XL', joinGala: true },
  { name: 'Trương Quỳnh Anh', dept: 'Product', gender: 'Nữ', tier: 'B', phone: '0901234512', shirtSize: 'S', joinGala: true },
  { name: 'Lý Hải Đăng', dept: 'Design', gender: 'Nam', tier: 'C', phone: '0901234513', shirtSize: 'M', joinGala: true },
  { name: 'Vũ Thị Mai', dept: 'HR', gender: 'Nữ', tier: 'C', phone: '0901234514', shirtSize: 'S', joinGala: true },
  { name: 'Dương Trung Hiếu', dept: 'Marketing', gender: 'Nam', tier: 'C', phone: '0901234515', shirtSize: 'L', joinGala: true },
  { name: 'Nguyễn Thảo Vy', dept: 'Finance', gender: 'Nữ', tier: 'C', phone: '0901234516', shirtSize: 'S', joinGala: true },
];
