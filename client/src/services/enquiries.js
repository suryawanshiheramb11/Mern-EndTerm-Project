import api from './api.js';

const data = (res) => res.data.data;
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v));

export const listEnquiries = async (filters = {}) => data(await api.get('/enquiries', { params: { limit: 100, ...clean(filters) } }));
export const addEnquiry = async (body) => data(await api.post('/enquiries', body));
export const updateEnquiry = async (id, body) => data(await api.patch(`/enquiries/${id}`, body)).enquiry;
export const convertEnquiry = async (id, body = {}) => data(await api.post(`/enquiries/${id}/convert`, body));
