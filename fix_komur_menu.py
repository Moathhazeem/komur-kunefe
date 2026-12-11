#!/usr/bin/env python3
"""Apply the approved Komur catalog to an existing checkout. No build/compile."""
import argparse, json, re, unicodedata
from pathlib import Path
from urllib.parse import quote

OFFICIAL = '''كنافة اسطنبولية محيرة
كنافة اسطنبولية بالقشطة
كنافة نابلسية ناعمة
اسطنبولية بحشوة الجبنة والفستق الحلبي
كنافة اسطنبولية بالشكولاتة
كنافة برغر منقدر نضيف شكولاتة
فطير بالجبنة
فطير بالحليب
بسكويت بالقشطة
اصابع بالقشطة
وربات بالقشطة
كنافة برمة بالجبنة
كنافة برمة بالقشطة
هريسة بالقشطة
بين نارين
خدود
مدلوقة
عش البلبل
حلاوة الجبن
اصابع فستق دولما
ترليشيا
فطير السلطان
بقلاوة بالبوظة
بصله الفستق
عصملية
اسطنبولية مكس
صودا
مياه صغيرة
مياه كبيرة
كوكاكولا
سبرايت'''.splitlines()
ALIASES = {'كنافة نابلسية ناعمة ع الفحم':'كنافة نابلسية ناعمة','كنافة نابلسية ناعمة على الفحم':'كنافة نابلسية ناعمة','كنافة اسطنبولية بالفستق الناعم':'اسطنبولية بحشوة الجبنة والفستق الحلبي','كنافة اسطنبولية بالشوكولاته':'كنافة اسطنبولية بالشكولاتة','كنافة اسطنبولية بالشوكولاتة':'كنافة اسطنبولية بالشكولاتة','اسطنبولية بالقشطة':'كنافة اسطنبولية بالقشطة','كنافة برغر':'كنافة برغر منقدر نضيف شكولاتة','كنافة برغر بالشوكولاتة':'كنافة برغر منقدر نضيف شكولاتة','برمة بالقشطة':'كنافة برمة بالقشطة','بسكوتة بالقشطة':'بسكويت بالقشطة','فستق دولما':'اصابع فستق دولما','مياه صغيرى':'مياه صغيرة','كوكولا':'كوكاكولا'}
DIALECT = re.compile(r'(?<![\w\u064b-\u065f])ه[َُِْ]?سّ?[َُِْ]?[اأهةى]+(?![\w\u064b-\u065f])')

def norm(s):
    s=unicodedata.normalize('NFKC',s)
    return ' '.join(re.sub(r'[\u064b-\u065f\u0670\u0640]','',s).translate(str.maketrans('أإآٱ','اااا')).split())
INDEX={norm(x):x for x in OFFICIAL}; INDEX.update({norm(k):v for k,v in ALIASES.items()})
def canonical(s): return INDEX.get(norm(s)) if isinstance(s,str) else None

def pending(id,name,category,image=''):
    return dict(id=id,name=name,category=category,description='السعر والتوفر قيد التأكيد',basePrice=0,isInitialPrice=False,image=image,isAvailable=False,featured=False,variants=[],addOnGroups=[])
PENDING=[pending('menu-fixed-24','عصملية','oriental','/هاكثون%20سلوك%20المشتري/'+quote('منتجات جديدة')+'/'+quote('عصملية.jpeg')),pending('menu-mix','اسطنبولية مكس','charcoal')]

