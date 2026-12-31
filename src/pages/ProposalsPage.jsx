import { useCallback, useEffect, useState } from 'react';
import {
  cancelProposal,
  createProposal,
  fetchMyProposals,
} from '../api/proposalService';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import { extractErrorMessage, extractFieldErrors } from '../utils/errors';

const MEDIA_TYPES = ['Anime', 'Manga', 'Drama', 'Light Novel'];

const INITIAL_FORM = {
  title: '',
  type: 'Anime',
  reason: '',
};

function formatDate(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export default function ProposalsPage() {
  const [proposals, setProposals] = useState([]);
  const [quota, setQuota] = useState({ max: 3, used: 0, remaining: 3 });
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancelingId, setCancelingId] = useState(null);

  const loadProposals = useCallback(async () => {
    setIsLoading(true);
    try {
      const { items, quota: nextQuota } = await fetchMyProposals();
      setProposals(items);
      setQuota(nextQuota);
    } catch (error) {
      setFeedback({ type: 'error', text: extractErrorMessage(error) });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProposals();
  }, [loadProposals]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validateClient = () => {
    const errors = {};
    const trimmedTitle = form.title.trim();
    const trimmedReason = form.reason.trim();

    if (!trimmedTitle) {
      errors.title = 'Judul usulan wajib diisi dan tidak boleh hanya spasi.';
    } else if (trimmedTitle.length > 100) {
      errors.title = 'Judul usulan maksimal 100 karakter.';
    }

    if (!MEDIA_TYPES.includes(form.type)) {
      errors.type = 'Jenis media tidak valid.';
    }

    if (!trimmedReason) {
      errors.reason = 'Alasan usulan wajib diisi dan tidak boleh hanya spasi.';
    } else if (trimmedReason.length > 200) {
      errors.reason = 'Alasan usulan maksimal 200 karakter.';
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (quota.remaining <= 0) {
      setFeedback({
        type: 'warning',
        text: 'Kuota usulan Anda sudah penuh (maksimal 3 usulan). Batalkan salah satu usulan terlebih dahulu.',
      });
      return;
    }

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const result = await createProposal({
        title: form.title.trim(),
        type: form.type,
        reason: form.reason.trim(),
      });

      setProposals((prev) => [result.item, ...prev]);
      if (result.quota) {
        setQuota(result.quota);
      } else {
        setQuota((prev) => ({
          ...prev,
          used: prev.used + 1,
          remaining: Math.max(0, prev.remaining - 1),
        }));
      }
      setForm(INITIAL_FORM);
      setFeedback({ type: 'success', text: result.message });
    } catch (error) {
      const serverErrors = extractFieldErrors(error);
      if (Object.keys(serverErrors).length > 0) {
        setFieldErrors(serverErrors);
      }
      setFeedback({ type: 'error', text: extractErrorMessage(error) });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (proposal) => {
    setFeedback(null);
    setCancelingId(proposal.id);

    try {
      const result = await cancelProposal(proposal.id);
      setProposals((prev) => prev.filter((item) => item.id !== proposal.id));
      if (result.quota) {
        setQuota(result.quota);
      } else {
        setQuota((prev) => ({
          ...prev,
          used: Math.max(0, prev.used - 1),
          remaining: Math.min(prev.max, prev.remaining + 1),
        }));
      }
      setFeedback({ type: 'success', text: result.message });
    } catch (error) {
      setFeedback({ type: 'error', text: extractErrorMessage(error) });
    } finally {
      setCancelingId(null);
    }
  };

  const isQuotaFull = quota.remaining <= 0;

  return (
    <main id="konten" className="section">
      <div className="container" style={{ paddingTop: '4.5rem' }}>
        <div className="section__head">
          <p className="eyebrow">Usulan Komunitas</p>
          <h1>Usulkan Media Baru</h1>
          <p className="section__lede">
            Kirimkan usulan judul anime, manga, drama, atau light novel yang belum tersedia di
            katalog FlipPlay. Setiap pengguna memiliki maksimal {quota.max} kuota usulan aktif.
          </p>
        </div>

        <AlertBanner
          type={feedback?.type}
          message={feedback?.text}
          onClose={() => setFeedback(null)}
        />

        <div className="studio-layout">
          <section className="studio-card" aria-labelledby="proposal-form-title">
            <h2 id="proposal-form-title">Form Usulan Media</h2>

            <div className={`proposal-quota${isQuotaFull ? ' is-full' : ''}`}>
              <div>
                <span className="proposal-quota__label">Sisa Kuota Usulan</span>
                <strong className="proposal-quota__value">
                  {quota.remaining} / {quota.max} tersedia
                </strong>
              </div>
              <span className="proposal-quota__meta">Terpakai: {quota.used}</span>
            </div>

            {isQuotaFull && (
              <AlertBanner
                type="warning"
                message="Kuota usulan Anda penuh (3/3). Batalkan salah satu usulan di sebelah kanan untuk membuka kuota baru."
              />
            )}

            <form className="form-stack" onSubmit={handleSubmit} noValidate>
              <label className="field">
                <span>Judul Media *</span>
                <input
                  type="text"
                  name="title"
                  maxLength={100}
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Contoh: Frieren: Beyond Journey's End"
                  disabled={isQuotaFull || isSubmitting}
                  required
                />
                <span className="field-hint">{form.title.trim().length}/100 karakter</span>
                {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
              </label>

              <label className="field">
                <span>Jenis Media *</span>
                <select
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  disabled={isQuotaFull || isSubmitting}
                  required
                >
                  {MEDIA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {fieldErrors.type && <span className="field-error">{fieldErrors.type}</span>}
              </label>

              <label className="field">
                <span>Alasan Usulan *</span>
                <textarea
                  name="reason"
                  className="studio-textarea"
                  maxLength={200}
                  value={form.reason}
                  onChange={handleChange}
                  placeholder="Jelaskan singkat mengapa media ini layak masuk katalog..."
                  disabled={isQuotaFull || isSubmitting}
                  required
                />
                <span className="field-hint">{form.reason.trim().length}/200 karakter</span>
                {fieldErrors.reason && <span className="field-error">{fieldErrors.reason}</span>}
              </label>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn--brass"
                  disabled={isQuotaFull || isSubmitting}
                >
                  {isSubmitting ? 'Mengirim...' : 'Kirim Usulan'}
                </button>
              </div>
            </form>
          </section>

          <section className="studio-card" aria-labelledby="proposal-list-title">
            <h2 id="proposal-list-title">Daftar Usulan Saya ({proposals.length})</h2>

            {isLoading ? (
              <LoadingSpinner label="Memuat daftar usulan..." />
            ) : proposals.length === 0 ? (
              <p className="section__lede">
                Anda belum mengirimkan usulan media apa pun. Gunakan formulir di samping untuk
                mengirim usulan pertama Anda.
              </p>
            ) : (
              <div className="studio-list">
                {proposals.map((item) => (
                  <article key={item.id} className="proposal-item">
                    <div className="proposal-item__body">
                      <div className="proposal-item__head">
                        <h3 className="proposal-item__title">{item.title}</h3>
                        <span className="proposal-item__type">{item.type}</span>
                      </div>
                      <p className="proposal-item__reason">{item.reason}</p>
                      {item.created_at && (
                        <p className="proposal-item__date">
                          Dikirim: {formatDate(item.created_at)}
                        </p>
                      )}
                    </div>
                    <div className="proposal-item__actions">
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        disabled={cancelingId === item.id}
                        onClick={() => handleCancel(item)}
                      >
                        {cancelingId === item.id ? 'Membatalkan...' : 'Batalkan Usulan'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
