import api from './api.js';

const data = (res) => res.data.data;

export const getPlatformOverview = async () => data(await api.get('/admin/platform/overview'));
export const listPlatformOwners = async (q = '') => data(await api.get('/admin/platform/owners', { params: q ? { q } : {} })).items;
export const setOwnerStatus = async (id, status) => data(await api.patch(`/admin/platform/owners/${id}`, { status }));
export const extendOwner = async (id, days) => data(await api.post(`/admin/platform/owners/${id}/extend`, { days })).plan;

export const listContactMessages = async () => data(await api.get('/admin/platform/messages')).items;
export const markMessageHandled = async (id, handled) => data(await api.patch(`/admin/platform/messages/${id}`, { handled }));