p=argparse.ArgumentParser(description=__doc__);p.add_argument('repo',nargs='?',default='.');p.add_argument('--dry-run',action='store_true');args=p.parse_args();root=Path(args.repo).resolve()
assert (root/'src/data/menuData.ts').is_file() and (root/'server/db.ts').is_file(), 'Run inside the komur-kunefe repository.'
paths={}; original={}; changes=[]; unmapped=[]; dialect_count=0
# Do not rewrite competitor research, package locks, binary assets, or generated files.
for f in root.rglob('*'):
    if not f.is_file() or any(x in {'.git','node_modules','dist','build','graphify-out','.vercel'} for x in f.relative_to(root).parts):continue
    rel=f.relative_to(root).as_posix()
    if f.suffix.lower() not in {'.ts','.tsx','.js','.jsx','.mjs','.cjs','.json','.html','.css','.md','.txt','.svg'} or 'competitor' in rel.lower() or rel.endswith('lock.json'):continue
    try: s=f.read_text(encoding='utf-8')
    except UnicodeError:continue
    original[rel]=s;paths[rel],n=DIALECT.subn('الآن',s);dialect_count+=n

def replace(rel,old,new):
    s=paths[rel]
    if old not in s:
        if new in s:return
        raise RuntimeError(f'Expected source not found in {rel}: {old[:100]!r}; no files written.')
    paths[rel]=s.replace(old,new,1)

def aliases_in_offer(o):
    old=o.get('includedProductNames',[])
    names=[]
    for n in old:
        c=canonical(n)
        if c:
            if c!=n:changes.append((n,c))
            if c not in names:names.append(c)
        else:unmapped.append(('offer',n))
    o['includedProductNames']=names
    o['title']=o.get('title','').replace('سدر كنافة نابلسية ع الفحم','سدر كنافة نابلسية ناعمة')
    o['description']=o.get('description','').replace('كنافة نابلسية ناعمة ع الفحم','كنافة نابلسية ناعمة على الفحم')

m='src/data/menuData.ts'
if 'canonicalCatalogName' not in paths[m]:
    # Match exact string literals in the catalog, never image filenames or general marketing prose.
    for old,new in sorted(ALIASES.items(),key=lambda x:-len(x[0])):
        pat=re.compile(r"(['\"])"+re.escape(old)+r'\1')
        paths[m],n=pat.subn(lambda x:x[1]+new+x[1],paths[m]);
        if n:changes.append((old,new))
    paths[m]=paths[m].replace('  const isLocalCola = image === images.cola;\n','').replace("      : isLocalCola ? 'Ossewa — CC BY-SA 4.0'\n",'').replace("      : isLocalCola ? 'https://commons.wikimedia.org/wiki/File:Coca-Cola_330ml_can.jpg'\n",'')
    extra=r'''  // Official products awaiting confirmed prices. Zero is internal, not an advertised price.
  ...(PENDING_JSON as Product[]),
];

export function normalizeCatalogName(value: string): string {
  return value.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/\s+/g, ' ').trim();
}
const LEGACY_NAMES: Record<string, string> = ALIASES_JSON;
const officialNameIndex = new Map([...OFFICIAL_PRODUCTS.map(p => [normalizeCatalogName(p.name), p.name] as const), ...Object.entries(LEGACY_NAMES).map(([oldName, name]) => [normalizeCatalogName(oldName), name] as const)]);
export function canonicalCatalogName(name: string): string | undefined { return officialNameIndex.get(normalizeCatalogName(name)); }

export const HEALTHY_SYRUP_NOTE'''
    extra=extra.replace('PENDING_JSON',json.dumps(PENDING,ensure_ascii=False,indent=2)).replace('ALIASES_JSON',json.dumps(ALIASES,ensure_ascii=False,indent=2))
    replace(m,'];\n\nexport const HEALTHY_SYRUP_NOTE',extra)

# Synchronize the JSON seed while preserving order IDs, order prices, and customer history.
db=json.loads(paths['database.json']); kept=[]; seen=set()
for prod in db['products']:
    old=prod['name']; new=canonical(old)
    if not new or new in seen:
        unmapped.append(('catalog removed',old));continue
    if old!=new:changes.append((old,new))
    prod['name']=new;seen.add(new);kept.append(prod)
for prod in PENDING:
    if prod['name'] not in seen:kept.append(prod);seen.add(prod['name'])
