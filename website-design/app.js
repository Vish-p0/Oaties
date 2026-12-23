{
// ---------- Data (will come from the database, edited by Anavi) ----------
const FEE = 500;
const COOKIES = [
  { id: 'simply', name: 'Simply', full: 'Simply Oaties', bg: '#ecbd58', g: 57, each: 300,
    packs: [{ n: 5, price: 1500, was: 1750 }],
    ingredients: 'Rolled oats, flour, brown sugar, white sugar, dark chocolate chips, butter, Astra margarine',
    contains: 'Gluten, oats and milk',
    show: [['oat0', 'Rolled oats'], ['choc0', 'Dark chocolate'], ['sugar', 'Brown sugar'], ['butter', 'Butter']],
    also: 'Also in the bowl: flour, white sugar and Astra margarine.',
    bits: [['choc1', 72, 4, 19, 2.2], ['oat1', 31, 55, 14, 1.5], ['choc2', 82, 46, 14, 2.8]] },
  { id: 'homely', name: 'Homely', full: 'Homely Oaties', bg: '#fdf6e2', g: 50, each: 330,
    packs: [{ n: 5, price: 1650, was: 1900 }],
    ingredients: 'Rolled oats, flour, brown sugar, white sugar, banana, cinnamon, dark chocolate chips, butter, Astra margarine',
    contains: 'Gluten, oats and milk',
    show: [['oat0', 'Rolled oats'], ['banana', 'Banana'], ['choc0', 'Dark chocolate'], ['cinnamon', 'Cinnamon'], ['sugar', 'Brown sugar'], ['butter', 'Butter']],
    also: 'Also in the bowl: flour, white sugar and Astra margarine.',
    bits: [['banana', 73, 2, 20, 2.2], ['cinnamon', 29, 54, 22, 1.5], ['oat2', 84, 47, 12, 2.8]] },
  { id: 'granola', name: 'Granola', full: 'Granola Oaties', bg: '#e08a3a', g: 60, each: 500,
    packs: [{ n: 3, price: 1500, was: 1650 }, { n: 5, price: 2500 }],
    ingredients: 'Rolled oats, oat flour, flax seeds, pumpkin seeds, almonds, Ajwa dates, dried cranberries, honey, banana, butter, peanut butter, cinnamon, salt',
    contains: 'Almonds, peanuts, oats and milk',
    show: [['cranberry', 'Cranberries'], ['oat0', 'Rolled oats'], ['seed', 'Pumpkin seeds'], ['almond', 'Almonds'], ['honey', 'Honey'], ['date', 'Ajwa dates'], ['banana', 'Banana'], ['cinnamon', 'Cinnamon'], ['butter', 'Butter']],
    also: 'Also in the bowl: oat flour, flax seeds, peanut butter and salt.',
    bits: [['cranberry', 74, 3, 17, 2.2], ['seed', 31, 55, 15, 1.5], ['almond', 83, 46, 15, 2.8]] },
  { id: 'sweet', name: 'Sweet Escape', full: 'Oaties Sweet Escape', bg: '#f8e0a4', g: 30, each: 250,
    packs: [{ n: 5, price: 1250, was: 1400 }],
    ingredients: 'Flour, brown sugar, white sugar, dark chocolate chips, butter, Astra margarine',
    contains: 'Gluten and milk',
    show: [['sugar', 'Brown sugar'], ['choc0', 'Dark chocolate'], ['butter', 'Butter']],
    also: 'Also in the bowl: flour, white sugar and Astra margarine.',
    bits: [['choc0', 73, 3, 18, 2.2], ['choc1', 31, 55, 16, 1.5], ['choc2', 84, 47, 12, 2.8]] },
];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rs = n => 'Rs. ' + n.toLocaleString('en-US'), by = id => COOKIES.find(c => c.id === id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const mq = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover:hover) and (pointer:fine)');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// ---------- Delivery days: next four weekend days; orders close Thursday 8pm ----------
const DAYS = (() => {
  const out = [], now = new Date(), left = [6, 15, 0, 20];
  for (let i = 1; out.length < 4; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), w = d.getDay();
    if (w !== 6 && w !== 0) continue;
    const cut = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (w === 6 ? 2 : 3), 20);
    if (now < cut) out.push({ label: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''), left: left[out.length] });
  }
  return out;
})();
$$('[data-nextday]').forEach(e => e.textContent = DAYS.find(d => d.left).label);

