import { Trophy, GitBranch, CheckCircle2 } from 'lucide-react';
import { computeStandings, generateKnockoutMatches } from '../utils/tournamentLogic';

export default function StandingsBracketTab({
  teams,
  matches,
  isAdmin,
  onSaveMatches,
  onUpdateMatch,
}) {
  const teamMap = {};
  teams.forEach((t) => {
    if (t.id) teamMap[t.id] = t;
    if (t.teamCode) teamMap[t.teamCode] = t;
  });

  const renderTeamLabel = (t, fallback = 'Chờ xác định') => {
    if (!t) return <span>{fallback}</span>;
    const code = t.teamCode || t.id;
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {code && <span className="badge badge-b mono">{code}</span>}
        <span>{t.name}</span>
      </span>
    );
  };

  const standings = computeStandings(teams, matches);
  const groups = Object.keys(standings).sort();
  const koMatches = matches.filter((m) => m.stage === 'knockout');

  const handleGenerateKnockout = async () => {
    const groupMatches = matches.filter((m) => m.stage === 'group');
    const newKo = generateKnockoutMatches(standings);
    await onSaveMatches([...groupMatches, ...newKo]);
  };

  const handleKoScore = async (match, field, val) => {
    const num = Math.max(0, Number(val) || 0);
    const s1 = field === 'score1' ? num : Number(match.score1) || 0;
    const s2 = field === 'score2' ? num : Number(match.score2) || 0;
    const winnerId = s1 > s2 ? match.team1Id : s2 > s1 ? match.team2Id : null;
    await onUpdateMatch(match.id, { [field]: num, winnerId, status: 'live' });
  };

  const handleFinalizeKo = async (match) => {
    const s1 = Number(match.score1) || 0;
    const s2 = Number(match.score2) || 0;
    if (s1 === s2) {
      alert('Trận Knockout không thể hòa. Vui lòng nhập tỉ số phân định thắng thua.');
      return;
    }
    const winnerId = s1 > s2 ? match.team1Id : match.team2Id;
    const loserId = s1 > s2 ? match.team2Id : match.team1Id;
    await onUpdateMatch(match.id, { status: 'done', winnerId });

    // Tự động đẩy đội thắng vào Chung kết & đội thua vào Tranh hạng 3
    if (match.id === 'ko_sf1') {
      await onUpdateMatch('ko_final', { team1Id: winnerId });
      await onUpdateMatch('ko_3rd', { team1Id: loserId });
    } else if (match.id === 'ko_sf2') {
      await onUpdateMatch('ko_final', { team2Id: winnerId });
      await onUpdateMatch('ko_3rd', { team2Id: loserId });
    }
  };

  const finalMatch = koMatches.find((m) => m.id === 'ko_final');
  const champion =
    finalMatch?.status === 'done' && finalMatch?.winnerId
      ? teamMap[finalMatch.winnerId]
      : null;

  return (
    <div>
      {champion && (
        <div
          className="champion-banner"
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: '#0D4B2E',
            border: '1px solid #FF6B1A',
            padding: '32px 20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <img
            src="/images/champion-banner.webp"
            alt="Vinh danh Nhà Vô Địch Pickleball Tân Niên 2027"
            loading="lazy"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center',
              zIndex: 0,
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(13, 75, 46, 0.62)',
              zIndex: 1,
            }}
          />
          <h3 style={{ position: 'relative', zIndex: 2, color: '#fde68a', textShadow: '0 2px 6px rgba(0,0,0,0.4)' }}>
            NHÀ VÔ ĐỊCH PICKLEBALL TÂN NIÊN 2027
          </h3>
          <div style={{ position: 'relative', zIndex: 2, fontSize: '1.3rem', fontWeight: 800, color: '#ffffff', textShadow: '0 2px 6px rgba(0,0,0,0.4)' }}>
            {renderTeamLabel(champion)}
          </div>
        </div>
      )}

      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            <Trophy size={18} color="var(--primary)" /> Bảng Xếp Hạng Vòng bảng
          </h3>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Ưu tiên: Điểm → Hiệu số (+/-) → Điểm ghi (PF)
          </span>
        </div>

        {groups.length === 0 ? (
          <div className="empty-state">Chưa có dữ liệu bảng đấu.</div>
        ) : (
          groups.map((g) => (
            <div key={g} style={{ marginBottom: 20 }}>
              <h4 style={{ marginBottom: 10, fontSize: '0.95rem', color: 'var(--primary)' }}>
                Bảng {g} (Top 2 vào Knockout)
              </h4>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Cặp đấu</th>
                      <th>Trận</th>
                      <th>Thắng</th>
                      <th>Thua</th>
                      <th>PF</th>
                      <th>PA</th>
                      <th>Hiệu số</th>
                      <th>Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings[g].map((row, idx) => (
                      <tr key={row.team.id} className={idx < 2 ? 'qualify-row' : ''}>
                        <td className="mono">{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{renderTeamLabel(row.team)}</td>
                        <td className="mono">{row.played}</td>
                        <td className="mono">{row.won}</td>
                        <td className="mono">{row.lost}</td>
                        <td className="mono">{row.pf}</td>
                        <td className="mono">{row.pa}</td>
                        <td className="mono">
                          {row.diff > 0 ? `+${row.diff}` : row.diff}
                        </td>
                        <td className="mono" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                          {row.pts}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            <GitBranch size={18} color="var(--primary)" /> Nhánh đấu Knockout
          </h3>
          {isAdmin && groups.length > 0 && (
            <button className="btn btn-primary btn-sm" onClick={handleGenerateKnockout}>
              Tạo / Cập nhật nhánh Knockout từ BXH
            </button>
          )}
        </div>

        {koMatches.length === 0 ? (
          <div className="empty-state">
            Nhánh Knockout sẽ được mở sau khi hoàn thành Vòng bảng.
          </div>
        ) : (
          <div className="bracket-grid">
            {koMatches.map((m) => {
              const t1 = m.team1Id ? teamMap[m.team1Id] : null;
              const t2 = m.team2Id ? teamMap[m.team2Id] : null;
              return (
                <div className="match-card" key={m.id}>
                  <div className="match-meta">
                    <span style={{ fontWeight: 700, color: 'var(--text)' }}>{m.round}</span>
                    <span className="mono">
                      {m.time} · {m.court}
                    </span>
                  </div>

                  <div className={`match-team-row ${m.status === 'done' && m.winnerId === m.team1Id ? 'winner' : ''}`}>
                    {renderTeamLabel(t1)}
                    {isAdmin && t1 && t2 ? (
                      <input
                        type="number"
                        min={0}
                        className="score-input"
                        value={m.score1}
                        onChange={(e) => handleKoScore(m, 'score1', e.target.value)}
                      />
                    ) : (
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {m.score1}
                      </span>
                    )}
                  </div>

                  <div className={`match-team-row ${m.status === 'done' && m.winnerId === m.team2Id ? 'winner' : ''}`}>
                    {renderTeamLabel(t2)}
                    {isAdmin && t1 && t2 ? (
                      <input
                        type="number"
                        min={0}
                        className="score-input"
                        value={m.score2}
                        onChange={(e) => handleKoScore(m, 'score2', e.target.value)}
                      />
                    ) : (
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {m.score2}
                      </span>
                    )}
                  </div>

                  {isAdmin && t1 && t2 && (
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%', marginTop: 8 }}
                      onClick={() => handleFinalizeKo(m)}
                    >
                      <CheckCircle2 size={14} /> Chốt kết quả & Đẩy nhánh
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
