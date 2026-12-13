import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { newPortion, trayLines } from '../src/tray/model.ts';

test('customer order endpoint rejects changed quotes and optionally submits to local Supabase', {timeout:20000}, async t => {
  // The JSON store resolves its path from cwd. Never use the checkout's database.
  const cwd = await mkdtemp(join(tmpdir(), 'komur-order-'));
  await writeFile(join(cwd,'database.json'), JSON.stringify({products:[],orders:[],settings:{isStoreOpen:true}}));
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const {port} = socket.address();
  socket.close();
  const server = spawn(process.execPath, ['--import', import.meta.resolve('tsx'), fileURLToPath(new URL('../server.ts', import.meta.url))], {
    cwd, env: {...process.env, HOST:'127.0.0.1', PORT:String(port), NODE_ENV:'production', SUPABASE_URL:'http://127.0.0.1:54321', SUPABASE_PUBLISHABLE_KEY:process.env.KOMUR_TEST_ANON, SUPABASE_SERVICE_ROLE_KEY:process.env.KOMUR_TEST_LOCAL_DB, KOMUR_SIGNING_KEY:''}, stdio:['ignore','pipe','inherit'],
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = once(server,'exit');
      server.kill();
      await stopped;
    }
    await rm(cwd, {recursive:true,force:true});
  });
  for await (const chunk of server.stdout) {
    if (chunk.toString().includes('Server is running')) break;
  }
  assert.equal(server.exitCode,null);
  const api = 'http://127.0.0.1:' + port + '/api/';
  const {products} = await (await fetch(api+'products')).json();
  const product = products.find(p => p.id === 'menu-3');
  const portion = newPortion(product,product.variants[0]);
  const [{tray,variant}] = trayLines([portion],products,'test');
  const item = {tray, productId:product.id, name:product.name, variantId:variant.id, variantName:variant.name, price:variant.price, quantity:1};
  const send = change => fetch(api+'orders', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({customerName:'اختبار محلي',customerPhone:'0000000000',items:[{...item,...change}]}),
  });
  assert.equal((await send({price:variant.price+1})).status,409);
  assert.equal((await send({quantity:9})).status,409);
  if (!process.env.KOMUR_TEST_LOCAL_DB) return;
  const ok = await send({});
  assert.equal(ok.status,201);
  assert.equal((await ok.json()).order.total,variant.price);
});
