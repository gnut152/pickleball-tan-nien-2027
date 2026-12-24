import { useState } from 'react';
import { Calendar, CheckCircle2, PlayCircle } from 'lucide-react';

export default function ScheduleTab({ teams, matches, isAdmin, onUpdateMatch }) {
  const [groupFilter, setGroupFilter] = useState('ALL');

  const teamMap = {};
  teams.forEach((t) => {
    if (t.id) teamMap[t.id] = t;
    if (t.teamCode) teamMap[t.teamCode] = t;
  });

  const groupMatches = matches.filter((m) => m.stage === 'group');
  const groups = [...new Set(groupMatches.map((m) => m.group))].sort();
  const visible = groupMatches.filter((m) => groupFilter === 'ALL' || m.group === groupFilter);

  const renderTeamLabel = (t) => {
    if (!t) return 'TBD';
    const code = t.teamCode || t.id;
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {code && <span className="badge badge-b mono">{code}</span>}
        <span>{t.name}</span>
      </span>
    );
  };

  const handleScoreChange = (match, field, val) => {
    const num = Math.max(0, Number(val) || 0);
    const s1 = field === 'score1' ? num : Number(match.score1) || 0;
    const s2 = field === 'score2' ? num : Number(match.score2) || 0;
    const winnerId = s1 > s2 ? match.team1Id : s2 > s1 ? match.team2Id : null;
    onUpdateMatch(match.id, {
      [field]: num,
      winnerId,
      status: match.status === 'pending' ? 'live' : match.status,
    });
  };

  const handleToggleStatus = (match, status) => {
    const s1 = Number(match.score1) || 0;
    const s2 = Number(match.score2) || 0;
    const winnerId = s1 > s2 ? match.team1Id : s2 > s1 ? match.team2Id : null;
    onUpdateMatch(match.id, { status, winnerId });
  };

  return (
    <div>
      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            <Calendar size={18} color="var(--primary)" /> Lịch thi đấu & Tỉ số Vòng bảng ({groupMatches.length} trận)
          </h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`btn btn-sm ${groupFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setGroupFilter('ALL')}
            >
              Tất cả
            </button>
            {groups.map((g) => (
              <button
                key={g}
                className={`btn btn-sm ${groupFilter === g ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setGroupFilter(g)}
              >
                Bảng {g}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state" style={{ background: '#EFF3F0', borderRadius: 12, padding: '28px 16px' }}>
            <img
              src="/images/schedule-empty.webp"
              alt="Chưa có lịch thi đấu vòng bảng"
              loading="lazy"
              style={{
                width: 180,
                height: 180,
                objectFit: 'contain',
                margin: '0 auto 12px',
                display: 'block',
                borderRadius: 12,
              }}
            />
            <p>Chưa có lịch thi đấu vòng bảng. Hãy vào mục Bốc thăm để chia cặp và sinh lịch.</p>
          </div>
        ) : (
          <div className="match-grid">
            {visible.map((m) => {
              const t1 = teamMap[m.team1Id];
              const t2 = teamMap[m.team2Id];
              return (
                <div className="match-card" key={m.id}>
                  <div className="match-meta">
                    <span className="mono">
                      {m.time} · {m.court} · Bảng {m.group}
                    </span>
                    <span className={`badge badge-${m.status}`}>
                      {m.status === 'done'
                        ? 'Hoàn tất'
                        : m.status === 'live'
                        ? 'Đang đấu'
                        : 'Chưa đấu'}
                    </span>
                  </div>

                  <div className={`match-team-row ${m.status === 'done' && m.winnerId === m.team1Id ? 'winner' : ''}`}>
                    {renderTeamLabel(t1)}
                    {isAdmin ? (
                      <input
                        type="number"
                        min={0}
                        className="score-input"
                        value={m.score1}
                        onChange={(e) => handleScoreChange(m, 'score1', e.target.value)}
                      />
                    ) : (
                      <span className="mono" style={{ fontWeight: 700, fontSize: '1rem' }}>
                        {m.score1}
                      </span>
                    )}
                  </div>

                  <div className={`match-team-row ${m.status === 'done' && m.winnerId === m.team2Id ? 'winner' : ''}`}>
                    {renderTeamLabel(t2)}
                    {isAdmin ? (
                      <input
                        type="number"
                        min={0}
                        className="score-input"
                        value={m.score2}
                        onChange={(e) => handleScoreChange(m, 'score2', e.target.value)}
                      />
                    ) : (
                      <span className="mono" style={{ fontWeight: 700, fontSize: '1rem' }}>
                        {m.score2}
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => handleToggleStatus(m, 'live')}
                      >
                        <PlayCircle size={14} /> Đang đấu
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => handleToggleStatus(m, 'done')}
                      >
                        <CheckCircle2 size={14} /> Chốt tỉ số
                      </button>
                    </div>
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
