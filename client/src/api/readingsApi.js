import { apiRequest } from './client';

export function getReadings(date) {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return apiRequest(`/readings${query}`, {
    method: 'GET',
  });
}

export function createReading(data) {
  return apiRequest('/readings', {
    method: 'POST',
    body: data,
  });
}

export function updateReading(id, data) {
  return apiRequest(`/readings/${id}`, {
    method: 'PUT',
    body: data,
  });
}

export function deleteReading(id) {
  return apiRequest(`/readings/${id}`, {
    method: 'DELETE',
  });
}
