import test from 'node:test';
import assert from 'node:assert/strict';
import { OFFICIAL_PRODUCTS as menu } from '../src/data/menuData.ts';
import {
  append, eligibleProducts, MAX_TRAYS, menuSizes, newPortion, quote, restoreTray,
  trayLines, trayQuantity, validTrayOrder,
} from '../src/tray/model.ts';

const [product] = eligibleProducts(menu);
const size = menuSizes(product)[0];
const base = newPortion(product, size);
const group = product.addOnGroups[0];
const extra = product.addOns[0];
const configured = { ...base, extras: [extra.name], groups: { [group.name]: group.options[1].name }, note: 'توصيل' };

test('only available priced menu products with confirmed variants qualify', () => {
  for (const change of [{isAvailable:false}, {category:'oriental'}, {variants:[]}, {isInitialPrice:true},
    {variants:[{...size, price:0, dineInPrice:0}]}, {variants:[{...size, dineInPrice:NaN}]}]) {
    assert.equal(quote(base, [{ ...product, ...change }]), null);
  }
  assert.equal(quote({ ...base, variantId:'gone' }, menu), null);
  assert.equal(quote(base, []), null);
});

test('whole sizes follow product detail pricing plus exact options', () => {
  const { variant } = quote(configured, menu);
  assert.equal(variant.price, (size.dineInPrice ?? size.price) + extra.price + group.options[1].price);
  assert.ok(variant.name.includes(configured.note));
  for (const change of [{extras:['gone']}, {extras:[extra.name, extra.name]}, {syrup:'بدون قطر'},
    {groups:{unknown:'XL'}}, {note:'x'.repeat(141)}]) {
    assert.equal(quote({...configured, ...change}, menu), null);
  }
});

test('rapid additions clamp at the existing builder limit, invalid batches never partially add', () => {
  const many = Array.from({length:100}, (_, key) => ({...base, key}));
  assert.equal(many.reduce(append, []).length, MAX_TRAYS);
  assert.equal(trayLines([], menu, 'a'), null);
  assert.equal(trayLines(many, menu, 'a'), null);
  assert.equal(trayLines([base, {...base, productId:'gone'}], menu, 'a'), null);
});

test('merge only equal configurations, keep tray identity and edits after storage', () => {
  const lines = trayLines([base, configured, base], menu, 'a');
  assert.deepEqual(lines.map(l => l.quantity), [2,1]);
  const cart = JSON.parse(JSON.stringify([...lines, ...trayLines([base],menu,'b')]));
  assert.equal(trayQuantity(cart, 'a'), 3);
  assert.deepEqual(restoreTray(cart, 'a').map(({key,...p}) => p), [base,base,configured]);
});

test('server revalidates stale or malformed builder lines and only limits each design', () => {
  const {tray,variant} = trayLines([configured], menu, 'a')[0];
  const line = {tray, name:product.name, productId:product.id, price:variant.price, variantName:variant.name, variantId:variant.id, quantity:MAX_TRAYS};
  assert.ok(validTrayOrder([line,{...line,tray:{...tray,id:'b'}},{productId:'ordinary'}],menu));
  assert.equal(validTrayOrder([line,line],menu),false);
  assert.equal(validTrayOrder([line],[]),false);
  for (const change of [{price:1}, {quantity:0}, {quantity:1.5}, {quantity:-1}, {tray:null}, {tray:{id:'a'}}]) {
    assert.equal(validTrayOrder([{...line,...change}],menu),false);
  }
});