assert seen==set(OFFICIAL) and len(kept)==31, f'Catalog mismatch: missing {set(OFFICIAL)-seen}'
# Refuse unexpected catalog layouts rather than silently leave unapproved seed entries.
for name in OFFICIAL:
    assert name in paths[m],f'Missing source catalog entry: {name}'
db['products']=kept
for o in db.get('offers',[]):aliases_in_offer(o)
paths['database.json']=json.dumps(db,ensure_ascii=False,indent=2)+'\n'

s='server/db.ts'
replace(s,'OFFICIAL_PRODUCTS, HEALTHY_SYRUP_NOTE','OFFICIAL_PRODUCTS, HEALTHY_SYRUP_NOTE, canonicalCatalogName') if 'canonicalCatalogName' not in paths[s] else None
paths[s]=paths[s].replace('The 8 official items','The official catalog').replace('سدر كنافة نابلسية ع الفحم','سدر كنافة نابلسية ناعمة').replace('كنافة نابلسية ناعمة ع الفحم','كنافة نابلسية ناعمة')
replace(s,'          parsed.offers = Array.isArray(parsed.offers) ? parsed.offers : [];',"          parsed.offers = (Array.isArray(parsed.offers) ? parsed.offers : []).map((offer: Offer) => ({ ...offer, title: offer.title.replace('سدر كنافة نابلسية ع الفحم', 'سدر كنافة نابلسية ناعمة'), includedProductNames: [...new Set((offer.includedProductNames ?? []).map(canonicalCatalogName).filter((name): name is string => !!name))] }));")
if 'const canonical = canonicalCatalogName(product.name);' not in paths[s]:
    replace(s,'    const idx = this.data.products.findIndex(p => p.id === product.id);', '''    const canonical = canonicalCatalogName(product.name);
    if (!canonical || this.data.products.some(p => p.id !== product.id && p.name === canonical)) throw new Error('اسم الصنف غير معتمد أو موجود مسبقاً');
    if (product.isAvailable && (!(product.basePrice > 0) || !product.variants.length || product.variants.some(v => !(v.price > 0)))) throw new Error('يجب اعتماد سعر الصنف قبل إتاحته للطلب');
    product = { ...product, name: canonical };
    const idx = this.data.products.findIndex(p => p.id === product.id);''')
if 'offer = { ...offer, includedProductNames:' not in paths[s]:
    replace(s,'    const idx = this.data.offers.findIndex(o => o.id === offer.id);', '''    offer = { ...offer, includedProductNames: [...new Set((offer.includedProductNames ?? []).map(canonicalCatalogName).filter((name): name is string => !!name))] };
    const idx = this.data.offers.findIndex(o => o.id === offer.id);''')
# Keep confirmed pricing for newly added entries across restarts, without accepting arbitrary names.
replace(s,'          parsed.products = INITIAL_PRODUCTS;', '''          parsed.products = INITIAL_PRODUCTS.map(initial => {
            if (initial.basePrice > 0) return initial;
            const saved = parsed.products.find((item: Product) => item.id === initial.id && canonicalCatalogName(item.name) === initial.name);
            return saved && saved.basePrice > 0 && saved.variants?.length && saved.variants.every((v: ProductVariant) => v.price > 0) ? { ...initial, ...saved, name: initial.name } : initial;
          });''')

s='server/geminiAgent.ts'
if 'كنافة اسطنبولية بالفستق الناعم' in paths[s]:
    a=paths[s].index("      '• **عشّاق الكلاسيكية النابلسية:**"); b=paths[s].index("      '• **خيار صحي:**",a)
    paths[s]=paths[s][:a]+"      ...db.getProducts().filter(p => p.isAvailable && p.variants.length && ['charcoal', 'nutella'].includes(p.category)).map(p => `• **${p.name}** — يبدأ من ${Math.min(...p.variants.map(v => v.price))}₪`),\n"+paths[s][b:]
    a=paths[s].index("      '🔥 **كنافة اسطنبولية بالفستق الناعم**");b=paths[s].index("      '• خيار صحي:",a)
    paths[s]=paths[s][:a]+"      buildFormattedMenu(),\n      ...db.getProducts().filter(p => !p.isAvailable).map(p => `• ${p.name}: غير متوفر الآن`),\n"+paths[s][b:]
