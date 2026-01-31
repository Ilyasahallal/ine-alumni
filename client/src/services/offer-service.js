import axios from "axios";
import authHeader from "./auth-header";

const API_BASE = import.meta.env.VITE_API_URL + "/offers";

export const getAllOffers = async () => {
  const response = await axios.get(API_BASE, { headers: authHeader() });
  return response.data;
};

export const createOffer = async (offerData) => {
  const response = await axios.post(API_BASE, offerData, { headers: authHeader() });
  return response.data;
};

export const updateOffer = async (id, offerData) => {
  const response = await axios.put(`${API_BASE}/${id}`, offerData, { headers: authHeader() });
  return response.data;
};

export const deleteOffer = async (id) => {
  const response = await axios.delete(`${API_BASE}/${id}`, { headers: authHeader() });
  return response.data;
};

export const toggleOfferVisibility = async (id) => {
  const response = await axios.patch(`${API_BASE}/${id}/visibility`, {}, { headers: authHeader() });
  return response.data;
};

export const getOffersByType = async (type) => {
  const response = await axios.get(`${API_BASE}/type/${type}`, { headers: authHeader() });
  return response.data;
};

export const getOffersByCompany = async (company) => {
  const response = await axios.get(`${API_BASE}/company/${company}`, { headers: authHeader() });
  return response.data;
};

export const getOffersByLocation = async (location) => {
  const response = await axios.get(`${API_BASE}/location/${location}`, { headers: authHeader() });
  return response.data;
};
