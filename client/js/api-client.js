/**
 * Cliente de API
 * Maneja las llamadas al backend
 */

const API = {
  baseURL: '/api',
  
  /**
   * Obtiene el token de autenticación
   */
  getToken() {
    return localStorage.getItem('token');
  },

  /**
   * Guarda el token de autenticación
   */
  setToken(token) {
    localStorage.setItem('token', token);
  },

  /**
   * Elimina el token de autenticación
   */
  removeToken() {
    localStorage.removeItem('token');
  },

  /**
   * Obtiene el usuario actual
   */
  getCurrentUser() {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  /**
   * Guarda el usuario actual
   */
  setCurrentUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
  },

  /**
   * Elimina el usuario actual
   */
  removeCurrentUser() {
    localStorage.removeItem('user');
  },

  /**
   * Realiza una petición HTTP
   */
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const token = this.getToken();

    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Error en la petición');
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },

  /**
   * AUTH
   */
  async register(userData) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  },

  async login(credentials) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });

    if (data.success) {
      this.setToken(data.token);
      this.setCurrentUser(data.user);
    }

    return data;
  },

  async logout() {
    this.removeToken();
    this.removeCurrentUser();
  },

  async getProfile() {
    return this.request('/auth/profile');
  },

  /**
   * ARTWORKS
   */
  async getAllArtworks() {
    return this.request('/artworks');
  },

  async getMyArtworks() {
    return this.request('/artworks/my');
  },

  async getArtworkById(id) {
    return this.request(`/artworks/${id}`);
  },

  async createArtwork(formData) {
    const token = this.getToken();
    
    const response = await fetch(`${this.baseURL}/artworks`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    return response.json();
  },

  async deleteArtwork(id) {
    return this.request(`/artworks/${id}`, {
      method: 'DELETE'
    });
  },

  /**
   * PURCHASES
   */
  async completePurchase(purchaseData) {
    return this.request('/purchase/complete', {
      method: 'POST',
      body: JSON.stringify(purchaseData)
    });
  },

  async getMyPurchases() {
    return this.request('/purchase/my');
  },

  async verifyCertificate(purchaseId) {
    return this.request(`/purchase/${purchaseId}/certificate`);
  },

  async downloadArtwork(purchaseId) {
    return this.request(`/purchase/${purchaseId}/download`);
  },

  /**
   * Verifica si el usuario está autenticado
   */
  isAuthenticated() {
    return !!this.getToken();
  },

  /**
   * Redirige al login si no está autenticado
   */
  requireAuth() {
    if (!this.isAuthenticated()) {
      window.location.href = '/login';
      return false;
    }
    return true;
  }
};