replace(s,'- لا تضيفي تقييمات أو ميزات غير مطلوبة','- استخدمي أسماء الأصناف من المنيو حرفياً، ولا تقترحي أي صنف غير موجود فيه. استخدمي كلمة «الآن» دائماً.\n- لا تضيفي تقييمات أو ميزات غير مطلوبة') if 'استخدمي أسماء الأصناف من المنيو حرفياً' not in paths[s] else None
paths[s]=paths[s].replace('كنافة الفحم مع فنجان قهوة أو شاي بنصف السعر','كنافة نابلسية ناعمة مع مشروب من القائمة المعتمدة')
# Include unavailable entries in the model context, without exposing placeholder prices.
replace(s,'function buildFormattedMenu(): string {\n  const products = db.getProducts().filter(p => p.isAvailable);','function buildFormattedMenu(): string {\n  const products = db.getProducts();')
replace(s,'      // Build price string per variant (dine-in / takeaway where available)',"      if (!item.isAvailable) { lines.push(`  • ${item.name}: غير متوفر الآن`); continue; }\n      // Build price string per variant (dine-in / takeaway where available)") if 'if (!item.isAvailable) { lines.push' not in paths[s] else None
paths[s]=paths[s].replace('      ...db.getProducts().filter(p => !p.isAvailable).map(p => `• ${p.name}: غير متوفر الآن`),\n','')

# Price placeholders are never shown as free products.
s='src/pages/MenuPage.tsx';replace(s,'<small>يبدأ من</small><strong><bdi>{startingPrice}</bdi> <em>₪</em></strong>','{startingPrice > 0 ? <><small>يبدأ من</small><strong><bdi>{startingPrice}</bdi> <em>₪</em></strong></> : <small>السعر قيد التأكيد</small>}') if 'startingPrice > 0 ?' not in paths[s] else None
s='src/components/ProductCard.tsx';replace(s,'— ببلّش من ${minPrice} شيكل.',"${minPrice > 0 ? `— ببلّش من ${minPrice} شيكل.` : '— السعر قيد التأكيد.'}") if 'minPrice > 0 ?' not in paths[s] else None
replace(s,'<span className="block text-[10px] font-medium text-[#75675C]">يبدأ من</span><span className="text-xl sm:text-2xl font-black text-[#C7652D]">{minPrice}<small className="mr-1 text-xs text-[#75675C]">₪</small></span>','{minPrice > 0 ? <><span className="block text-[10px] font-medium text-[#75675C]">يبدأ من</span><span className="text-xl sm:text-2xl font-black text-[#C7652D]">{minPrice}<small className="mr-1 text-xs text-[#75675C]">₪</small></span></> : <span className="text-xs font-bold text-[#75675C]">السعر قيد التأكيد</span>}') if '{minPrice > 0 ? <>' not in paths[s] else None
s='src/pages/ProductDetailsPage.tsx'
if 'if (!product.isAvailable && product.basePrice <= 0)' not in paths[s]:
    replace(s,'  const variant = selectedVariant','  if (!product.isAvailable && product.basePrice <= 0) return <div dir="rtl" className="mx-auto max-w-xl px-4 py-24 text-center"><h1 className="text-3xl font-black">{product.name}</h1><p className="mt-4">السعر والتوفر قيد التأكيد</p><button type="button" onClick={() => onNavigate(\'menu\')} className="mt-6 rounded-full bg-[#C7652D] px-6 py-3 font-bold text-white">رجوع للمنيو</button></div>;\n\n  const variant = selectedVariant')
    replace(s,'يبدأ من {Math.min(...item.variants.map((v) => v.price))} ₪',"{item.variants.length ? `يبدأ من ${Math.min(...item.variants.map((v) => v.price))} ₪` : 'السعر قيد التأكيد'}")