// ---------- State ----------
let cart = [], day = '', order = null;
const known = l => l && by(l.id)?.packs.some(p => p.n === l.n) && l.q > 0;
try { cart = JSON.parse(localStorage.getItem('oaties-cart') || '[]').filter(known); } catch { cart = []; }
const price = l => by(l.id).packs.find(p => p.n === l.n).price * l.q;
const total = () => cart.reduce((s, l) => s + price(l), 0);

// ---------- Templates ----------
const vname = c => `<div class="vname" style="--n:${Math.max(4.1, c.name.length * .6)}" aria-hidden="true"><span>${c.name}</span></div>`;
const bits = c => c.bits.map(([i, x, y, w, z]) => `<img class="pb" data-z="${z}" src="img/${i}.webp" alt="" style="left:${x}%;top:${y}%;--w:${w}%">`).join('');
$('#posters').innerHTML = COOKIES.map(c => {
  const p = c.packs[0];
  return `<article class="poster" data-tilt data-par style="--bg:${c.bg}"><div class="band"></div><div class="in">${vname(c)}
  <a class="pc" href="#menu" data-to="${c.id}" aria-label="See ${c.full} on the menu"><img src="img/${c.id}.webp" alt="" loading="lazy" data-spin></a>${bits(c)}</div>
  <div class="pi"><h3 class="sr">${c.full}</h3><p class="price"><b>${rs(p.price)}</b>${p.was ? `<s>${rs(p.was)}</s>` : ''}<span>Pack of ${p.n}, ${rs(c.each)} a cookie</span></p>
  <button class="btn dark" data-mag data-add="${c.id}" data-n="${p.n}"><span>Add to cart</span></button></div></article>`;
}).join('');
$('#rows').innerHTML = COOKIES.map(c => `<article class="row" id="c-${c.id}" data-tilt data-par style="--bg:${c.bg}">${vname(c)}
  <div class="show in"><img class="big" src="img/${c.id}.webp" alt="${c.full}" loading="lazy" data-spin>${bits(c)}</div>
  <div class="info"><h2>${c.full}</h2><fieldset class="packs"><legend class="sr">Pack size</legend>${c.packs.map((p, i) => `<label class="pack"><input type="radio" name="pk-${c.id}" id="pk-${c.id}-${p.n}" value="${p.n}" ${i ? '' : 'checked'}><span>${p.n} cookies<b>${rs(p.price)}</b>${p.was ? `<s>${rs(p.was)}</s>` : ''}</span></label>`).join('')}</fieldset>
  <div class="buy"><span class="qty"><button type="button" data-q="-1" aria-label="Fewer packs">&minus;</button><b aria-live="polite">1</b><button type="button" data-q="1" aria-label="More packs">+</button></span>
  <button class="btn dark" data-mag data-add="${c.id}"><span>Add to cart</span></button></div>
  <dl><div><dt>${rs(c.each)} a cookie, ${c.g}g each</dt></div><div><dt>Ingredients</dt><dd>${c.ingredients}</dd></div><div><dt>Contains</dt><dd>${c.contains}</dd></div></dl></div></article>`).join('');

