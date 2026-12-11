import { Product } from '../types';

const sizes = ['XS', 'S', 'M', 'L', 'XL', '2.5', '3', '3.5'];
const healthySyrupOptions = sizes.map((name, index) => ({ name, price: (index + 1) * 2 }));
const healthySyrupAddOnGroup = { name: 'استبدال القطر العادي بقطر صحي', options: healthySyrupOptions };
const iceCream = [{ name: 'إضافة بوظة', price: 4 }];
const sauces = ['نوتيلا', 'لوتس', 'زبدة الفستق', 'شوكولاته بيضاء'].map((name) => ({ name, price: 4 }));
const burgerAddOns = [...sauces, { name: 'إضافة شوكولاتة', price: 3 }];

const images = {
  trilece: 'https://www.ismailkaratas.com.tr/img/yenitarif/2285/trelice.jpg',
};

const hackathonPhoto = (file: string) => `/هاكثون%20سلوك%20المشتري/${encodeURIComponent(file)}`;
const newProductPhoto = (file: string) => `/هاكثون%20سلوك%20المشتري/%D9%85%D9%86%D8%AA%D8%AC%D8%A7%D8%AA%20%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9/${encodeURIComponent(file)}`;

const productImages: Record<string, string> = {
  'كنافة نابلسية ناعمة': newProductPhoto('الكنافة الناعمة الجديدة.jpeg'),
  'كنافة اسطنبولية محيرة': hackathonPhoto('هاي بدل كنافة اسطنبولية محيرة.jpeg'),
  'اسطنبولية بحشوة الجبنة والفستق الحلبي': hackathonPhoto('كنافة اسطنبولية بالفستق الناعم.jpeg'),
  'كنافة اسطنبولية بالقشطة': '/media/menu-art/cream-kunafa-hero.webp',
  'كنافة برغر منقدر نضيف شكولاتة': hackathonPhoto('هاي بدل البرغر.jpeg'),
  'كنافة اسطنبولية بالشكولاتة': hackathonPhoto('هاي بدل كنافة اسطنبولية بالشكولاتة.jpeg'),
  'فطير السلطان': newProductPhoto('فطير السلطان الجديدة.jpeg'),
  'بقلاوة بالبوظة': newProductPhoto('بقلاوة بالبوظة.jpeg'),
  'كنافة برمة بالجبنة': newProductPhoto('كنافة برمة بالجبنة.jpeg'),
  'بصله الفستق': newProductPhoto('بصله الفستق.jpeg'),
  'كنافة برمة بالقشطة': newProductPhoto('برمة بالقشطة.jpeg'),
  'بين نارين': newProductPhoto('بين نارين.jpeg'),
  'خدود': hackathonPhoto('عندي هدول التنتين بدل الخدود لانو يلي حاطتها غلط.jpeg'),
  'مدلوقة': hackathonPhoto('هاي بدل المدلوقة.jpeg'),
  'عش البلبل': hackathonPhoto('في هاي الصورة احلى لعش البلبل.jpeg'),
  'حلاوة الجبن': hackathonPhoto('هاي بدل حلاوة الجبن.jpeg'),
  'اصابع فستق دولما': newProductPhoto('اصابع فستق دولما الجديدة.jpeg'),
  'ترليشيا': images.trilece,
  'فطير بالجبنة': newProductPhoto('فطير الجبنة الجديدة.jpeg'),
  'فطير بالحليب': newProductPhoto('فطير بالحليب.jpeg'),
  'بسكويت بالقشطة': newProductPhoto('بسكوتة بالقشطة.jpeg'),
  'اصابع بالقشطة': hackathonPhoto('هاي بدل اصابع بالقشطة.jpeg'),
  'وربات بالقشطة': newProductPhoto('وربات بالقشطة.jpeg'),
  'هريسة بالقشطة': newProductPhoto('هريسة بالقشطة.jpeg'),
  'مياه صغيرة': newProductPhoto('مياه صغيرى.jpeg'),
  'مياه كبيرة': newProductPhoto('مياه كبيرة.jpeg'),
  'كوكاكولا': newProductPhoto('كوكولا.jpeg'),
  'صودا': newProductPhoto('صودا.jpeg'),
  'سبرايت': newProductPhoto('سبرايت.jpeg'),
};