s='src/components/ProductDetailsModal.tsx'
if 'if (!product.isAvailable && product.basePrice <= 0)' not in paths[s]:
    replace(s,"  const artwork = getMenuArtwork(product, 'hero');","  if (!product.isAvailable && product.basePrice <= 0) return <div role=\"dialog\" aria-modal=\"true\" dir=\"rtl\" className=\"fixed inset-0 z-50 grid place-items-center bg-black/50 p-4\"><div className=\"rounded-2xl bg-white p-8 text-center\"><h2 className=\"text-xl font-bold\">{product.name}</h2><p className=\"mt-3\">السعر والتوفر قيد التأكيد</p><button type=\"button\" onClick={onClose} className=\"mt-6 rounded-lg bg-[#C7652D] px-5 py-3 text-white\">إغلاق</button></div></div>;\n\n  const artwork = getMenuArtwork(product, 'hero');")
# Reject unavailable items in manual orders; Studio already filters isAvailable.
s='server.ts';paths[s]=paths[s].replace('if (!product || !variant || !Number.isInteger(quantity)', 'if (!product || !product.isAvailable || !variant || !Number.isInteger(quantity)')
# Normalize stale cached cart names by id and reject products no longer approved.
s='src/App.tsx'
if 'canonicalCatalogName' not in paths[s]:
    replace(s,"import { OFFICIAL_PRODUCTS } from './data/menuData';","import { OFFICIAL_PRODUCTS, canonicalCatalogName } from './data/menuData';")
    replace(s,'parsed.map((item: CartItem) => {',"parsed.filter((item: CartItem) => OFFICIAL_PRODUCTS.some(p => p.id === item.product?.id)).map((item: CartItem) => {")
    replace(s,'product: item.product ? withMenuProductImage(item.product, OFFICIAL_PRODUCTS) : item.product,','product: withMenuProductImage({ ...item.product, name: OFFICIAL_PRODUCTS.find(p => p.id === item.product.id)!.name }, OFFICIAL_PRODUCTS),')
    replace(s,'? fetchedProducts.map((product) => withMenuProductImage(product, OFFICIAL_PRODUCTS))','? fetchedProducts.filter(product => canonicalCatalogName(product.name)).map(product => withMenuProductImage({ ...product, name: canonicalCatalogName(product.name)! }, OFFICIAL_PRODUCTS))')
    replace(s,'    const normalizedProduct = withMenuProductImage(product, products);','    if (!product.isAvailable || !canonicalCatalogName(product.name) || !products.some(p => p.id === product.id && p.isAvailable)) return;\n    const normalizedProduct = withMenuProductImage(product, products);')

# Validate complete scan of eligible files before writing anything.
assert not any(DIALECT.search(v) for v in paths.values()), 'Dialect check failed'
changed=[k for k in paths if paths[k]!=original[k]]
report={'catalog_count':len(kept),'official_names':OFFICIAL,'files_scanned':len(paths),'files_changed':changed,'dialect_replacements':dialect_count,'remaining_dialect_matches':0,'name_changes':sorted(set(changes)),'removed_or_unmapped':unmapped,'unavailable_pending_price':[p['name'] for p in kept if not p['isAvailable'] and p['basePrice']==0],'notes':['Source code and first-party content scanned; competitor research and generated files excluded.','Image filenames and historical orders preserved.','No compile or deployment performed.','Legacy name aliases remain in code intentionally for canonicalization; not offered as products.']}
if not args.dry_run:
    for rel in changed:(root/rel).write_text(paths[rel],encoding='utf-8')
    (root/'menu-audit-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