function drawDays() {
  $$('[data-days]').forEach(el => {
    const pick = el.dataset.days === 'pick';
    el.innerHTML = DAYS.map(d => {
      const txt = `<b>${d.label}</b><span>${d.left ? d.left + ' packs left' : 'Fully booked'}</span>`;
      return pick ? `<button type="button" class="day ${d.left ? '' : 'full'}" ${d.left ? `data-day="${d.label}" aria-pressed="${day === d.label}"` : 'aria-disabled="true"'}>${txt}</button>` : `<div class="day ${d.left ? '' : 'full'}" style="cursor:default">${txt}</div>`;
    }).join('');
  });
}
const lineHTML = edit => cart.map((l, i) => { const c = by(l.id);
  return `<div class="line"><img src="img/${l.id}.webp" alt=""><div><b>${c.full}</b><br>Pack of ${l.n}${edit ? `<br><span class="qty"><button data-line="${i}" data-d="-1" aria-label="Remove one ${c.full} pack">&minus;</button><b>${l.q}</b><button data-line="${i}" data-d="1" aria-label="Add one ${c.full} pack">+</button></span>` : ` &times; ${l.q}`}</div><b>${rs(price(l))}</b></div>`; }).join('');
const sums = () => `<p class="sum"><span>Cookies</span><span>${rs(total())}</span></p><p class="sum"><span>Delivery</span><span>${rs(FEE)}</span></p><p class="sum tot"><span>Total</span><span>${rs(total() + FEE)}</span></p>`;
function drawCart() {
  try { localStorage.setItem('oaties-cart', JSON.stringify(cart)); } catch {}
  $('#count').textContent = cart.reduce((s, l) => s + l.q, 0);
  $('#lines').innerHTML = cart.length ? lineHTML(true) + sums() + '<a class="btn dark wide" href="#checkout"><span>Go to checkout</span></a>'
    : '<div class="empty"><img src="img/sweet_top.webp" alt=""><p>No cookies in here yet.</p><a class="btn dark" href="#menu"><span>See the menu</span></a></div>';
  $('#summary').innerHTML = `<h2>Your order</h2>` + (cart.length ? lineHTML(false) + `<p class="sum"><span>Delivery day</span><span>${day || 'Not chosen yet'}</span></p>` + sums() : '<p>Your cart is empty. Add a pack from the menu to check out.</p><p><a class="btn gold" style="margin-top:18px" href="#menu"><span>See the menu</span></a></p>');
  $('#placelabel').textContent = cart.length ? `Place order, ${rs(total() + FEE)}` : 'Place order';
}

// ---------- Cart ----------
const body = document.body, drawer = $('#drawer'); let back = null;
function openCart(on) {
  if (on === body.classList.contains('open')) return;
  body.classList.toggle('open', on); drawer.inert = !on; $('main').inert = on;
  if (on) { back = document.activeElement; $('#dclose').focus({ preventScroll: true }); } else back?.focus?.({ preventScroll: true });
}
$('#cartbtn').onclick = () => openCart(true); $('#dclose').onclick = $('#shade').onclick = () => openCart(false);
addEventListener('keydown', e => { if (e.key === 'Escape') openCart(false);
  if (e.key === 'Tab' && body.classList.contains('open')) { const f = $$('button,a', drawer), a = document.activeElement; if (e.shiftKey && a === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); } } });
function fly(img) { // the cookie jumps from its poster into the cart
  const to = $('#cartbtn'), done = () => { to.classList.remove('bump'); void to.offsetWidth; to.classList.add('bump'); };
  if (mq.matches || !img) return done();
  const a = img.getBoundingClientRect(), b = to.getBoundingClientRect(), s = Math.min(a.width, 260), c = new Image();
  c.src = img.src; c.className = 'fly'; c.style.width = s + 'px'; body.append(c);
  const x0 = a.left + a.width / 2 - s / 2, y0 = a.top + a.height / 2 - s / 2, x1 = b.left + b.width / 2 - s / 2, y1 = b.top + b.height / 2 - s / 2, k = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; k.push({ transform: `translate(${lerp(x0, x1, t)}px,${lerp(y0, y1, t * t) - Math.sin(t * Math.PI) * 90}px) rotate(${t * 300}deg) scale(${lerp(1, .12, t)})` }); }
  c.animate(k, { duration: 750, easing: 'cubic-bezier(.45,0,.7,1)' }).onfinish = () => { c.remove(); done(); };
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-add],[data-q],[data-line],[data-day],[data-to],[data-tab]'); if (!t) return; const d = t.dataset;
  if (d.add) {
    const row = t.closest('.row'), n = +(d.n || $('.pack input:checked', row).value), q = row ? +$('.buy .qty b', row).textContent : 1, l = cart.find(x => x.id === d.add && x.n === n);
    l ? l.q = Math.min(20, l.q + q) : cart.push({ id: d.add, n, q }); drawCart(); fly($('[data-spin]', t.closest('article')));
    const s = $('span', t); s.textContent = 'Added'; clearTimeout(t._t); t._t = setTimeout(() => s.textContent = 'Add to cart', 1400);
  } else if (d.q) { const b = $('b', t.parentNode); b.textContent = clamp(+b.textContent + +d.q, 1, 20); }
  else if (d.line) { const i = +d.line, l = cart[i], dd = d.d; l.q = Math.min(20, l.q + +dd); if (l.q < 1) cart.splice(i, 1); drawCart(); ($(`[data-line="${i}"][data-d="${dd}"]`) || $('#dclose')).focus(); }
  else if (d.day) { day = d.day; drawDays(); drawCart(); $('#e-day').textContent = ''; $(`[data-day="${day}"]`).focus(); }
  else if (d.to) want = d.to;
  else if (d.tab) build(d.tab);
});

