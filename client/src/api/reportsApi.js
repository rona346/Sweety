import { apiRequest } from './client';

export function getSummaryReport(date) {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return apiRequest(`/reports/summary${query}`, {
    method: 'GET',
  });
}
