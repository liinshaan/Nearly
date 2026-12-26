/**
 * The six animated scenes. Each one draws the same progress (0 to 1) in its own way.
 */
const mixColors = (a, b, p) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - p) + parseInt(b.slice(i, i + 2), 16) * p)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

const seededRandom = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647,
  ramp = (p, a, b) => clamp((p - a) / (b - a), 0, 1),
  round1 = (n) => Math.round(n * 10) / 10;

const skyGradient = (id, a, b, W, H) =>
  `<defs><linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id}s)"/>`;

const starField = (W, H, n, o) => {
  const r = seededRandom(7);
  return o <= 0
    ? ''
    : `<g opacity="${o}">${[...Array(n)].map((_, i) => `<circle class="${i % 4 ? '' : 'tw'}" cx="${(r() * W) | 0}" cy="${(r() * H * 0.75) | 0}" r="${round1(0.5 + r() * 1.1)}" fill="#fff" opacity="${round1(0.3 + r() * 0.6)}"/>`).join('')}</g>`;
};

const mistBands = (W, y, o, n, c = '#fff') =>
  o <= 0
    ? ''
    : [...Array(n)]
        .map(
          (_, i) =>
            `<g class="dr" style="animation-delay:-${i * 3}s"><rect x="${W * ((i * 0.37) % 1) - W * 0.2}" y="${y + i * 15}" width="${W * 0.6}" height="${20 + (i % 3) * 8}" rx="16" fill="${c}" opacity="${round1(o * (0.5 - (i % 3) * 0.1) * 100) / 100}"/></g>`,
        )
        .join('');

const bezier = (a, b, c, d) => (q) => {
  const u = 1 - q,
    f = (k) => u * u * u * a[k] + 3 * u * u * q * b[k] + 3 * u * q * q * c[k] + q * q * q * d[k];
  return { x: f(0), y: f(1) };
};

const TRAVELLERS = {
  rocket:
    '<path d="M-7 12L-14 21L-7 19ZM7 12L14 21L7 19Z" fill="#e8361f"/><path d="M0 -26C9 -17 10 2 7 19H-7C-10 2 -9 -17 0 -26Z" fill="#fff"/><path d="M0 -26C9 -17 10 2 7 19H1C4 2 4 -15 0 -26Z" fill="#c8c4d0"/><path d="M0 -26C4 -22 6 -17 7.500 -12H-7.500C-6 -17 -4 -22 0 -26Z" fill="#e8361f"/><circle cy="-3" r="4" fill="#1a171e" stroke="#8f8a9a" stroke-width="1.500"/>',
  boat: '<path d="M-2 -34V0" stroke="#d8c7ad" stroke-width="2.500"/><path d="M1 -32C14 -24 18 -12 18 -5H1Z" fill="#fff"/><path d="M-5 -27C-13 -18 -16 -10 -16 -5H-5Z" fill="#dfe6ea"/><path d="M-20 -2H22L15 9H-14Z" fill="#c8452f"/><path d="M-20 -2H22L20 2H-18Z" fill="#f3e6d0"/>',
  climber:
    '<circle cx="1" cy="-29" r="5" fill="#f1c9a5"/><path d="M-5 -31A6 6 0 0 1 7 -31Z" fill="#e8361f"/><path d="M-1 -24L2 -10" stroke="#f4b63f" stroke-width="8" stroke-linecap="round"/><rect x="-12" y="-25" width="8" height="14" rx="3" fill="#35566f"/><path d="M1 -9L-5 0M2 -9L9 -5L9 0" stroke="#232a33" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M1 -21L12 -17M13 -24L15 0" stroke="#e9dfd0" stroke-width="2" stroke-linecap="round"/>',
};

const SCENE_ICONS = {
  rocket: `<g transform="rotate(90) translate(0 2)">${TRAVELLERS.rocket}</g>`,
  lighthouse: `<g transform="translate(0 12)">${TRAVELLERS.boat}</g>`,
  climb: `<g transform="translate(0 16)">${TRAVELLERS.climber}</g>`,
  bonsai:
    '<path d="M0 12C-6 4 5 0 0 -8" stroke="#a9764c" stroke-width="4" fill="none"/><path d="M-11 11H11L8 20H-8Z" fill="#b5533c"/><ellipse cx="-7" cy="-7" rx="10" ry="6" fill="#5fae6a"/><ellipse cx="6" cy="-13" rx="12" ry="7" fill="#7cc67f"/>',
  reef: '<path d="M-10 0C-2 -11 12 -9 18 0C12 9 -2 11 -10 0L-20 -8V8Z" fill="#ff9a3d"/><path d="M2 -8Q6 0 2 8" stroke="#fff" stroke-width="4" fill="none"/><circle cx="11" cy="-2" r="2" fill="#18171b"/>',
  origami:
    '<path d="M-20 -8L-3 4L0 12Z" fill="#d9d0c8"/><path d="M4 4L14 -13L6 12Z" fill="#efe8e0"/><path d="M14 -13L21 -8L12 -9Z" fill="#e8361f"/><path d="M-5 5L6 -20L7 5Z" fill="#c9beb4"/><path d="M-7 5L-9 -21L5 6Z" fill="#fff"/><path d="M-7 5H7L0 14Z" fill="#e6ddd4"/>',
};