// ---------- Pages ----------
let want = '', shown = '', first = true;
const PAGES = ['home', 'menu', 'about', 'checkout', 'order'];
function swap(p) {
  shown = p; $$('.page').forEach(s => s.hidden = s.dataset.page !== p);
  $$('[data-nav]').forEach(a => a.dataset.nav === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const w = want && $('#c-' + want); want = '';
  if (w) w.scrollIntoView(); else scrollTo(0, 0);
  if (!first) $('main').focus({ preventScroll: true }); measure();
}
async function route() {
  let p = location.hash.slice(1) || 'home'; if (p === 'main') return; if (!PAGES.includes(p) || (p === 'order' && !order)) p = 'home';
  openCart(false); if (p === shown) { if (want) { $('#c-' + want)?.scrollIntoView(); want = ''; } return; }
  if (first || mq.matches) { swap(p); first = false; return; }
  const w = $('#wipe'), o = { duration: 420, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' };
  try { await w.animate([{ transform: 'translateY(101%)' }, { transform: 'none' }], o).finished; } catch {}
  swap(p); w.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { ...o, duration: 560 });
}
addEventListener('hashchange', route);

// ---------- Checkout ----------
const F = { name: v => v.trim() ? '' : 'Enter your name.', phone: v => /^(?:0|\+?94)\d{9}$/.test(v.replace(/[\s-]/g, '')) ? '' : 'Enter a Sri Lankan phone number, like 077 123 4567.', area: v => v ? '' : 'Choose Colombo or Gampaha.', addr: v => v.trim().length > 5 ? '' : 'Enter the address to deliver to.' };
for (const k in F) { const el = $('#f-' + k); el.setAttribute('aria-describedby', 'e-' + k); el.addEventListener('input', () => { $('#e-' + k).textContent = ''; el.removeAttribute('aria-invalid'); }); }
$('#form').onsubmit = e => {
  e.preventDefault(); if (!cart.length) { openCart(true); return; } let bad = null;
  if (!day) { $('#e-day').textContent = 'Choose a delivery day.'; bad = $('[data-day]'); }
  for (const k in F) { const el = $('#f-' + k), m = F[k](el.value); $('#e-' + k).textContent = m; if (m) { el.setAttribute('aria-invalid', 'true'); bad ??= el; } }
  if (bad) { bad.focus(); return; }
  order = { no: 'OAT-1042', name: $('#f-name').value.trim(), day, pay: $('#p-bank').checked ? 'bank' : 'cod', total: total() + FEE };
  cart = []; drawCart(); drawOrder(); location.hash = 'order';
};
function drawOrder() {
  const o = order;
  $('#done').innerHTML = `<h1>Thank you, ${esc(o.name.split(' ')[0])}</h1><p>Order <b>${o.no}</b> is in for <b>${o.day}</b>. The total is <b>${rs(o.total)}</b>, delivery included.</p>
  <ol class="track">${['Received', 'Confirmed', 'Baking', 'On the way', 'Delivered'].map((s, i) => `<li class="${i ? '' : 'on'}" ${i ? '' : 'aria-current="step"'}>${s}</li>`).join('')}</ol>
  ${o.pay === 'bank' ? `<div class="slip"><h2>Send your transfer slip</h2><p>Transfer ${rs(o.total)} and use ${o.no} as the reference. Anavi's bank details will appear here.</p><label class="btn dark"><span id="slipname">Choose slip photo or PDF</span><input type="file" id="slip" accept="image/*,.pdf"></label><p id="slipmsg" aria-live="polite"></p></div>`
    : `<div class="slip"><h2>Pay when it arrives</h2><p>Have ${rs(o.total)} ready in cash on ${o.day}. Anavi will call to confirm before she bakes.</p></div>`}
  <p class="fine">Design preview: this order is a sample and nothing was sent.</p>`;
  const s = $('#slip'); if (s) s.onchange = () => { if (s.files[0]) { $('#slipname').textContent = 'Choose a different file'; $('#slipmsg').textContent = `${s.files[0].name} added. On the live site, Anavi would check it next.`; } };
}

// ---------- Exploded cookie ----------
const stage = $('#stage'); let parts = [], cur = 'granola';
$('#tabs').innerHTML = COOKIES.map(c => `<button data-tab="${c.id}">${c.name}</button>`).join('');
function build(id) {
  cur = id; const c = by(id); $$('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === id)); $('#also').textContent = c.also;
  const n = c.show.length, side = n - n % 2, rows = side / 2, mid = n % 2 ? c.show.find(x => x[1] === 'Honey' || x[1] === 'Dark chocolate') : null, ring = c.show.filter(x => x !== mid); parts = [];
  const add = (html, o) => { const d = document.createElement('div'); d.className = o.cls; d.innerHTML = html; stage.append(d); parts.push({ el: d, ...o }); };
  stage.textContent = '';
  add(`<img src="img/${id}_base.webp" alt="">`, { cls: 'ck', y: .315, x: 0, z: .2, k: 1 });
  // labelled ingredients run down both sides, loose pieces fall through the middle
  ring.forEach(([i, label], j) => { const r = j >> 1, right = j % 2;
    add(`<img src="img/${i}.webp" alt=""><span>${label}</span>`, { cls: 'it', x: right ? .74 : -.74, y: (rows === 1 ? 0 : lerp(-.31, .27, r / (rows - 1))) + (right ? .03 : -.01), r: (right ? 1 : -1) * 12 + (r % 2 ? 8 : -6), z: 1 + ((j * 7) % 3) * .35, k: 1, rows }); });
  if (mid) add(`<img src="img/${mid[0]}.webp" alt=""><span>${mid[1]}</span>`, { cls: 'it', x: 0, y: -.015, r: 6, z: 1.3, k: .9, rows });
  const pool = c.show.flatMap(([i]) => /oat|choc/.test(i) ? [i, i.slice(0, -1) + 1, i.slice(0, -1) + 2] : /seed|almond|cran/.test(i) ? [i] : []);
  [[-.3, -.045], [.29, -.06], [-.23, .1], [.25, .085], [-.02, -.07], [.03, .06], [-.13, .02]].slice(0, mid ? 4 : 7).forEach(([x, y], j) => add(`<img src="img/${pool[j % pool.length]}.webp" alt="">`, { cls: 'it bit', x, y: mid && y > 0 ? y + .035 : y, r: 47 * j - 80, z: .6 + (j % 3) * .4, k: .42 + (j % 3) * .07 }));
  add(`<img src="img/${id}_top.webp" alt="${c.full}, split open to show its ingredients">`, { cls: 'ck', y: -.30, x: 0, z: 1.4, k: 1, top: 1 });
  parts.forEach(p => { p.img = $('img', p.el); p.lab = $('span', p.el); if (p.top) p.el.style.zIndex = 3; });
  measure(); pop = mq.matches ? 1 : 0;
}
let pop = 1, SW = 0, SH = 0, C = 0, laneW = 0, step = 0, mx = 0, my = 0, tx = 0, ty = 0, off = 0, lastY = scrollY, vel = 0;

// ---------- Hero lane ----------
const lane = $('#lane'), order4 = ['simply', 'granola', 'sweet', 'homely'];
lane.innerHTML = [...order4, ...order4].map((id, i) => `<a href="#menu" data-to="${id}" ${i > 3 ? 'tabindex="-1" aria-hidden="true"' : `aria-label="${by(id).full}"`} draggable="false"><img src="img/${id}_top.webp" alt="" draggable="false"></a>`).join('');
const riders = $$('a', lane);
function measure() {
  SW = stage.clientWidth; SH = stage.clientHeight; C = Math.min(SW * .54, SH * .45, 470);
  const rows = Math.max(1, ...parts.map(p => p.rows || 1)), S = Math.min(SW * .19, SH * (rows > 3 ? .115 : .15), 150);
  stage.style.setProperty('--c', C + 'px'); stage.style.setProperty('--s', S + 'px');
  const H = $('#hero').clientHeight, narrow = innerWidth < 821, cw = Math.min(innerWidth * (narrow ? .86 : .40), H * (narrow ? .5 : .62));
  lane.style.setProperty('--cw', cw + 'px'); laneW = cw; step = cw * (narrow ? 1.12 : 1.16);
}
addEventListener('resize', measure);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

// ---------- Tilt and magnetic buttons (mouse only) ----------
$$('[data-tilt]').forEach(el => { const inn = $('.in', el);
  el.addEventListener('pointermove', e => { if (mq.matches || e.pointerType !== 'mouse') return; const r = el.getBoundingClientRect(); el._x = (e.clientX - r.left) / r.width * 2 - 1; el._y = (e.clientY - r.top) / r.height * 2 - 1; inn.style.transform = `rotateY(${el._x * 7}deg) rotateX(${-el._y * 6}deg)`; });
  el.addEventListener('pointerleave', () => { el._x = el._y = 0; inn.style.transform = ''; }); });
document.addEventListener('pointermove', e => {
  if (!fine.matches || mq.matches) return;
  for (const b of $$('[data-mag]')) { const r = b.getBoundingClientRect(); if (!r.width) continue;
    const ox = b._mx || 0, oy = b._my || 0, dx = e.clientX - (r.left - ox + r.width / 2), dy = e.clientY - (r.top - oy + r.height / 2);
    const near = Math.abs(dx) < r.width / 2 + 34 && Math.abs(dy) < r.height / 2 + 34; if (!near && !b._mx && !b._my) continue;
    b._mx = near ? dx * .28 : 0; b._my = near ? dy * .38 : 0; b.style.transform = near ? `translate(${b._mx}px,${b._my}px)` : ''; const s = $('span', b); if (s) s.style.transform = near ? `translate(${b._mx * .35}px,${b._my * .35}px)` : ''; }
}, { passive: true });

// ---------- One frame loop drives everything ----------
const tops = $$('.hero .top span'), bots = $$('.hero .bot span'), pars = $$('[data-par]').map(el => ({ el, spin: $('[data-spin]', el), bits: $$('.pb', el), x: 0, y: 0 })), apart = $('#apart'), logo = $('#spinlogo');
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
let last = 0;
function frame(t) {
  const dt = Math.min(50, t - last || 16); last = t; const still = mq.matches, vh = innerHeight, sy = scrollY;
  vel = lerp(vel, sy - lastY, .15); lastY = sy; mx = lerp(mx, tx, .07); my = lerp(my, ty, .07); pop = lerp(pop, 1, .09);
  if (shown === 'home') {
    if (sy < vh * 1.2) {
      if (!still) off += dt * .045 * (laneW / 420 + .35) + Math.abs(vel) * .5; const span = step * riders.length, k = clamp(sy / vh);
      riders.forEach((r, i) => { let x = ((i * step - off + step * .35) % span + span) % span - step * 1.0; const c = (x + laneW / 2) / innerWidth - .5;
        r.style.transform = `translate3d(${x}px,${(still ? 0 : Math.sin(t / 1400 + i * 1.7) * 9) + my * 12}px,0) rotate(${-27 + c * 26 + (still ? 0 : Math.sin(t / 2100 + i) * 3)}deg) scale(${1 + k * .16})`; });
      if (!still) { tops.forEach((s, i) => s.style.transform = `translate3d(${mx * -8}px,${k * -(30 + i * 16)}px,0)`); bots.forEach((s, i) => s.style.transform = `translate3d(${mx * 8}px,${k * (20 + (5 - i) * 16)}px,0)`); }
    }
    const r = apart.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) {
      const p = still ? 1 : clamp(-(r.top - 68 - vh * .12) / (r.height - vh) * 1.28), e = ease(p) * lerp(.25, 1, pop), W = Math.min(SW, 900) / 2, nar = clamp((SW - 380) / 420);
      parts.forEach((q, i) => { const bob = still ? 0 : Math.sin(t / 1300 + i * 1.3) * 5 * e * q.z;
        if (q.r === undefined) { q.el.style.transform = `translate3d(${mx * q.z * 14 * e * nar}px,${lerp(q.top ? 0 : C * .1, q.y * SH, e) + bob * .7 + SH * .02}px,0) rotate(${q.top ? lerp(-10, -3, e) : lerp(-10, 2, e)}deg)`; return; }
        const ee = clamp(e * 1.15 - (q.k < 1 ? .15 : 0)); q.el.style.transform = `translate3d(${q.x * W * lerp(.12, 1, ee) + mx * q.z * 20 * e * nar}px,${lerp(C * .05, q.y * SH, ee) + bob + my * q.z * 8 * e}px,0) scale(${lerp(.15, 1, ee) * q.k})`;
        q.img.style.transform = `rotate(${q.r + (1 - ee) * 220 * (i % 2 ? 1 : -1)}deg)`; if (q.lab) q.lab.style.opacity = clamp((ee - .72) * 5); });
    }
    if (!still) { const l = logo.getBoundingClientRect(); if (l.top < vh && l.bottom > 0) logo.style.transform = `rotate(${(l.top / vh - .4) * 26}deg)`; }
  }
  if (shown === 'home' || shown === 'menu') for (const p of pars) {
    const r = p.el.getBoundingClientRect(); if (!r.width || r.top > vh + 80 || r.bottom < -80) continue;
    const s = still ? 0 : clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1); p.x = lerp(p.x, p.el._x || 0, .1); p.y = lerp(p.y, p.el._y || 0, .1);
    p.spin.style.transform = `translate3d(${p.x * 14}px,${s * -34 + p.y * 12}px,60px) rotate(${s * 55 + p.x * 6}deg)`;
    p.bits.forEach((b, i) => { const z = +b.dataset.z; b.style.transform = `translate3d(${p.x * 20 * z}px,${s * 70 * z + p.y * 16 * z + (still ? 0 : Math.sin(t / 1200 + i * 2) * 5)}px,${70 + z * 30}px) rotate(${s * 70 * (i % 2 ? 1 : -1) + p.x * 10}deg)`; });
  }
  requestAnimationFrame(frame);
}
build('granola'); drawDays(); drawCart();
// keep a half-filled checkout if the page updates while open
const ids = ['f-name', 'f-phone', 'f-area', 'f-addr', 'f-note'], hot = window.claude?.hot;
hot?.snapshot?.(() => ({ day, cod: $('#p-cod').checked, f: ids.map(i => $('#' + i).value) }));
const boot = d => { if (d?.f) { day = DAYS.some(x => x.left && x.label === d.day) ? d.day : ''; ids.forEach((i, n) => $('#' + i).value = d.f[n] || ''); $('#p-cod').checked = !!d.cod; $('#p-bank').checked = !d.cod; drawDays(); drawCart(); } };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
route(); requestAnimationFrame(frame); document.fonts?.ready.then(measure);
}
