// Запити панелі керування. Кожен запит несе ключ із посилання /admin/<ключ>
// у заголовку X-Admin-Key — сервер перевіряє його і без нього нічого не змінює.

export function createAdminApi(key) {
  async function request(url, { method = 'GET', body } = {}) {
    const headers = { 'X-Admin-Key': key }
    let payload = body

    // FormData (з файлами) браузер оформлює сам, а звичайний об'єкт відправляємо як JSON
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
      payload = JSON.stringify(body)
    }

    const response = await fetch(url, { method, headers, body: payload })
    const data = response.status === 204 ? null : await response.json().catch(() => null)

    if (!response.ok) {
      const error = new Error(data?.error ?? `Помилка ${response.status}`)
      error.status = response.status
      throw error
    }
    return data
  }

  return {
    check: () => request('/api/admin/check'),

    getCar: (id) => request(`/api/admin/cars/${id}`),
    createCar: (formData) => request('/api/admin/cars', { method: 'POST', body: formData }),
    updateCar: (id, formData) => request(`/api/admin/cars/${id}`, { method: 'PUT', body: formData }),
    deleteCar: (id) => request(`/api/admin/cars/${id}`, { method: 'DELETE' }),

    getBrands: () => request('/api/admin/brands'),
    createBrand: (name) => request('/api/admin/brands', { method: 'POST', body: { name } }),
    renameBrand: (id, name) => request(`/api/admin/brands/${id}`, { method: 'PATCH', body: { name } }),
    deleteBrand: (id) => request(`/api/admin/brands/${id}`, { method: 'DELETE' }),

    createModel: (brandId, name) => request('/api/admin/models', { method: 'POST', body: { brandId, name } }),
    renameModel: (id, name) => request(`/api/admin/models/${id}`, { method: 'PATCH', body: { name } }),
    deleteModel: (id) => request(`/api/admin/models/${id}`, { method: 'DELETE' }),
  }
}