const summitFlag = (x, y, o) =>
  o <= 0
    ? ''
    : `<g opacity="${o}"><path d="M${x} ${y}V${y - 30}" stroke="#fff" stroke-width="2.500"/><path d="M${x + 1} ${y - 30}L${x + 22} ${y - 24}L${x + 1} ${y - 17}Z" fill="#e8361f"/></g>`;

const SCENES = {
  rocket(W, H, p, m, id) {
    const x0 = m ? 44 : 90,
      y0 = H - 44,
      mr = m ? 46 : Math.min(84, H * 0.4),
      mx = W - mr * 0.45,
      my = mr * 0.75,
      x1 = mx - mr * 0.86,
      y1 = my + mr * 0.52,
      at = bezier([x0, y0], [x0 + W * 0.22, H * 0.22], [W * 0.5, H * 0.95], [x1, y1]);
    const a = at(p),
      b = at(Math.min(1, p + 0.01)),
      c = at(Math.max(0, p - 0.01)),
      an = p ? (Math.atan2(b.y - c.y, b.x - c.x) * 180) / Math.PI + 90 : 0;
    return {
      at,
      f: a,
      tx: m ? 16 : 150,
      back:
        skyGradient(
          id,
          mixColors('#1a171e', '#1b2147', p),
          mixColors('#55404f', '#a05a55', p),
          W,
          H,
        ) +
        starField(W, H, m ? 45 : 110, 1) +
        `<circle cx="${mx}" cy="${my}" r="${mr * 1.25}" fill="#fff" opacity="${round1(p * 12) / 100}"/><defs><linearGradient id="${id}m" x2="1" y2="1"><stop stop-color="#f4f2f0"/><stop offset="1" stop-color="#a9a4ab"/></linearGradient><clipPath id="${id}c"><circle cx="${mx}" cy="${my}" r="${mr}"/></clipPath></defs><circle cx="${mx}" cy="${my}" r="${mr}" fill="url(#${id}m)"/><g clip-path="url(#${id}c)" fill="#8f8a92" opacity=".55"><circle cx="${mx - mr * 0.4}" cy="${my - mr * 0.25}" r="${mr * 0.2}"/><circle cx="${mx + mr * 0.1}" cy="${my + mr * 0.3}" r="${mr * 0.27}"/><circle cx="${mx - mr * 0.5}" cy="${my + mr * 0.3}" r="${mr * 0.1}"/><circle cx="${mx + mr * 0.05}" cy="${my - mr * 0.5}" r="${mr * 0.12}"/></g>` +
        `<path d="M0 ${H - 18}Q${W * 0.2} ${H - 34} ${W * 0.45} ${H - 14}T${W} ${H - 20}V${H}H0Z" fill="#2b2430"/><path d="M0 ${H - 10}Q${W * 0.3} ${H - 22} ${W} ${H - 6}V${H}H0Z" fill="#141217"/><path d="M${x0 - 25} ${H - 18}V${H - 80}H${x0 - 15}V${H - 18}M${x0 - 25} ${H - 30}l10-12m-10 0l10 12M${x0 - 25} ${H - 52}l10-12m-10 0l10 12M${x0 - 15} ${H - 62}H${x0 - 8}" fill="none" stroke="#a49aa9" stroke-width="2"/><rect x="${x0 - 32}" y="${H - 24}" width="52" height="8" fill="#a49aa9"/>`,
      front: `<g transform="translate(${round1(a.x)} ${round1(a.y)}) rotate(${round1(an)}) scale(${m ? 0.8 : 1})">${p && p < 1 ? '<path class="fl" d="M-5 20Q0 46 5 20Z" fill="#ffc861"/>' : ''}${TRAVELLERS.rocket}</g>`,
    };
  },
  lighthouse(W, H, p, m, id) {
    const sea = H * 0.6,
      lx = W - (m ? 48 : 110),
      k = m ? 0.72 : 1,
      ly = sea - 96 * k,
      at = bezier(
        [m ? 34 : 80, H * 0.79],
        [W * 0.3, H * 0.72],
        [W * 0.5, H * 0.84],
        [lx - (m ? 46 : 90), H * 0.7],
      ),
      a = at(p),
      len = W * (0.14 + 0.4 * p);
    return {
      at,
      f: a,
      tx: m ? 16 : 36,
      back:
        skyGradient(
          id,
          mixColors('#4d555b', '#121d3d', p),
          mixColors('#6b7377', '#3d4f7d', p),
          W,
          H,
        ) +
        starField(W, H, m ? 40 : 90, ramp(p, 0.35, 0.9)) +
        `<defs><linearGradient id="${id}b" x1="1" x2="0"><stop stop-color="#ffe9a8" stop-opacity="${round1((0.25 + 0.6 * p) * 100) / 100}"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient></defs><path class="bm" d="M${lx} ${ly}L${lx - len} ${ly - 30 - 26 * p}V${ly + 34 + 40 * p}Z" fill="url(#${id}b)"/>` +
        `<rect y="${sea}" width="${W}" height="${H - sea}" fill="${mixColors('#3b454a', '#123d5c', p)}"/>${[...Array(7)].map((_, i) => `<path class="dr" style="animation-delay:-${i}s" d="M${W * ((i * 0.29) % 1)} ${sea + 8 + (i * (H - sea)) / 8}h${50 + (i % 3) * 30}" stroke="#fff" stroke-opacity="${round1((0.08 + 0.14 * p) * 100) / 100}" stroke-width="2" stroke-linecap="round"/>`).join('')}` +
        `<path d="M${lx - 70 * k} ${sea + 12}Q${lx - 40 * k} ${sea - 20} ${lx} ${sea - 18}T${W + 10} ${sea - 26}V${sea + 26}Q${lx} ${sea + 22} ${lx - 70 * k} ${sea + 12}Z" fill="#23292d"/><g transform="translate(${lx} ${sea - 16}) scale(${k})"><path d="M-14 0L-9 -68H9L14 0Z" fill="#f1ece4"/><path d="M-12.500 -20L-11 -40H11L12.500 -20Z" fill="#c8452f"/><path d="M3 0L2 -68H9L14 0Z" fill="#000" opacity=".16"/><rect x="-13" y="-73" width="26" height="6" fill="#2d3338"/><rect x="-8" y="-88" width="16" height="16" fill="${mixColors('#8b8873', '#fff0b0', p)}"/><path d="M-11 -88L0 -99L11 -88Z" fill="#2d3338"/></g><circle cx="${lx}" cy="${ly}" r="${(10 + 22 * p) * k}" fill="#ffe9a8" opacity="${round1((0.1 + 0.35 * p) * 100) / 100}"/>` +
        mistBands(W, sea - 38, 1 - p * 1.15, 5, '#aeb6b9'),
      front: `<g transform="translate(${round1(a.x)} ${round1(a.y)}) scale(${m ? 0.8 : 1})"><g class="bb">${TRAVELLERS.boat}</g></g>`,
    };
  },
  climb(W, H, p, m, id) {
    const A = [m ? 30 : 70, H - 34],
      Bp = [W * 0.36, H * 0.86],
      Cp = [W * 0.52, H * 0.5],
      Dp = [W * (m ? 0.8 : 0.78), H * (m ? 0.36 : 0.24)],
      at = bezier(A, Bp, Cp, Dp),
      a = at(p),
      [sx, sy] = Dp;
    const face = `M0 ${H}V${H - 26}L${A[0]} ${A[1]}C${Bp} ${Cp} ${Dp}L${sx + W * 0.07} ${sy + H * 0.18}L${sx + W * 0.12} ${sy + H * 0.2}L${W} ${H * 0.72}V${H}Z`;
    return {
      at,
      f: a,
      up: 1,
      tx: m ? 16 : 36,
      back:
        skyGradient(
          id,
          mixColors('#56606b', '#1c4b8f', p),
          mixColors('#77808a', '#e0906f', p),
          W,
          H,
        ) +
        `<circle cx="${W * 0.6}" cy="${H * (0.8 - 0.45 * p)}" r="${m ? 18 : 26}" fill="#ffe2ae" opacity="${round1(ramp(p, 0.1, 0.8) * 100) / 100}"/>` +
        `<path d="M0 ${H * 0.72}L${W * 0.14} ${H * 0.5}L${W * 0.26} ${H * 0.68}L${W * 0.4} ${H * 0.44}L${W * 0.58} ${H * 0.7}L${W * 0.9} ${H * 0.42}L${W} ${H * 0.55}V${H}H0Z" fill="${mixColors('#69737c', '#4a628e', p)}"/><path d="${face}" fill="${mixColors('#38424b', '#2b3c55', p)}"/><path d="M${sx} ${sy}L${sx - W * 0.055} ${sy + H * 0.14}L${sx - W * 0.02} ${sy + H * 0.12}L${sx + W * 0.005} ${sy + H * 0.2}L${sx + W * 0.03} ${sy + H * 0.13}L${sx + W * 0.07} ${sy + H * 0.18}Z" fill="#f3f5f7"/><path d="M${sx} ${sy}L${sx + W * 0.005} ${sy + H * 0.2}L${sx + W * 0.03} ${sy + H * 0.13}L${sx + W * 0.07} ${sy + H * 0.18}Z" fill="#c3cdd8"/><path d="M${sx} ${sy}L${sx + W * 0.07} ${sy + H * 0.18}L${sx + W * 0.12} ${sy + H * 0.2}L${W} ${H * 0.72}V${H}H${sx + W * 0.04}L${sx + W * 0.005} ${sy + H * 0.2}Z" fill="#000" opacity=".16"/>` +
        `<path d="M${A[0] - 24} ${H - 30}L${A[0] - 10} ${H - 52}L${A[0] + 6} ${H - 31}Z" fill="#f4b63f"/><path d="M${A[0] - 10} ${H - 52}L${A[0] - 13} ${H - 31}H${A[0] - 5}Z" fill="#7b4d16"/>` +
        summitFlag(sx, sy, ramp(p, 0.97, 1)),
      front:
        `<g transform="translate(${round1(a.x - (p > 0.97 ? 14 : 0))} ${round1(a.y)}) scale(${m ? 0.75 : 0.95})">${TRAVELLERS.climber}</g>` +
        mistBands(W, H * 0.5, (1 - p) * 0.55, 4) +
        mistBands(W, H * 0.86, ramp(p, 0.5, 1) * 1.2, 3),
    };
  },
  bonsai(W, H, p, m, id) {
    const x = W * (m ? 0.72 : 0.7),
      y = H - 66,
      k = H / 200,
      r = seededRandom(11),
      wood = [],
      leaf = [],
      tips = [];
    const grow = (x, y, an, len, w, d, b) => {
      const g = ramp(p, b, b + 0.16);
      if (g <= 0) return;
      const e = an + (r() - 0.5) * 0.35,
        X = x + Math.cos(e) * len * g,
        Yy = y + Math.sin(e) * len * g,
        cx = x + Math.cos(an - 0.5) * len * g * 0.5,
        cy = y + Math.sin(an - 0.5) * len * g * 0.5;
      wood.push(
        `<path d="M${round1(x)} ${round1(y)}Q${round1(cx)} ${round1(cy)} ${round1(X)} ${round1(Yy)}" stroke-width="${round1(w * (0.35 + 0.65 * ramp(p, b, 1)))}"/>`,
      );
      if (d < 4) {
        grow(X, Yy, e - 0.62 - r() * 0.3, len * 0.74, w * 0.62, d + 1, b + 0.08);
        grow(X, Yy, e + 0.6 + r() * 0.35, len * 0.72, w * 0.6, d + 1, b + 0.1);
      }
      if (d > 1) tips.push([X, Yy, d, b]);
    };
    grow(x, y, -1.9, 34 * k, 15 * k, 0, 0.06);
    tips.forEach(([a, b, d, t], i) => {
      const s = ramp(p, t + 0.04, t + 0.42) * (13 + (i % 3) * 3) * k;
      if (s <= 0) return;
      leaf.push(
        `<ellipse cx="${round1(a)}" cy="${round1(b)}" rx="${round1(s * 1.35)}" ry="${round1(s * 0.78)}" fill="${['#2f7d4f', '#3f9660', '#5bb274', '#86cb86'][i % 4]}"/>`,
      );
    });
    const fl = ramp(p, 0.82, 1);
    if (fl)
      tips.forEach(([a, b], i) => {
        if (i % 2)
          leaf.push(
            `<circle cx="${round1(a + ((i % 5) - 2) * 4)}" cy="${round1(b - 4)}" r="${round1(3.6 * fl * k)}" fill="${i % 4 == 1 ? '#ffd3de' : '#fff'}"/>`,
          );
      });
    const dew = ramp(p, 0.2, 0.35) * (1 - ramp(p, 0.7, 0.85)),
      gl = 1 - ramp(p, 0.08, 0.2);
    return {
      f: { x, y: y - 50 * k },
      tx: m ? 16 : 36,
      back:
        skyGradient(
          id,
          mixColors('#4b423b', '#1d4a48', p),
          mixColors('#6a5a4a', '#4f8069', p),
          W,
          H,
        ) +
        `<circle cx="${x}" cy="${H * 0.46}" r="${H * 0.42}" fill="${mixColors('#8a7760', '#f6e3a8', p)}" opacity="${round1((0.18 + 0.3 * p) * 100) / 100}"/><rect y="${H - 40}" width="${W}" height="40" fill="${mixColors('#3a312a', '#2b3a35', p)}"/>`,
      front:
        `<ellipse cx="${x}" cy="${H - 37}" rx="${64 * k}" ry="6" fill="#000" opacity=".25"/><g stroke="${mixColors('#7a6047', '#6f4a30', p)}" fill="none" stroke-linecap="round">${wood.join('')}</g><g class="sw" style="transform-origin:${x}px ${y}px">${leaf.join('')}</g>${
          dew
            ? tips
                .filter((_, i) => i % 3 == 0)
                .map(
                  ([a, b]) =>
                    `<circle cx="${round1(a + 5)}" cy="${round1(b + 6)}" r="2.200" fill="#cfefff" opacity="${dew}"/>`,
                )
                .join('')
            : ''
        }` +
        `<ellipse cx="${x}" cy="${y + 1}" rx="${46 * k}" ry="7" fill="${mixColors('#a58d6d', '#4a3222', ramp(p, 0, 0.4))}"/><path d="M${x - 52 * k} ${y}H${x + 52 * k}L${x + 42 * k} ${H - 38}H${x - 42 * k}Z" fill="#a34a35"/><path d="M${x - 56 * k} ${y - 3}H${x + 56 * k}V${y + 5}H${x - 56 * k}Z" fill="#bf5d44"/><path d="M${x + 14 * k} ${y + 5}H${x + 52 * k}L${x + 42 * k} ${H - 38}H${x + 10 * k}Z" fill="#000" opacity=".14"/>` +
        (gl > 0
          ? `<g opacity="${gl}"><path d="M${x - 9} ${y - 4}Q${x} ${y - 15} ${x + 9} ${y - 4}Z" fill="#c99a5b"/><path d="M${x - 36 * k} ${y - 3}V${y - 52 * k}A${36 * k} ${36 * k} 0 0 1 ${x + 36 * k} ${y - 52 * k}V${y - 3}" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".6" stroke-width="2"/></g>`
          : ''),
    };
  },
  reef(W, H, p, m, id) {
    const r = seededRandom(5),
      fl = H - 46,
      x0 = m ? W * 0.08 : W * 0.28,
      w = W - x0 - 16,
      col = ['#ff6f61', '#ffb347', '#e85d9e', '#9b6bd6', '#ffd25e', '#4fc3b0'];
    const coral = [...Array(m ? 6 : 9)]
      .map((_, i) => {
        const g = ramp(p, 0.05 + i * 0.085, 0.25 + i * 0.085),
          x = x0 + w * ((i + 0.5) / (m ? 6 : 9)),
          h = (34 + r() * 34) * g,
          c = col[i % 6];
        if (!g) return '';
        return i % 3 == 0
          ? `<g stroke="${c}" stroke-width="${7 * g}" stroke-linecap="round" fill="none"><path d="M${x} ${fl + 6}V${fl - h}M${x} ${fl - h * 0.3}Q${x - 18} ${fl - h * 0.35} ${x - 18} ${fl - h * 0.8}M${x} ${fl - h * 0.45}Q${x + 17} ${fl - h * 0.5} ${x + 17} ${fl - h * 0.95}"/></g>`
          : i % 3 == 1
            ? `<path d="M${x - 24 * g} ${fl + 6}Q${x - 30 * g} ${fl - h * 0.8} ${x} ${fl - h * 0.8}T${x + 24 * g} ${fl + 6}Z" fill="${c}"/><path d="M${x - 12 * g} ${fl}Q${x} ${fl - h * 0.7} ${x + 12 * g} ${fl}" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/>`
            : `<g class="sw" style="transform-origin:${x}px ${fl}px" stroke="${mixColors('#5f7a4a', '#58c27d', p)}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M${x - 8} ${fl + 6}q-9 ${-h * 0.5} 0 ${-h}M${x + 6} ${fl + 6}q10 ${-h * 0.6} 0 ${-h * 1.25}"/></g>`;
      })
      .join('');
    // One more fish for every twelfth of the way
    const fish = [...Array(12)]
      .map((_, i) => {
        const g = ramp(p, (i + 1) / 12 - 0.02, (i + 1) / 12),
          x = x0 + w * (0.08 + r() * 0.84),
          y = H * (m ? 0.42 : 0.2) + r() * (fl - H * (m ? 0.42 : 0.2) - 34),
          s = (0.5 + r() * 0.35) * g,
          f = r() > 0.5 ? 1 : -1;
        return g
          ? `<g class="dr" style="animation-delay:-${i * 2}s"><g transform="translate(${round1(x)} ${round1(y)}) scale(${round1(s * f * 100) / 100} ${round1(s * 100) / 100})"><path d="M-10 0C-2 -11 12 -9 18 0C12 9 -2 11 -10 0L-20 -8V8Z" fill="${col[(i * 5 + 1) % 6]}"/><path d="M2 -8Q6 0 2 8" stroke="#fff" stroke-width="4" fill="none"/><circle cx="11" cy="-2" r="2" fill="#18171b"/></g></g>`
          : '';
      })
      .join('');
    return {
      f: { x: x0 + w * 0.5, y: H * 0.5 },
      tx: m ? 16 : 36,
      back:
        skyGradient(
          id,
          mixColors('#5a6350', '#0f86a8', p),
          mixColors('#343b30', '#063a5c', p),
          W,
          H,
        ) +
        `<g fill="#fff" opacity="${round1(p * 14) / 100}"><path d="M${W * 0.45} 0L${W * 0.3} ${H}H${W * 0.42}L${W * 0.52} 0ZM${W * 0.66} 0L${W * 0.6} ${H}H${W * 0.76}L${W * 0.74} 0Z"/></g>` +
        `<path d="M0 ${fl + 4}Q${W * 0.25} ${fl - 8} ${W * 0.5} ${fl + 3}T${W} ${fl - 2}V${H}H0Z" fill="${mixColors('#5b5644', '#cdb483', p)}"/><rect y="${H - 40}" width="${W}" height="40" fill="#0a1d26" opacity=".72"/>`,
      front:
        coral +
        fish +
        [...Array(8)]
          .map(
            (_, i) =>
              `<circle class="up" style="animation-delay:-${i * 0.9}s" cx="${round1(x0 + w * r())}" cy="${fl - 6}" r="${2 + (i % 3)}" fill="none" stroke="#fff" stroke-opacity=".5"/>`,
          )
          .join('') +
        (p < 1
          ? `<g fill="#c9c59d" opacity="${round1((1 - p) * 45) / 100}">${[...Array(40)].map(() => `<circle cx="${(r() * W) | 0}" cy="${(r() * fl) | 0}" r="${round1(1 + r() * 2)}"/>`).join('')}</g>`
          : ''),
    };
  },
  origami(W, H, p, m, id) {
    const x = W * (m ? 0.7 : 0.66),
      y = H * 0.5,
      k = (H / 200) * (m ? 0.72 : 0.86),
      e = p * p * (3 - 2 * p),
      q = [...Array(8)].map((_, i) => {
        const a = (i * Math.PI) / 4 + (Math.PI / 8) * 0 - Math.PI * 0.75,
          d = i % 2 ? 62 : 88;
        return [Math.cos(a) * d, Math.sin(a) * d * 0.62 + 14];
      });
    const end = [
        [
          [-10, 8],
          [30, -88],
          [24, 8],
        ],
        [
          [-10, 10],
          [-98, -38],
          [-4, 30],
        ],
        [
          [8, 10],
          [66, -52],
          [14, 30],
        ],
        [
          [66, -52],
          [94, -32],
          [56, -38],
        ],
        [
          [-18, 8],
          [18, 10],
          [0, 42],
        ],
        [
          [18, 10],
          [14, 30],
          [0, 42],
        ],
        [
          [-20, 10],
          [-66, -58],
          [-32, -96],
        ],
        [
          [-20, 10],
          [-32, -96],
          [18, 12],
        ],
      ],
      tone = [
        '#c9beb4',
        '#dcd2c8',
        '#efe8e0',
        '#e8361f',
        '#d5cac0',
        '#bfb3a8',
        '#e6ddd4',
        '#ffffff',
      ];
    const L = (a, b) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
    const tri = end
      .map((t, i) => {
        const s = [[0, 14], q[i], q[(i + 1) % 8]];
        return `<path d="M${t
          .map((v, j) => L(s[j], v))
          .map((v) => round1(x + v[0] * k) + ' ' + round1(y + v[1] * k))
          .join(
            'L',
          )}Z" fill="${mixColors(i % 2 ? '#f4efe9' : '#e9e2da', tone[i].length == 7 ? tone[i] : '#ffffff', e)}" stroke="#a89c91" stroke-opacity=".35" stroke-width=".8" stroke-linejoin="round"/>`;
      })
      .join('');
    return {
      f: { x, y },
      tx: m ? 16 : 36,
      back:
        skyGradient(
          id,
          mixColors('#2a3240', '#4a2430', p),
          mixColors('#3f4a5a', '#b0573f', p),
          W,
          H,
        ) +
        `<rect y="${H - 52}" width="${W}" height="52" fill="#000" opacity=".22"/><ellipse cx="${x}" cy="${H - 50}" rx="${(80 - 22 * e) * k}" ry="6" fill="#000" opacity="${round1((0.18 + 0.14 * p) * 100) / 100}"/>`,
      front: `<g class="bb">${tri}</g>`,
    };
  },
};

