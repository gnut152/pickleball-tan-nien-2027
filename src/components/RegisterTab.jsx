import { useState } from 'react';
import { UserPlus, Trash2, Search, Sparkles } from 'lucide-react';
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

export default function RegisterTab({
  config,
  btcConfig,
  players,
  isAdmin,
  onAddPlayer,
  onRemovePlayer,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [agreedRules, setAgreedRules] = useState(false);

  const drawStatus = btcConfig?.drawStatus || 'draft';
  const hasDrawPlan = btcConfig?.drawPlan && Object.keys(btcConfig.drawPlan).length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !form.name.trim()) return;
    if (!agreedRules) {
      setErrorMsg('Vui lòng tick đồng ý với Điều lệ giải trước khi đăng ký.');
      return;
    }
    if (isAdmin && drawStatus === 'open') {
      if (!window.confirm('Cổng tự bốc thăm đang MỞ. Thêm VĐV lúc này sẽ làm lệch danh sách bốc thăm. Tiếp tục?')) {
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
      if (!window.confirm('Cổng tự bốc thăm đang MỞ. Xóa VĐV lúc này có thể làm hỏng kết quả bốc thăm. Tiếp tục?')) {
        return;
      }
    }
    await onRemovePlayer(playerId);
  };

  const handleSeedSample = async () => {
    if (!window.confirm('Thêm 16 VĐV mẫu vào danh sách để test bốc thăm?')) return;
    for (const p of SAMPLE_PLAYERS) {
      try {
        await onAddPlayer(p);
      } catch {
        // Bỏ qua nếu đã tồn tại
      }
    }
  };

  const filtered = players.filter((p) => {
    return (
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.dept || '').toLowerCase().includes(search.toLowerCase())
    );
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
                <input
                  type="checkbox"
                  checked={true}
                  disabled={true}
                  readOnly
                />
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
              <div style={{ fontWeight: 800, color: 'var(--primary)', marginBottom: 8, fontSize: '0.9rem' }}>
                📜 Điều lệ giải (Mục đích vui vẻ &amp; gắn kết)
              </div>
              <ol style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6, color: 'var(--text)' }}>
                <li>
                  <strong>Tinh thần số 1:</strong> Vui vẻ – An toàn – Giao lưu là chính. Cúp chỉ là phụ, <strong>Gala Dinner 18:00</strong> mới là &ldquo;chung kết&rdquo; thật sự!
                </li>
                <li>
                  <strong>Trang phục &amp; Dụng cụ:</strong> Đồ thể thao thoải mái, giày thể thao bám sân. BTC có bóng &amp; vợt dự phòng cho ai chưa có.
                </li>
                <li>
                  <strong>Bốc thăm công bằng:</strong> Ghép cặp theo kết quả bốc thăm, đã bốc là vui vẻ chơi hết mình cùng đồng đội.
                </li>
                <li>
                  <strong>Đúng giờ:</strong> Check-in đúng giờ buổi chiều; đến trễ quá <strong>10 phút</strong> coi như &ldquo;nhường điểm lấy vía&rdquo; cho đội bạn.
                </li>
                <li>
                  <strong>Fair-play &amp; An toàn:</strong> Tự giác gọi bóng, tình huống chưa rõ thì đánh lại (Let). Mệt hoặc chấn thương thì báo nghỉ ngay, sức khỏe là trên hết.
                </li>
                <li>
                  <strong>Gala Dinner bắt buộc:</strong> Đã ra sân là có mặt ăn mừng lúc <strong>18:00</strong> (được phép &ldquo;hòa giải&rdquo; mọi pha bỏ bóng trên sân tại bàn tiệc!).
                </li>
              </ol>
            </div>
          </form>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Danh sách VĐV ({players.length})</h3>
          {isAdmin && players.length === 0 && (
            <button className="btn btn-secondary btn-sm" onClick={handleSeedSample}>
              <Sparkles size={14} /> Nạp 16 VĐV mẫu
            </button>
          )}
        </div>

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
                  {isAdmin && <th></th>}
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
                        <button
                          className="btn btn-danger btn-sm"
                          title="Xóa VĐV"
                          onClick={() => handleDeletePlayer(p.id)}
                        >
                          <Trash2 size={14} />
                        </button>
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
  );
}
