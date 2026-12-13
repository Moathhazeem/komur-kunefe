import { apiFetch, request, authClient } from './session';
import {
  Product,
  Order,
  Offer,
  Review,
  DeliveryInterest,
  StoreSettings,
  DashboardStats,

  PublicAiContextResponse,
} from '../types';

export const api = {
  getMyOrderCredentials(): Array<{ id: string; orderNumber: string; token: string }> {
    try { return JSON.parse(localStorage.getItem('komur_my_orders') || '[]'); } catch { return []; }
  },

  async getMyOrders(): Promise<Order[]> {
    if ((await authClient().auth.getSession()).data.session) {
      return (await request<{orders:Order[]}>('/api/my-orders')).orders;
    }
    const credentials = this.getMyOrderCredentials();
    const orders = await Promise.all(credentials.map(({ orderNumber, token }) => this.getOrder(orderNumber, token)));
    return orders.filter((order): order is Order => !!order);
  },

  // Products
  async getProducts(category?: string): Promise<Product[]> {
    const url = category && category !== 'all' ? `/api/products?category=${category}` : '/api/products';
    const res = await apiFetch(url);
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.products)) throw new Error('تعذّر تحميل المنيو');
    return data.products;
  },

  async createProduct(product: Partial<Product>): Promise<Product> {
    const res = await apiFetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.product;
  },

  async updateProduct(id: string, product: Partial<Product>): Promise<Product> {
    const res = await apiFetch(`/api/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.product;
  },

  async deleteProduct(id: string): Promise<boolean> {
    const res = await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return data.success;
  },

  // Orders
  async getOrders(status?: string, search?: string): Promise<Order[]> {
    let url = '/api/orders?';
    if (status && status !== 'all') url += `status=${status}&`;
    if (search) url += `search=${encodeURIComponent(search)}`;
    const res = await apiFetch(url);
    const data = await res.json();
    return data.orders || [];
  },

  async getOrder(id: string, trackingToken?: string): Promise<Order | null> {
    const identifier = id.trim();
    if (!identifier) return null;

    try {
      const headers: Record<string, string> = {};
      const credentials = this.getMyOrderCredentials();
      const ownCredential = trackingToken
        ? { token: trackingToken }
        : credentials.find((entry) => entry.id === identifier || entry.orderNumber.toUpperCase() === identifier.toUpperCase());
      if (ownCredential?.token) headers['X-Order-Tracking-Token'] = ownCredential.token;
      const res = await apiFetch(`/api/orders/${encodeURIComponent(identifier)}`, { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.order) return data.order;
      }
      return null;
    } catch { return null; }
  },

  async createOrder(order: any): Promise<Order> {
    const res = await apiFetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'ما زبط إنشاء الطلب');
    
    if (typeof window !== 'undefined') {
      try {
         if (data.trackingToken) {
         const stored = JSON.parse(localStorage.getItem('komur_my_order_ids') || '[]');
        if (!stored.includes(data.order.id)) {
          stored.unshift(data.order.id);
          localStorage.setItem('komur_my_order_ids', JSON.stringify(stored));
        }
        const ownedOrders = JSON.parse(localStorage.getItem('komur_my_orders') || '[]') as Array<{ id: string; orderNumber: string; token: string }>;
        ownedOrders.unshift({ id: data.order.id, orderNumber: data.order.orderNumber, token: data.trackingToken });
        localStorage.setItem('komur_my_orders', JSON.stringify(ownedOrders.slice(0, 50)));
         }
        const favorites = JSON.parse(localStorage.getItem('komur_favorite_products') || '{}') as Record<string, { name: string; category?: string; count: number }>;
        for (const item of data.order.items || []) {
          const current: { name: string; category?: string; count: number } = favorites[item.productId] || { name: item.name, count: 0 };
          current.name = item.name;
          current.category = item.category || current.category;
          current.count += item.quantity;
          favorites[item.productId] = current;
        }
        localStorage.setItem('komur_favorite_products', JSON.stringify(favorites));
        const categories = JSON.parse(localStorage.getItem('komur_favorite_categories') || '{}') as Record<string, number>;
        for (const item of data.order.items || []) if (item.category) categories[item.category] = (categories[item.category] || 0) + item.quantity;
        localStorage.setItem('komur_favorite_categories', JSON.stringify(categories));
      } catch {}
      window.dispatchEvent(new CustomEvent('komur_order_created', { detail: data.order }));
      window.dispatchEvent(new CustomEvent('komur_order_status_updated', { detail: data.order }));
    }
    return data.order;
  },

  async createManualOrder(order: {
    memberCode?:string;
    customerName: string;
    customerPhone: string;
    source: 'whatsapp' | 'instagram' | 'facebook';
    fulfillment: 'pickup' | 'delivery';
    deliveryAddress?: string;
    pickupTime: string;
    notes?: string;
    paymentStatus: 'paid' | 'pending';
    items: Array<{ productId: string; variantId: string; quantity: number }>;
  }): Promise<Order> {
    const res = await apiFetch('/api/orders/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'ما قدرنا نحفظ الطلب');
    return data.order;
  },

  async addOrder(order: any): Promise<Order> {
    return this.createOrder(order);
  },

  async updateOrderStatus(id: string, status: Order['status']): Promise<Order> {
    const res = await apiFetch(`/api/orders/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);

    if (typeof window !== 'undefined') {
      try {
      } catch {}
      window.dispatchEvent(new CustomEvent('komur_order_status_updated', { detail: data.order }));
    }
    return data.order;
  },

  subscribeToOrderUpdates(callback: (order: Order) => void): () => void {
    if (typeof window === 'undefined') return () => {};
    const handle = (event:Event)=>callback((event as CustomEvent<Order>).detail);
    window.addEventListener('komur_order_status_updated',handle);
    return ()=>window.removeEventListener('komur_order_status_updated',handle);
  },

  // Offers
  async getOffers(): Promise<Offer[]> {
    const res = await apiFetch('/api/offers');
    const data = await res.json();
    return data.offers || [];
  },

  async createOffer(offer: Partial<Offer>): Promise<Offer> {
    const res = await apiFetch('/api/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(offer),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.offer;
  },

  async updateOffer(id: string, offer: Partial<Offer>): Promise<Offer> {
    const res = await apiFetch(`/api/offers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(offer),
    });
    const data = await res.json();
    return data.offer;
  },

  async deleteOffer(id: string): Promise<boolean> {
    const res = await apiFetch(`/api/offers/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return data.success;
  },

  // Reviews
  async getReviews(all = false): Promise<Review[]> {
    const res = await apiFetch(`/api/reviews${all ? '?all=true' : ''}`);
    const data = await res.json();
    return data.reviews || [];
  },

  async submitReview(review: { customerName: string; rating: number; comment: string }): Promise<string> {
    const res = await apiFetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.message;
  },

  async updateReviewStatus(id: string, isApproved: boolean): Promise<Review> {
    const res = await apiFetch(`/api/reviews/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isApproved }),
    });
    const data = await res.json();
    return data.review;
  },

  async deleteReview(id: string): Promise<boolean> {
    const res = await apiFetch(`/api/reviews/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return data.success;
  },

  async clearDemoReviews(): Promise<boolean> {
    const res = await apiFetch('/api/reviews/clear-demo', { method: 'POST' });
    const data = await res.json();
    return data.success;
  },

  // Delivery Interest
  async getDeliveryInterests(): Promise<DeliveryInterest[]> {
    const res = await apiFetch('/api/delivery-interest');
    const data = await res.json();
    return data.interests || [];
  },

  async submitDeliveryInterest(data: { area: string; customerPhone?: string; notes?: string }): Promise<string> {
    const res = await apiFetch('/api/delivery-interest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    return json.message;
  },

  // Store Settings
  async getSettings(): Promise<StoreSettings> {
    const res = await apiFetch('/api/settings');
    const data = await res.json();
    return data.settings;
  },

  async updateSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
    const res = await apiFetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    return data.settings;
  },

  // Dashboard & AI
  async getDashboardStats(range = '7d', from?: string, to?: string): Promise<DashboardStats> {
    let url = `/api/dashboard/stats?range=${range}`;
    if (from && to) url += `&from=${from}&to=${to}`;
    const res = await apiFetch(url);
    const data = await res.json();
    return data.stats;
  },

  async askAi(question: string, range = '7d', from?: string, to?: string): Promise<{ answer: string; metricsUsed?: any }> {
    const res = await apiFetch('/api/ai/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, range, from, to }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data;
  },

  async generateAiReport(range = '7d', from?: string, to?: string): Promise<{ report: string; metrics: any }> {
    const res = await apiFetch('/api/ai/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ range, from, to }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data;
  },

  async resetSampleData(): Promise<void> {
    await apiFetch('/api/seed/reset', { method: 'POST' });
  },

  // AI Public Context
  async getPublicAiContext(): Promise<PublicAiContextResponse> {
    const res = await apiFetch('/api/v1/ai/public-context');
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to fetch AI public context');
    return data;
  },

  // n8n Customer AI Agent
  async askKourAiAgent(userMessage: string): Promise<string> {
    try {
      // استخدم رابط Production الخاص بـ n8n
      const response = await fetch('http://localhost:5678/webhook/7bacd75e-d944-48f6-a66b-baaaacd82f31', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage,
        }),
      });

      if (!response.ok) {
        throw new Error('ما زبط الاتصال بمساعد كنافة ع الفحم');
      }

      const data = await response.json();

      // نرجع نص الرد الناتج من الـ AI Agent
      return data.reply || data.output || 'أهلاً فيك! ما قدرت أفهم الطلب منيح، ممكن توضّح أكتر؟';
    } catch (error) {
      console.error('AI Agent Error:', error);
      return 'عذراً، في مشكلة بالاتصال بالمساعد الذكي الآن.';
    }
  },

};