const imageFields = (name: string) => {
  const image = productImages[name] ?? '';
  const isLocalAsset = !image || image.startsWith('/هاكثون%20سلوك%20المشتري/') || image.startsWith('/media/');
  return {
    image,
    imageCredit: isLocalAsset ? undefined
      : `Image source: ${new URL(image).hostname}`,
    imageCreditUrl: isLocalAsset ? undefined
      : image,
  };
};

const sized = [
  ['كنافة نابلسية ناعمة', 'charcoal', [10, 20, 40, 58, 76, 90, 110, 125], [null, null, 48, 67, 86, 100, 120, 135], iceCream],
  ['كنافة اسطنبولية محيرة', 'charcoal', [10, 20, 40, 60, 85, 110, 120, 140], [null, 30, 48, 70, 95, 120, 130, 150], iceCream],
  ['اسطنبولية بحشوة الجبنة والفستق الحلبي', 'charcoal', [13, 25, 52, 75, 100, 130, 155, 180], [null, null, 60, 85, 110, 140, 165, 190], iceCream],
  ['كنافة اسطنبولية بالقشطة', 'charcoal', [12, 25, 50, 75, 95, 125, 150, 175], [null, null, 58, 85, 105, 135, 160, 185], [{ name: 'حشوة بالفستق', price: 3 }, ...iceCream]],
  ['كنافة برغر منقدر نضيف شكولاتة', 'charcoal', [15, 35], [null, null], burgerAddOns, ['XS', 'S']],
  ['كنافة اسطنبولية بالشكولاتة', 'nutella', [12, 25], [null, null], sauces, ['XS', 'S']],
];

const fixed = [
  ['فطير السلطان', 40, 'oriental'], ['بقلاوة بالبوظة', 15, 'oriental'], ['كنافة برمة بالجبنة', 36, 'oriental'],
  ['بصله الفستق', 95, 'oriental'], ['بين نارين', 36, 'oriental'],
  ['خدود', 45, 'oriental'], ['مدلوقة', 50, 'oriental'], ['عش البلبل', 55, 'oriental'], ['حلاوة الجبن', 40, 'oriental'],
  ['اصابع فستق دولما', 95, 'oriental'], ['ترليشيا', 50, 'oriental'], ['فطير بالجبنة', 34, 'oriental'],
  ['فطير بالحليب', 32, 'oriental'], ['بسكويت بالقشطة', 38, 'oriental'], ['اصابع بالقشطة', 40, 'oriental'],
  ['وربات بالقشطة', 40, 'oriental'], ['كنافة برمة بالقشطة', 45, 'oriental'], ['هريسة بالقشطة', 40, 'oriental'],
  ['مياه صغيرة', 3, 'beverages'], ['مياه كبيرة', 5, 'beverages'], ['كوكاكولا', 3, 'beverages'],
  ['صودا', 3, 'beverages'], ['سبرايت', 3, 'beverages'],
];

