import { useEffect, useState } from 'react';
import {
  Calendar,
  MapPin,
  Users,
  Trophy,
  Lock,
  Unlock,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
} from 'lucide-react';

const DATE_OPTIONS = [
  { id: '2027-01-09', label: 'Thứ Bảy, 09/01/2027', iso: '2027-01-09T13:30:00+07:00' },
  { id: '2027-01-16', label: 'Thứ Bảy, 16/01/2027', iso: '2027-01-16T13:30:00+07:00' },
];

function getCountdown(targetIso) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { days, hours, mins, secs };
}

export default function OverviewTab({
  config,
  dateVotes = {},
  players,
  teams,
  matches,
  isAdmin,
  onNavigate,
  onOpenFund,
  onUpdateConfig,
  onVoteDate,
  onRemoveVote,
}) {
  const [cd, setCd] = useState(() => getCountdown(config.date));
  const [voterName, setVoterName] = useState('');
  const [voting, setVoting] = useState(false);
  const [voteMsg, setVoteMsg] = useState('');
  const [voteError, setVoteError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setCd(getCountdown(config.date)), 1000);
    return () => clearInterval(timer);
  }, [config.date]);

  const groupMatches = matches.filter((m) => m.stage === 'group');
  const doneMatches = groupMatches.filter((m) => m.status === 'done');
  const galaCount = players.filter((p) => p.joinGala).length;

  const activeDateOption = (config.date || '').startsWith('2027-01-16')
    ? DATE_OPTIONS[1]
    : DATE_OPTIONS[0];

  const allVotes = Object.values(dateVotes || {}).filter((v) => v && v.dateOption);
  const totalVotes = allVotes.length;

  const handleVote = async (dateOption) => {
    const name = voterName.trim();
    if (!name) {
      setVoteError('Vui lòng nhập tên của bạn trước khi chọn ngày.');
      return;
    }
    setVoting(true);
    setVoteError('');
    setVoteMsg('');
    try {
      await onVoteDate({ name, dateOption });
      const label = dateOption === '2027-01-16' ? '16/01/2027' : '09/01/2027';
      setVoteMsg(`Đã ghi nhận bình chọn của ${name}: ${label} (có thể bấm ngày khác để đổi ý).`);
      setTimeout(() => setVoteMsg(''), 4000);
    } catch (err) {
      setVoteError(err.message || 'Không thể lưu bình chọn, vui lòng thử lại.');
    } finally {
      setVoting(false);
    }
  };

  return (
    <div>
      <section
        className="hero-card"
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: '#0D4B2E',
          minHeight: 300,
        }}
      >
        <img
          src="/images/hero-banner.webp"
          alt="Minh họa Giải Pickleball Nội Bộ Tân Niên 2027"
          loading="eager"
          fetchPriority="high"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'right 18%',
            zIndex: 0,
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(95deg, rgba(13, 75, 46, 0.96) 0%, rgba(13, 75, 46, 0.78) 46%, rgba(13, 75, 46, 0.12) 100%)',
            zIndex: 1,
          }}
        />
        <div style={{ position: 'relative', zIndex: 2 }}>
          <h2>Giải Pickleball Nội Bộ Tân Niên 2027</h2>
          <p>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 16 }}>
              <Calendar size={16} /> {activeDateOption.label} · Buổi chiều (Gala 18:00)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={16} /> {config.venue}
            </span>
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              id="hero-register-btn"
              className="btn btn-white"
              onClick={() => onNavigate('register')}
            >
              {config.registrationOpen ? 'Đăng ký thi đấu ngay' : 'Xem danh sách VĐV'}
              <ArrowRight size={16} />
            </button>
            <button
              className="btn"
              style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}
              onClick={() => onNavigate('schedule')}
            >
              Xem lịch & Tỉ số trực tiếp
            </button>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.9, marginBottom: 8 }}>
            Đếm ngược tới giờ khai cuộc
          </div>
          <div className="countdown-grid">
            <div className="countdown-box">
              <div className="countdown-val">{String(cd.days).padStart(2, '0')}</div>
              <div className="countdown-lbl">Ngày</div>
            </div>
            <div className="countdown-box">
              <div className="countdown-val">{String(cd.hours).padStart(2, '0')}</div>
              <div className="countdown-lbl">Giờ</div>
            </div>
            <div className="countdown-box">
              <div className="countdown-val">{String(cd.mins).padStart(2, '0')}</div>
              <div className="countdown-lbl">Phút</div>
            </div>
            <div className="countdown-box">
              <div className="countdown-val">{String(cd.secs).padStart(2, '0')}</div>
              <div className="countdown-lbl">Giây</div>
            </div>
          </div>
        </div>
      </section>

      <section className="panel" id="date-poll-section" style={{ borderColor: 'var(--primary)' }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <h3 className="panel-title">
            <CalendarCheck size={18} color="var(--primary)" /> Đã chốt ngày tổ chức chính thức: Thứ Bảy, 09/01/2027
          </h3>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="badge badge-done">Đã chốt</span>
            {onOpenFund && (
              <button
                id="open-fund-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenFund}
              >
                💰 Minh bạch quỹ
              </button>
            )}
          </div>
        </div>
        <p style={{ marginTop: 8, marginBottom: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Check-in từ <strong className="mono" style={{ color: 'var(--text)' }}>13:30</strong> · Tiệc Gala Dinner Tân Niên bắt đầu lúc <strong className="mono" style={{ color: 'var(--text)' }}>18:00</strong>. Hạn chốt danh sách VĐV dự kiến: <strong className="mono" style={{ color: 'var(--text)' }}>07/01/2027</strong>.
        </p>
      </section>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">VĐV đã ghi danh</div>
          <div className="kpi-value">{players.length}</div>
          <div className="kpi-note">{galaCount} người dự Gala Dinner</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Cặp đấu đã bốc thăm</div>
          <div className="kpi-value">{teams.length}</div>
          <div className="kpi-note">Chia thành {config.groupCount} bảng</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Tiến độ vòng bảng</div>
          <div className="kpi-value">
            {doneMatches.length}/{groupMatches.length}
          </div>
          <div className="kpi-note">Trên {config.courtCount} sân song song</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Cổng đăng ký</div>
          <div className="kpi-value" style={{ fontSize: '1.15rem', marginTop: 6 }}>
            {config.registrationOpen ? (
              <span className="badge badge-done">Đang mở đăng ký</span>
            ) : (
              <span className="badge badge-live">Đã chốt sổ</span>
            )}
          </div>
          <div className="kpi-note">Chốt ngày theo bình chọn</div>
        </div>
      </section>

      {isAdmin && (
        <section className="panel">
          <div className="panel-header">
            <h3 className="panel-title">
              <Trophy size={18} color="var(--primary)" /> Điều khiển nhanh (Ban Tổ Chức)
            </h3>
            <button
              className={`btn ${config.registrationOpen ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => onUpdateConfig({ registrationOpen: !config.registrationOpen })}
            >
              {config.registrationOpen ? (
                <>
                  <Lock size={15} /> Đóng cổng đăng ký (Chốt sổ)
                </>
              ) : (
                <>
                  <Unlock size={15} /> Mở lại cổng đăng ký
                </>
              )}
            </button>
          </div>
          <div className="form-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            <div className="form-group">
              <label>Địa điểm thi đấu</label>
              <input
                type="text"
                value={config.venue}
                onChange={(e) => onUpdateConfig({ venue: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Số sân thi đấu</label>
              <select
                value={config.courtCount}
                onChange={(e) => onUpdateConfig({ courtCount: Number(e.target.value) })}
              >
                <option value={2}>2 sân</option>
                <option value={3}>3 sân</option>
                <option value={4}>4 sân</option>
                <option value={6}>6 sân</option>
              </select>
            </div>
            <div className="form-group">
              <label>Điểm thắng Vòng bảng</label>
              <select
                value={config.pointsToWinGroup}
                onChange={(e) => onUpdateConfig({ pointsToWinGroup: Number(e.target.value) })}
              >
                <option value={11}>Chạm 11 điểm</option>
                <option value={15}>Chạm 15 điểm</option>
              </select>
            </div>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">
            <Users size={18} color="var(--primary)" /> Lộ trình giải đấu ({activeDateOption.label})
          </h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Khung giờ</th>
                <th>Hoạt động</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="mono">13:30 – 14:00</td>
                <td>Check-in, nhận nước &amp; khởi động</td>
                <td>Chụp ảnh tập thể toàn công ty tại Backdrop</td>
              </tr>
              <tr>
                <td className="mono">14:00 – 16:30</td>
                <td>Thi đấu Vòng bảng (Round-Robin)</td>
                <td>Chạm {config.pointsToWinGroup} điểm, thắng 2đ / thua 0đ</td>
              </tr>
              <tr>
                <td className="mono">16:45 – 17:45</td>
                <td>Vòng Knockout &amp; Trao giải</td>
                <td>Top 2 mỗi bảng đi tiếp, chạm {config.pointsToWinKnockout} điểm</td>
              </tr>
              <tr>
                <td className="mono">18:00 – 21:00</td>
                <td><strong>Tiệc Gala Dinner Tân Niên 2027</strong></td>
                <td>Bắt đầu lúc 18:00 · Giao lưu &amp; trao giải phụ</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
