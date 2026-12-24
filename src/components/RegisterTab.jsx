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

  const drawStatus = btcConfig?.drawStatus || 'draft';
  const hasDrawPlan = btcConfig?.drawPlan && Object.keys(btcConfig.drawPlan).length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !form.name.trim()) return;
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

            <button
              id="reg-submit-btn"
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting}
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