const SCENE_KINDS = Object.keys(SCENES),
  SCENE_NAMES = {
    rocket: translate('Cohete'),
    lighthouse: translate('Faro'),
    bonsai: translate('Bonsái'),
    climb: translate('Escalada'),
    reef: translate('Arrecife'),
    origami: translate('Origami'),
  };

const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');

let sceneCounter = 0;

function drawScene(svg, options, progress) {
  if (options.bare) svg.setAttribute('viewBox', '0 0 336 200');
  const width = options.bare ? 336 : svg.clientWidth,
    height = options.bare ? 200 : svg.clientHeight,
    narrow = width < 640,
    id = (svg._id ??= 'e' + sceneCounter++),
    drawing = SCENES[options.kind](width, height, progress, narrow, id),
    trailColor = 'color-mix(in srgb,var(--acc) 72%,#fff)';
  let road = '';
  if (!options.bare) {
    const pts = (a, b) =>
        [...Array(41)]
          .map((_, i) => {
            const v = drawing.at(a + ((b - a) * i) / 40);
            return round1(v.x) + ' ' + round1(v.y);
          })
          .join('L'),
      lab = (i, x, y) =>
        `<text x="${round1(x)}" y="${round1(y)}" text-anchor="middle" font-size="13" fill="#fff">${narrow ? MONTHS[i][0].toUpperCase() : capitalize(MONTHS[i].slice(0, 3))}</text>`,
      dot = (x, y) =>
        `<circle cx="${round1(x)}" cy="${round1(y)}" r="4" fill="#1a171e" stroke="#fff" stroke-width="1.500"/>`;
    if (drawing.at)
      road =
        `<path d="M${pts(0, 1)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>${progress ? `<path d="M${pts(0, progress)}" fill="none" stroke="${trailColor}" stroke-width="3" stroke-linecap="round"/>` : ''}` +
        options.marks
          .map(([i, q]) => {
            const v = drawing.at(q);
            if (drawing.up && q > 0.99 && progress > 0.92) return '';
            return (
              dot(v.x, v.y) +
              lab(i, v.x, drawing.up && q > 0.99 ? v.y - 11 : Math.min(height - 5, v.y + 20))
            );
          })
          .join('');
    else {
      const X = (q) => 24 + q * (width - 48),
        y = height - 26;
      road =
        `<path d="M24 ${y}H${width - 24}" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 6"/><path d="M24 ${y}H${X(progress)}" stroke="${trailColor}" stroke-width="4" stroke-linecap="round"/>` +
        options.marks
          .map(([i, q]) => dot(X(q), y) + lab(i, Math.min(width - 14, X(q)), height - 7))
          .join('') +
        `<circle cx="${X(progress)}" cy="${y}" r="7" fill="${trailColor}" stroke="#fff" stroke-width="2"/>`;
    }
  }
  const cloud = options.quiet
    ? `<g transform="translate(${width * 0.5} ${height * 0.3})"><g class="dr" fill="#e9e9ee" opacity=".9"><ellipse rx="34" ry="13"/><circle cx="-12" cy="-9" r="13"/><circle cx="9" cy="-13" r="17"/></g></g>`
    : '';
  svg.innerHTML =
    drawing.back +
    (drawing.at ? road + drawing.front : drawing.front + road) +
    cloud +
    (options.big
      ? `<text x="${drawing.tx}" y="${narrow ? 34 : 46}" font-weight="800" style="font-stretch:120%" font-size="${narrow ? 26 : 38}">${escapeHtml(options.big)}</text><text x="${drawing.tx}" y="${narrow ? 54 : 70}" font-size="${narrow ? 14 : 16}">${escapeHtml(options.sub)}</text>`
      : '');
  svg.style.filter = options.quiet ? 'saturate(.35)' : '';
  return drawing.f;
}

