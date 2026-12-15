import { MIN_REDEMPTION_GOODS } from './src/club/types.js';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createHash, randomBytes } from 'crypto';
import { validTrayOrder } from './src/tray/model.js';
import { mountClub, store, identity, allOrders, validMenuLines, publicOrder as sanitize } from './server/club.js';
import type { Order } from './server/db.js';
import { db } from './server/db.js';
import { validateCampaigns } from './src/geo/model.mjs';
import { issueGeoVoucher, verifyGeoVoucher } from './server/geo-voucher.mjs';
import { askStoreAgent, generateStoreReport, askCustomerChatbot } from './server/geminiAgent.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProduction = process.env.NODE_ENV === 'production';
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // CORS Middleware for external AI agents (e.g., n8n)
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Order-Tracking-Token');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  mountClub(app);
  app.post('/api/geo/voucher',(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if (db.getSettings().isStoreOpen===false) return res.status(409).json({error:'المحل مغلق'});
    try {
      const campaigns=validateCampaigns(db.getSettings().geoCampaigns??[]).filter(c=>c.id===req.body?.campaignId);
      const grant=issueGeoVoucher(process.env.KOMUR_GEO_VOUCHER_SECRET,campaigns,db.getOffers(),req.body?.position);
      if(!grant)return res.status(403).json({error:'العرض غير متاح'});
      return res.json(grant);
    }catch{return res.status(400).json({error:'تعذّر إصدار العرض'});}
  });

  app.get('/api/notifications', async (req, res) => {
    try {
      const orders = (await allOrders()).slice(0, 15).map(({ trackingTokenHash: _trackingTokenHash, ...order }) => order);
      res.json({ success: true, orders });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- API Routes ---

  // Products
  app.get('/api/products', (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      let products = db.getProducts();
      if (category && category !== 'all') {
        products = products.filter(p => p.category === category);
      }
      res.json({ success: true, products });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/products', (req, res) => {
    try {
      const { name, category, description, basePrice, isInitialPrice, image, variants, featured, isSeasonal } = req.body;
      if (!name || basePrice === undefined) {
        return res.status(400).json({ success: false, error: 'اسم المنتج والسعر الأساسي مطلوبان' });
      }
      const newProduct = db.saveProduct({
        id: `prod-${Date.now()}`,
        name,
        category: category || 'charcoal',
        description: description || '',
        basePrice: Number(basePrice),
        isInitialPrice: isInitialPrice !== undefined ? isInitialPrice : false,
        image: image || '',
        isAvailable: true,
        featured: !!featured,
        isSeasonal: !!isSeasonal,
        variants: variants && variants.length > 0 ? variants : [
          { id: `v-${Date.now()}-1`, name: 'حجم واحد (افتراضي)', price: Number(basePrice), isDefault: true }
        ],
        createdAt: new Date().toISOString()
      });
      res.status(201).json({ success: true, product: newProduct });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/products/:id', (req, res) => {
    try {
      const existing = db.getProductById(req.params.id);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'المنتج غير موجود' });
      }
      const updated = db.saveProduct({
        ...existing,
        ...req.body,
        id: existing.id
      });
      res.json({ success: true, product: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete('/api/products/:id', (req, res) => {
    try {
      const deleted = db.deleteProduct(req.params.id);
      if (deleted) {
        res.json({ success: true, message: 'تم حذف المنتج بنجاح' });
      } else {
        res.status(404).json({ success: false, error: 'المنتج غير موجود' });
      }
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Orders
  app.get('/api/orders', async (req, res) => {
    try {
      const { status, search } = req.query;
      let orders = await allOrders();
      if (status && status !== 'all') {
        orders = orders.filter(o => o.status === status);
      }
      if (search && typeof search === 'string') {
        const q = search.toLowerCase();
        orders = orders.filter(o =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q)
        );
      }
      res.json({ success: true, orders: orders.map(({ trackingTokenHash: _trackingTokenHash, ...order }) => order) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get('/api/orders/:id', async (req, res) => {
    try {
      const identifier = req.params.id.trim();
      const order = await store<Order & {memberId?:string}>('find',{id:identifier});
      if (!order) {
        return res.status(404).json({ success: false, error: 'الطلب غير موجود' });
      }
      const isAdmin = res.locals.admin || (order.memberId && order.memberId === identity(res)?.id);
      const suppliedToken = req.header('X-Order-Tracking-Token') || '';
      const suppliedHash = suppliedToken ? createHash('sha256').update(suppliedToken).digest('hex') : '';
      if (!isAdmin && (!order.trackingTokenHash || suppliedHash !== order.trackingTokenHash)) {
        return res.status(404).json({ success: false, error: 'الطلب غير موجود' });
      }
      const publicOrder = sanitize(order);
      res.json({ success: true, order: publicOrder });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/orders/manual', async (req, res) => {
    try {
      const { customerName, customerPhone, source, fulfillment, deliveryAddress, pickupTime, notes, paymentStatus, items } = req.body;
      if (!String(customerName || '').trim() || !String(customerPhone || '').trim()) {
        return res.status(400).json({ success: false, error: 'اسم الزبون ورقم هاتفه مطلوبان' });
      }
      if (!['whatsapp', 'instagram', 'facebook'].includes(source)) {
        return res.status(400).json({ success: false, error: 'اختر مصدر الطلب: واتساب أو إنستغرام أو فيسبوك' });
      }
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, error: 'أضف صنفاً واحداً على الأقل للطلب' });
      }
      const orderItems = items.map((entry: any) => {
        const product = db.getProductById(String(entry.productId || ''));
        const variant = product?.variants.find(item => item.id === String(entry.variantId || ''));
        const quantity = Number(entry.quantity);
        if (!product || !product.isAvailable || !variant || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
          throw new Error('تحقق من الأصناف والكميات المختارة');
        }
        return {
          productId: product.id,
          name: product.name,
          variantId: variant.id,
          variantName: variant.name,
          price: Number(variant.price),
          quantity,
          category: product.category,
          image: product.image,
        };
      });
      const orderFulfillment = fulfillment === 'delivery' ? 'delivery' : 'pickup';
      if (orderFulfillment === 'delivery' && !String(deliveryAddress || '').trim()) {
        return res.status(400).json({ success: false, error: 'عنوان التوصيل مطلوب لطلب التوصيل' });
      }
      const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const deliveryFee = orderFulfillment === 'delivery' ? 15 : 0;
      const order = await store<Order>('create', {code:req.body.memberCode?.trim() || null, order:{
        customerName: String(customerName).trim(),
        customerPhone: String(customerPhone).trim(),
        items: orderItems,
        subtotal,
        total: subtotal + deliveryFee,
        deliveryFee,
        fulfillment: orderFulfillment,
        deliveryAddress: orderFulfillment === 'delivery' ? String(deliveryAddress).trim() : undefined,
        pickupTime: String(pickupTime || 'خلال 20-30 دقيقة'),
        notes: String(notes || '').trim(),
        status: 'new',
        paymentMethod: 'cash_on_pickup',
        paymentStatus: paymentStatus === 'paid' ? 'paid' : 'pending',
        source,
      }});
      const publicOrder = sanitize(order);
      return res.status(201).json({ success: true, order: publicOrder });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message || 'تعذر حفظ الطلب اليدوي' });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      if (db.getSettings().isStoreOpen === false) {
        return res.status(409).json({ success: false, error: 'المحل مسكّر الآن وما بنستقبل طلبات.' });
      }
      const { customerName, customerPhone, items, fulfillment, deliveryAddress, pickupTime, notes, paymentMethod, source } = req.body;
      if (!customerName || !customerPhone || !items || items.length === 0) {
        return res.status(400).json({ success: false, error: 'اكتب الاسم ورقم التليفون واختار الأصناف لو سمحت' });
      }
      if (fulfillment === 'delivery' && !String(deliveryAddress || '').trim()) {
        return res.status(400).json({ success: false, error: 'اكتب عنوان التوصيل لو سمحت' });
      }

      if (!Array.isArray(items) || !validTrayOrder(items, db.getProducts()) || !validMenuLines(items,db.getProducts())) {
        return res.status(409).json({ success: false, error: 'تغيّر سعر أو توفّر صنف بالصينية. ارجع لتعديل الصينية وراجع اختياراتك.' });
      }
      const orderFulfillment = fulfillment === 'delivery' ? 'delivery' : 'pickup';
      const deliveryFee = orderFulfillment === 'delivery' ? 15 : 0;
      const subtotal = items.reduce((sum: number, item: any) => sum + Number(item.price) * Number(item.quantity), 0);
      const couponCode = String(req.body.couponCode || '').trim().toUpperCase();
      const now = new Date().toISOString().slice(0, 10);
      const coupon = couponCode ? db.getOffers().find(o => o.type === 'coupon' && o.isActive && o.couponCode?.toUpperCase() === couponCode && o.discountPercent > 0 && o.discountPercent <= 100 && (!o.startDate || o.startDate <= now) && (!o.endDate || o.endDate >= now)) : undefined;
      const geoVoucher=req.body.geoVoucher;
      const geoDiscount=geoVoucher===undefined?null:verifyGeoVoucher(process.env.KOMUR_GEO_VOUCHER_SECRET,geoVoucher);
      if(geoVoucher!==undefined && (!geoDiscount || couponCode)) return res.status(400).json({success:false,error:'خصم جمر المؤقت منتهي أو لا يمكن جمعه مع كوبون آخر.'});
      if (couponCode && !coupon) return res.status(400).json({ success: false, error: 'الكوبون مش شغّال أو منتهي' });
      const discountAmount = Math.round(subtotal * (geoDiscount?.discountPercent ?? coupon?.discountPercent ?? 0)) / 100;
      const expectedTotal = subtotal - discountAmount + deliveryFee - (req.body.rewardDiscount ?? 0);
      if (!Number.isFinite(expectedTotal) || expectedTotal < 0 ||
          (req.body.total !== undefined && (!Number.isFinite(req.body.total) || Math.abs(req.body.total - expectedTotal) > 0.001))) {
        return res.status(409).json({error:'تغيّر المجموع، راجع السلة قبل تأكيد الطلب.'});
      }
      const trackingToken = randomBytes(32).toString('base64url');
      const normalizedItems = items.map((item: any) => {
        const catalogProduct = db.getProductById(String(item.productId || ''));
        return {
          ...item,
          image: catalogProduct?.image || item.image,
        };
      });
      const user=identity(res);
      const points=req.body.embersSpent ?? 0;
      if (!Number.isSafeInteger(points) || points<0 || (points && !user))
        return res.status(400).json({error:'راجع رصيد الجمرات.'});
      if (points > 0 && subtotal - discountAmount < MIN_REDEMPTION_GOODS)
        return res.status(409).json({error:`استبدال الجمرات متاح من ${MIN_REDEMPTION_GOODS} ₪ بعد الكوبون، بدون التوصيل.`});
      const newOrder = await store<Order>('create', {
        uid:user?.id, points, expected:req.body.rewardDiscount ?? 0,
        requestKey:user ? req.body.requestKey : undefined, order:{
        customerName,
        customerPhone,
        items: normalizedItems,
        subtotal,
        discountAmount,
        couponCode: geoDiscount?.couponCode ?? coupon?.couponCode,
        total: subtotal - discountAmount + deliveryFee,
        deliveryFee,
        fulfillment: orderFulfillment,
        deliveryAddress: orderFulfillment === 'delivery' ? String(deliveryAddress).trim() : undefined,
        pickupTime: pickupTime || 'خلال 20-30 دقيقة',
        notes: notes || '',
        status: 'new',
        // Online payments are not connected to a real provider yet. Never mark an
        // order paid from a client-supplied flag; keep the supported demo flow as
        // cash on pickup until server-verified provider confirmation exists.
        paymentMethod: 'cash_on_pickup',
        paymentStatus: 'pending',
        source: source || 'website',
        trackingTokenHash: createHash('sha256').update(trackingToken).digest('hex')
      }});


      const publicOrder = sanitize(newOrder);
      res.status(201).json({ success: true, order: publicOrder, trackingToken:user ? undefined : trackingToken });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.patch('/api/orders/:id/status', async (req, res) => {
    try {
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ success: false, error: 'الحالة الجديدة مطلوبة' });
      }
      if (!['new','preparing','ready','completed','cancelled'].includes(status)) return res.sendStatus(400);
      const updated = await store<Order>('status',{id:req.params.id,status,actor:identity(res)!.id});
      if (!updated) {
        return res.status(404).json({ success: false, error: 'الطلب غير موجود' });
      }
      const publicOrder = sanitize(updated);
      res.json({ success: true, order: publicOrder });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Offers
  app.get('/api/offers', (req, res) => {
    try {
      const offers = db.getOffers();
      res.json({ success: true, offers });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/offers', (req, res) => {
    try {
      const { title, description, discountPercent, badge, startDate, endDate, isActive, includedProductNames, type, couponCode } = req.body;
      if (!title) {
        return res.status(400).json({ success: false, error: 'عنوان العرض مطلوب' });
      }
      if (type === 'coupon' && (!String(couponCode || '').trim() || Number(discountPercent) < 1 || Number(discountPercent) > 100)) {
        return res.status(400).json({ success: false, error: 'رمز الكوبون ونسبة خصم بين 1 و100 مطلوبة' });
      }
      if (type === 'coupon' && db.getOffers().some(o => o.couponCode?.toUpperCase() === String(couponCode).trim().toUpperCase())) {
        return res.status(409).json({ success: false, error: 'رمز الكوبون مستخدم بالفعل' });
      }
      const newOffer = db.saveOffer({
        id: `off-${Date.now()}`,
        title,
        description: description || '',
        discountPercent: Number(discountPercent) || 0,
        badge: badge || 'عرض خاص',
        startDate: startDate || new Date().toISOString().split('T')[0],
        endDate: endDate || '',
        isActive: isActive !== undefined ? isActive : true,
        includedProductNames: includedProductNames || [],
        type: type === 'coupon' ? 'coupon' : 'standard',
        couponCode: type === 'coupon' ? String(couponCode || '').trim().toUpperCase() : undefined
      });
      res.status(201).json({ success: true, offer: newOffer });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/offers/:id', (req, res) => {
    try {
      const existing = db.getOffers().find(o => o.id === req.params.id);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'العرض غير موجود' });
      }
      const next = { ...existing, ...req.body };
      if (next.type === 'coupon' && (!String(next.couponCode || '').trim() || Number(next.discountPercent) < 1 || Number(next.discountPercent) > 100)) {
        return res.status(400).json({ success: false, error: 'رمز الكوبون ونسبة خصم بين 1 و100 مطلوبة' });
      }
      if (next.type === 'coupon' && db.getOffers().some(o => o.id !== existing.id && o.couponCode?.toUpperCase() === String(next.couponCode).trim().toUpperCase())) {
        return res.status(409).json({ success: false, error: 'رمز الكوبون مستخدم بالفعل' });
      }
      const updated = db.saveOffer({ ...next, id: existing.id, couponCode: next.type === 'coupon' ? String(next.couponCode).trim().toUpperCase() : undefined });
      res.json({ success: true, offer: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete('/api/offers/:id', (req, res) => {
    try {
      const deleted = db.deleteOffer(req.params.id);
      res.json({ success: deleted });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Reviews
  app.get('/api/reviews', (req, res) => {
    try {
      const all = req.query.all === 'true';
      const reviews = db.getReviews(!all);
      res.json({ success: true, reviews });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/reviews', (req, res) => {
    try {
      const { customerName, rating, comment } = req.body;
      if (!customerName || !rating || !comment) {
        return res.status(400).json({ success: false, error: 'الاسم والتقييم والنص مطلوبة' });
      }
      const review = db.addReview({
        customerName,
        rating: Math.max(1, Math.min(5, Number(rating))),
        comment
      });
      res.status(201).json({
        success: true,
        review,
        message: 'يسلمو ع مشاركتك! تقييمك رح ينزل بعد ما تراجعه الإدارة.'
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.patch('/api/reviews/:id/status', (req, res) => {
    try {
      const { isApproved } = req.body;
      const updated = db.updateReviewStatus(req.params.id, !!isApproved);
      if (!updated) {
        return res.status(404).json({ success: false, error: 'التقييم غير موجود' });
      }
      res.json({ success: true, review: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete('/api/reviews/:id', (req, res) => {
    try {
      const deleted = db.deleteReview(req.params.id);
      res.json({ success: deleted });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/reviews/clear-demo', (req, res) => {
    try {
      db.clearDemoReviews();
      res.json({ success: true, message: 'تم حذف التقييمات التجريبية بنجاح' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Delivery interest survey
  app.get('/api/delivery-interest', (req, res) => {
    try {
      const interests = db.getDeliveryInterests();
      res.json({ success: true, interests });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/delivery-interest', (req, res) => {
    try {
      const { area, customerPhone, notes } = req.body;
      if (!area) {
        return res.status(400).json({ success: false, error: 'اكتب منطقتك أو حارتك بنابلس لو سمحت' });
      }
      const record = db.addDeliveryInterest(area, customerPhone || '', notes || '');
      res.status(201).json({
        success: true,
        record,
        message: 'سجّلنا طلبك بنجاح! رح نشتغل ع توفير التوصيل لمنطقتك قريباً.'
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Settings
  app.get('/api/settings', (req, res) => {
    try {
      const settings = db.getSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/settings', (req, res) => {
    try {
      if (Object.prototype.hasOwnProperty.call(req.body, 'geoCampaigns')) {
        try {
          const campaigns = validateCampaigns(req.body.geoCampaigns);
          if (campaigns.some(c => !db.getOffers().some(o => o.id === c.offerId) || (c.enabled && c.latitude === 0 && c.longitude === 0))) throw new Error('Invalid campaign');
          req.body.geoCampaigns = campaigns;
        } catch {
          return res.status(400).json({ success: false, error: 'راجع بيانات الحملات الجغرافية والعروض المرتبطة.' });
        }
      }
      const updated = db.updateSettings(req.body);
      res.json({ success: true, settings: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Analytics & Dashboard
  app.get('/api/dashboard/stats', async (req, res) => {
    try {
      const { range, from, to } = req.query as { range?: string; from?: string; to?: string };
      const stats = db.getDashboardStats({ range, from, to }, await allOrders());
      res.json({ success: true, stats });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Gemini AI Agent
  // Public Context Endpoint for AI Agent (n8n / Customers)
  app.get('/api/v1/ai/public-context', (req, res) => {
    try {
      const settings = db.getSettings();
      const rawProducts = db.getProducts();
      const rawOffers = db.getOffers();

      const categoryLabels: Record<string, string> = {
        charcoal: 'كنافة على الفحم',
        nutella: 'نوتيلا وشوكولاتة',
        oriental: 'حلويات شرقية',
        nawashef: 'نواشف وبقلاوة',
        beverages: 'مشروبات',
        offers: 'عروض خاصة',
        other: 'أصناف متنوعة',
      };

      const categories = [
        { id: 'charcoal', name: 'كنافة على الفحم', description: 'محضرة ومخبوزة على جمر الفحم الطبيعي' },
        { id: 'nutella', name: 'شوكولاتة ونوتيلا', description: 'كنافة بلمسات الشوكولاتة والخلطات الحديثة' },
        { id: 'oriental', name: 'حلويات شرقية', description: 'بقلاوة، فطائر، بين نارين، أصناف شرقية فاخرة' },
        { id: 'nawashef', name: 'نواشف وبقلاوة', description: 'حلويات ناشفة ومقرمشة' },
        { id: 'beverages', name: 'مشروبات', description: 'مشروبات باردة وغازية ومياه' },
        { id: 'healthy', name: 'خيارات صحية', description: 'إمكانية استبدال القطر العادي بقطر صحي خفيف' },
      ];

      const healthyNote = settings.healthySyrupNote || 'تتوفر لدينا أصناف صحية، ويمكن استبدال القطر العادي بقطر صحي';

      // Sanitize & map menu items (no internal, cost, or sales info)
      const menu_items = rawProducts.map(p => {
        const options: Array<{
          id?: string;
          name: string;
          price: number;
          dineInPrice?: number;
          takeawayPrice?: number;
        }> = (p.variants || []).map(v => ({
          id: v.id,
          name: v.name,
          price: v.price ?? v.dineInPrice ?? p.basePrice,
          dineInPrice: v.dineInPrice,
          takeawayPrice: v.takeawayPrice,
        }));

        if (p.addOns && p.addOns.length > 0) {
          p.addOns.forEach(addon => {
            options.push({
              name: `إضافة: ${addon.name}`,
              price: addon.price,
            });
          });
        }

        const isHealthyEligible = p.addOnGroups?.some(group => group.name === 'استبدال القطر العادي بقطر صحي') ?? false;

        p.addOnGroups?.forEach(group => {
          group.options.forEach(option => {
            options.push({ name: `${group.name}: ${option.name}`, price: option.price });
          });
        });

        return {
          id: p.id,
          name: p.name,
          category: p.category,
          category_label: categoryLabels[p.category] || p.category,
          price: p.basePrice,
          is_available: p.isAvailable !== false,
          options,
          description: p.description && p.description.trim() !== ''
            ? p.description
            : (isHealthyEligible ? `${p.name} الأصيلة على الفحم. ${healthyNote}` : p.name),
          healthy_syrup_available: isHealthyEligible,
        };
      });

      // Filter active offers only and sanitize internal dates/IDs if needed
      const nowStr = new Date().toISOString().split('T')[0];
      const active_offers = rawOffers
        .filter(o => o.isActive && (!o.endDate || o.endDate >= nowStr))
        .map(o => ({
          id: o.id,
          title: o.title,
          description: o.description,
          discount_percent: o.discountPercent,
          badge: o.badge || 'عرض خاص',
          type: o.type || 'standard',
          coupon_code: o.couponCode || undefined,
          valid_until: o.endDate || 'حتى نفاد الكمية',
          applicable_products: o.includedProductNames || [],
        }));

      const restaurant_info = {
        name: settings.storeName || 'Kömür Künefe — كنافة ع الفحم',
        tagline: settings.tagline || 'المذاق النابلسي الأصيل على جمر الفحم الطبيعي',
        branch: settings.branch || 'رفيديا – الشارع الرئيسي، نابلس، فلسطين',
        hours: settings.hours || 'يوميًا: 2:00 ظهرًا – 12:00 منتصف الليل (وفي العطل والمناسبات حتى 1:00 بعد منتصف الليل)',
        contact: {
          phone: settings.phone || '+970 562 606 061',
          whatsapp: settings.whatsapp || '970562606061',
          facebookUrl: settings.facebookUrl || 'https://www.facebook.com/Komurkunefe/',
          instagramUrl: settings.instagramUrl || 'https://www.instagram.com/komurkunefe',
        },
        healthy_options_note: healthyNote,
        is_store_open: settings.isStoreOpen !== false,
        story_of_the_embers: settings.ourStory || 'بدأت قصة كُومُر كُونافيه من إيماننا بأن سر الكنافة النابلسية الحقيقي لا يكتمل إلا مع حرارة جمر الفحم الهادئة وسمنها الأصيل.',
      };

      res.status(200).json({
        success: true,
        timestamp: new Date().toISOString(),
        restaurant_info,
        categories,
        menu_items,
        active_offers,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || 'Internal server error' });
    }
  });

  app.post('/api/ai/ask', async (req, res) => {
    try {
      const { question, range, from, to } = req.body;
      if (!question) {
        return res.status(400).json({ success: false, error: 'يرجى إدخال السؤال' });
      }
      const response = await askStoreAgent({ question, range, from, to });
      res.json({ success: true, ...response });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/report', async (req, res) => {
    try {
      const { range, from, to } = req.body;
      const reportData = await generateStoreReport({ range, from, to });
      res.json({ success: true, ...reportData });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ── Customer Chatbot: powered directly by Gemini AI ───────────────────────
  // Calls the Gemini API server-side — no n8n, no webhooks, no CORS issues.
  // Returns { reply: "..." } which ChatbotWidget.tsx reads from data.reply.
  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ success: false, error: 'message is required' });
      }

      const reply = await askCustomerChatbot(message.trim());
      return res.json({ reply });
    } catch (err: any) {
      console.error('[/api/chat] Chatbot error:', err?.message || err);
      // Always return a friendly Arabic message — never expose a raw 500 error
      return res.status(200).json({
        reply: 'عذراً، في ضغط ع الخدمة الآن. جرّب كمان شوي أو راسلنا ع الواتساب: 0562-606-061 💛',
      });
    }
  });

  // Reset sample data
  app.post('/api/seed/reset', (req, res) => {
    try {
      db.resetSampleData();
      res.json({ success: true, message: 'تمت استعادة البيانات الافتراضية بنجاح' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Frontend Integration: Vite dev mode or static files in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, process.env.HOST || '0.0.0.0', () => {
    console.log(`🔥 Kömür Künefe Server is running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
