import { Product } from '../types';

const sizes = ['XS', 'S', 'M', 'L', 'XL', '2.5', '3', '3.5'];
const healthySyrupOptions = sizes.map((name, index) => ({ name, price: (index + 1) * 2 }));
const healthySyrupAddOnGroup = { name: 'استبدال القطر العادي بقطر صحي', options: healthySyrupOptions };
const iceCream = [{ name: 'إضافة بوظة', price: 4 }];
const sauces = ['نوتيلا', 'لوتس', 'زبدة الفستق', 'شوكولاته بيضاء'].map((name) => ({ name, price: 4 }));
const burgerAddOns = [...sauces, { name: 'إضافة شوكولاتة', price: 3 }];

const images = {
  feteer: 'https://sceneeats.com/Content/Admin/Uploads/Articles/ArticleImages/4c8499ea-1027-4753-805e-344007eb5920.jpg',
  trilece: 'https://www.ismailkaratas.com.tr/img/yenitarif/2285/trelice.jpg',
};

const hackathonPhoto = (file: string) => `/هاكثون%20سلوك%20المشتري/${encodeURIComponent(file)}`;
const newProductPhoto = (file: string) => `/هاكثون%20سلوك%20المشتري/%D9%85%D9%86%D8%AA%D8%AC%D8%A7%D8%AA%20%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9/${encodeURIComponent(file)}`;

const productImages: Record<string, string> = {
  'كنافة نابلسية ناعمة': hackathonPhoto('هاي بدل كنافة ناعمة.jpeg'),
  'كنافة اسطنبولية محيرة': hackathonPhoto('هاي بدل كنافة اسطنبولية محيرة.jpeg'),
  'اسطنبولية بحشوة الجبنة والفستق الحلبي': '/media/kunafa-pistachio-hero.webp',
  'كنافة اسطنبولية بالقشطة': '/media/menu-art/cream-kunafa-hero.webp',
  'كنافة برغر منقدر نضيف شكولاتة': hackathonPhoto('هاي بدل البرغر.jpeg'),
  'كنافة اسطنبولية بالشكولاتة': hackathonPhoto('هاي بدل كنافة اسطنبولية بالشكولاتة.jpeg'),
  'فطير السلطان': hackathonPhoto('هاي بدل فطير السلطان.jpeg'),
  'بقلاوة بالبوظة': newProductPhoto('بقلاوة بالبوظة.jpeg'),
  'كنافة برمة بالجبنة': newProductPhoto('كنافة برمة بالجبنة.jpeg'),
  'بصله الفستق': newProductPhoto('بصله الفستق.jpeg'),
  'كنافة برمة بالقشطة': newProductPhoto('برمة بالقشطة.jpeg'),
  'بين نارين': newProductPhoto('بين نارين.jpeg'),
  'خدود': hackathonPhoto('عندي هدول التنتين بدل الخدود لانو يلي حاطتها غلط.jpeg'),
  'مدلوقة': hackathonPhoto('هاي بدل المدلوقة.jpeg'),
  'عش البلبل': hackathonPhoto('في هاي الصورة احلى لعش البلبل.jpeg'),
  'حلاوة الجبن': hackathonPhoto('هاي بدل حلاوة الجبن.jpeg'),
  'اصابع فستق دولما': newProductPhoto('فستق دولما.jpeg'),
  'ترليشيا': images.trilece,
  'فطير بالجبنة': images.feteer,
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
  const isLocalCola = image === images.cola;
  const isLocalAsset = !image || image.startsWith('/هاكثون%20سلوك%20المشتري/') || image.startsWith('/media/');
  return {
    image,
    imageCredit: isLocalAsset ? undefined
      : isLocalCola ? 'Ossewa — CC BY-SA 4.0'
      : `Image source: ${new URL(image).hostname}`,
    imageCreditUrl: isLocalAsset ? undefined
      : isLocalCola ? 'https://commons.wikimedia.org/wiki/File:Coca-Cola_330ml_can.jpg'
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
];

export const HEALTHY_SYRUP_NOTE = 'تتوفر لدينا أصناف صحية، ويمكن استبدال القطر العادي بقطر صحي بأحجام متعددة وبأسعار تبدأ من 2 شيكل.';