// When progress changes, the scene evolves to the new value and ends with a pulse
function animateScene(svg, options) {
  const width = svg.clientWidth;
  if (!width) return;
  const key = JSON.stringify(options) + width + '|' + svg.clientHeight;
  if (svg._key == key) return;
  svg._key = key;
  cancelAnimationFrame(svg._raf);
  svg.setAttribute(
    'aria-label',
    SCENE_NAMES[options.kind] + ': ' + Math.round(options.p * 100) + ' %',
  );
  const previous = svg._kind == options.kind && svg._p != null ? svg._p : options.p;
  svg._kind = options.kind;
  const finish = () => {
    svg._p = options.p;
    const f = drawScene(svg, options, options.p);
    if (options.p > previous + 1e-6)
      svg.insertAdjacentHTML(
        'beforeend',
        `<circle class="pu" cx="${f.x}" cy="${f.y}" r="26" fill="none" stroke="#ffe2ae" stroke-width="4"/>`,
      );
  };
  if (reducedMotion.matches || Math.abs(previous - options.p) < 1e-6) return finish();
  const t0 = performance.now();
  const f = (t) => {
    const k = clamp((t - t0) / 1300, 0, 1);
    if (k == 1) return finish();
    svg._p = previous + (options.p - previous) * (1 - (1 - k) ** 3);
    drawScene(svg, options, svg._p);
    svg._raf = requestAnimationFrame(f);
  };
  svg._raf = requestAnimationFrame(f);
}

