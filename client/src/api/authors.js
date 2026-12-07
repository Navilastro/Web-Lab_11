import { request } from './request.js';

export function getAuthors() {
  return request('/api/authors');
}

export function getAuthor(id) {
  return request(`/api/authors/${id}`);
}

export function createAuthor(authorData) {
  return request('/api/authors', {
    method: 'POST',
    body: authorData,
  });
}

export function updateAuthor(id, authorData) {
  return request(`/api/authors/${id}`, {
    method: 'PATCH',
    body: authorData,
  });
}

export function deleteAuthor(id) {
  return request(`/api/authors/${id}`, {
    method: 'DELETE',
  });
}
