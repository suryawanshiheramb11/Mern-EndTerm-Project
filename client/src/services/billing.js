import api from './api.js';

const data = (res) => res.data.data;

export const getPlan = async () => data(await api.get('/billing'));
export const createPlanOrder = async (months) => data(await api.post('/billing/order', { months })).order;
export const verifyPlanPayment = async (response) => data(await api.post('/billing/verify', response)).plan;