const appearance = () => {
    const l = getRecord('meta/look') || {};
    return {
      scene: SCENE_KINDS.includes(l.scene) ? l.scene : 'rocket',
      color: l.color,
      mode: l.mode,
    };
  },
  sceneOf = (g) => (SCENE_KINDS.includes(g?.scene) ? g.scene : appearance().scene);

// After a week without results or habits the scene fades a little. Nothing is lost.
function isResting() {
  let latest = '';
  for (const result of records.results.values()) if (result.date > latest) latest = result.date;
  for (const [k, v] of records.log)
    for (const d in v)
      if (v[d]) {
        const x = k.slice(0, 7) + '-' + d;
        if (x > latest) latest = x;
      }
  const todayIndex = dayIndex(today());
  return (
    !!latest && todayIndex >= 0 && todayIndex < DAYS_IN_YEAR && todayIndex - dayIndex(latest) >= 7
  );
}

const monthMarks = (gs) =>
  MONTHS.map((_, i) => [
    i,
    gs.length
      ? average(gs, (x) => clamp((i + 1 - firstMonthOf(x)) / (12 - firstMonthOf(x)), 0, 1))
      : (i + 1) / 12,
  ]).filter((m) => m[1] > 0);

function sceneInfo(goalList, kind, progress) {
  const daysLeft = -dayIndex(today()),
    quiet = isResting(),
    goal = goalList[0];
  return {
    kind,
    p: progress,
    marks: monthMarks(goalList),
    quiet: quiet,
    big:
      daysLeft > 0
        ? daysLeft == 1
          ? translate('Falta 1 día')
          : translate('Faltan {0} días', daysLeft)
        : goalList.length > 1
          ? translate('{0} % del camino', Math.round(progress * 100))
          : goal
            ? translate(
                '{0} de {1} {2}',
                formatNumber(currentValue(goal)),
                formatNumber(goal.target),
                goal.unit,
              )
            : '',
    sub:
      daysLeft > 0
        ? translate('para empezar, el 1 de enero de {0}', YEAR)
        : quiet
          ? translate('En pausa. Todo sigue aquí para cuando vuelvas.')
          : progress >= 1
            ? translate('Has llegado.')
            : goalList.length > 1
              ? translate('{0} propósitos en marcha', goalList.length)
              : goal
                ? goal.title
                : '',
  };
}

const drawYearScene = () => {
  const gs = listGoals();
  animateScene(
    byId('yearSceneView'),
    sceneInfo(gs, gs.length == 1 ? sceneOf(gs[0]) : appearance().scene, overallProgress(gs)),
  );
};

const ACCENTS = {
  red: ['#e8361f', '#c42a15', '#ff7360'],
  blue: ['#2457e6', '#1d48c4', '#86a5ff'],
  violet: ['#7a3fd1', '#6a33ba', '#bd97ff'],
  green: ['#1a7a49', '#166a3f', '#6fd39d'],
  pink: ['#d42a78', '#b32064', '#ff8bbd'],
};

function applyAppearance() {
  const chosen = appearance(),
    accent = ACCENTS[chosen.color] || ACCENTS.red,
    rootStyle = document.documentElement.style;
  rootStyle.setProperty('--acc', accent[0]);
  rootStyle.setProperty('--acctext', `light-dark(${accent[1]},${accent[2]})`);
  rootStyle.colorScheme = ['light', 'dark'].includes(chosen.mode) ? chosen.mode : 'light dark';
}
