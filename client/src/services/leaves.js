import api from './api.js';

const data = (res) => res.data.data;

export const createLeave = async (body) => data(await api.post('/leaves', body)).leave;
export const listMyLeaves = async () => data(await api.get('/leaves/mine', { params: { limit: 50 } }));
export const cancelLeave = async (id) => data(await api.post(`/leaves/${id}/cancel`)).leave;

export const listLeaves = async (params = {}) => data(await api.get('/leaves', { params: { limit: 100, ...params } }));
export const decideLeave = async (id, decision, note) => data(await api.post(`/leaves/${id}/decision`, { decision, ...(note && { note }) })).leave;
export const markLeaveOut = async (id) => data(await api.post(`/leaves/${id}/out`)).leave;
export const markLeaveIn = async (id) => data(await api.post(`/leaves/${id}/in`)).leave;

export const getApproval = async (token) => data(await api.get(`/leaves/approval/${token}`)).leave;
export const decideApproval = async (token, decision, note) => data(await api.post(`/leaves/approval/${token}`, { decision, ...(note && { note }) })).leave;
