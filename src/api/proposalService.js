import api from './client';
import { unwrapItem, unwrapList } from './mediaService';

const DEFAULT_QUOTA = {
  max: 3,
  used: 0,
  remaining: 3,
};

export async function fetchMyProposals() {
  const { data } = await api.get('/proposals');
  return {
    items: unwrapList(data),
    quota: data?.quota || DEFAULT_QUOTA,
  };
}

export async function createProposal(payload) {
  const { data } = await api.post('/proposals', payload);
  return {
    item: unwrapItem(data),
    quota: data?.quota || null,
    message: data?.message || 'Usulan media berhasil dikirim.',
  };
}

export async function cancelProposal(id) {
  const { data } = await api.delete(`/proposals/${id}`);
  return {
    quota: data?.quota || null,
    message: data?.message || 'Usulan media berhasil dibatalkan.',
  };
}
