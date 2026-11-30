import api from './api.js';

const data = (res) => res.data.data;

export const getPublicListing = async (propertyId) => data(await api.get(`/public/properties/${propertyId}`)).property;
export const submitPublicEnquiry = async (propertyId, body) => data(await api.post(`/public/properties/${propertyId}/enquiries`, body));
export const sendContactMessage = async (body) => data(await api.post('/public/contact', body));