export const OFFICIAL_PRODUCTS: Product[] = [
  ...sized.map(([name, category, dineIn, takeaway, addOns, customSizes]: any, index) => {
    const productId = `menu-${[3, 4, 5, 6, 7, 8][index]}`;
    const itemSizes: string[] = customSizes ?? sizes;
    const variants = itemSizes.map((size, i) => ({
      id: `${productId}-${size.replace('.', '-')}`,
      name: `حجم ${size}`,
      price: dineIn[i],
      dineInPrice: dineIn[i],
      ...(takeaway[i] == null ? {} : { takeawayPrice: takeaway[i] }),
      ...(i === 0 ? { isDefault: true } : {}),
    }));
    return {
      id: productId, name, category, description: '', basePrice: variants[0].price,
      isInitialPrice: false, ...imageFields(name), isAvailable: true, featured: false, variants, addOns,
      addOnGroups: category === 'beverages' ? [] : [healthySyrupAddOnGroup],
    };
  }),
  ...fixed.map(([name, price, category]: any, index) => {
    const productId = `menu-fixed-${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23][index]}`;
    return {
      id: productId, name, category, description: '', basePrice: price,
      isInitialPrice: false, ...imageFields(name), isAvailable: true, featured: false,
      variants: [{ id: `${productId}-single`, name: 'حجم واحد', price, dineInPrice: price, isDefault: true }],
      addOnGroups: category === 'beverages' ? [] : [healthySyrupAddOnGroup],
    };
  }),
  // Official products awaiting confirmed prices. Zero is internal, not an advertised price.
  ...([
  {
    "id": "menu-fixed-24",
    "name": "عصملية",
    "category": "oriental",
    "description": "السعر والتوفر قيد التأكيد",
    "basePrice": 0,
    "isInitialPrice": false,
    "image": "/هاكثون%20سلوك%20المشتري/%D9%85%D9%86%D8%AA%D8%AC%D8%A7%D8%AA%20%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9/%D8%B9%D8%B5%D9%85%D9%84%D9%8A%D8%A9.jpeg",
    "isAvailable": false,
    "featured": false,
    "variants": [],
    "addOnGroups": []
  },
  {
    "id": "menu-mix",
    "name": "اسطنبولية مكس",
    "category": "charcoal",
    "description": "",
    "basePrice": 15,
    "isInitialPrice": false,
    "image": "/media/product-photos/istanbul-mix.webp",
    "isAvailable": true,
    "featured": false,
    "variants": [
      {
        "id": "menu-mix-single",
        "name": "حجم واحد",
        "price": 15,
        "dineInPrice": 15,
        "isDefault": true
      }
    ],
    "addOnGroups": []
  }
] as Product[]),
];

export function normalizeCatalogName(value: string): string {
  return value.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/\s+/g, ' ').trim();
}
const LEGACY_NAMES: Record<string, string> = {
  "كنافة نابلسية ناعمة ع الفحم": "كنافة نابلسية ناعمة",
  "كنافة نابلسية ناعمة على الفحم": "كنافة نابلسية ناعمة",
  "كنافة اسطنبولية بالفستق الناعم": "اسطنبولية بحشوة الجبنة والفستق الحلبي",
  "كنافة اسطنبولية بالشوكولاته": "كنافة اسطنبولية بالشكولاتة",
  "كنافة اسطنبولية بالشوكولاتة": "كنافة اسطنبولية بالشكولاتة",
  "اسطنبولية بالقشطة": "كنافة اسطنبولية بالقشطة",
  "كنافة برغر": "كنافة برغر منقدر نضيف شكولاتة",
  "كنافة برغر بالشوكولاتة": "كنافة برغر منقدر نضيف شكولاتة",
  "برمة بالقشطة": "كنافة برمة بالقشطة",
  "بسكوتة بالقشطة": "بسكويت بالقشطة",
  "فستق دولما": "اصابع فستق دولما",
  "مياه صغيرى": "مياه صغيرة",
  "كوكولا": "كوكاكولا"
};
const officialNameIndex = new Map([...OFFICIAL_PRODUCTS.map(p => [normalizeCatalogName(p.name), p.name] as const), ...Object.entries(LEGACY_NAMES).map(([oldName, name]) => [normalizeCatalogName(oldName), name] as const)]);
export function canonicalCatalogName(name: string): string | undefined { return officialNameIndex.get(normalizeCatalogName(name)); }

export const HEALTHY_SYRUP_NOTE = 'تتوفر لدينا أصناف صحية، ويمكن استبدال القطر العادي بقطر صحي بأحجام متعددة وبأسعار تبدأ من 2 شيكل.';
