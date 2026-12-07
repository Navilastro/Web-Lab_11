import { request } from './request.js';

export function getBooks(filters = {}) {
  const params = new URLSearchParams();
  if (filters.genre) params.set('genre', filters.genre);
  if (filters.status) params.set('status', filters.status);
  if (filters.tag) params.set('tag', filters.tag);
  if (filters.search) params.set('search', filters.search);
  const query = params.toString();
  return request(query ? `/api/books?${query}` : '/api/books');
}

export function getBook(id) {
  return request(`/api/books/${id}`);
}

export function createBook(bookData) {
  return request('/api/books', {
    method: 'POST',
    body: bookData,
  });
}

export function updateBook(id, bookData) {
  return request(`/api/books/${id}`, {
    method: 'PUT',
    body: bookData,
  });
}

export function patchBook(id, partialData) {
  return request(`/api/books/${id}`, {
    method: 'PATCH',
    body: partialData,
  });
}

export function deleteBook(id) {
  return request(`/api/books/${id}`, {
    method: 'DELETE',
  });
}

export function getStats() {
  return request('/api/stats');
}
