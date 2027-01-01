/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Enfeites das datas comemorativas: varal, partículas e figuras nos cantos. O tema é descrito em
// temas/<tema>/tema.json. Começa depois que a página carregou e para quando a aba fica oculta.
const fonte = document.getElementById('campanha-dados');
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
if (fonte && !calmo.matches) {
  const { tema, imagens } = JSON.parse(fonte.textContent);
  const poupar = Boolean(navigator.connection?.saveData) || (navigator.deviceMemory || 8) <= 2;
  const NS = 'http://www.w3.org/2000/svg';
  const sorte = (a, b) => a + Math.random() * (b - a);
  const um = l => l[Math.floor(Math.random() * l.length)];
  const el = (tag, classe = '') => { const e = document.createElement(tag); if (classe) e.className = classe; return e; };
  const svg = (tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const figura = nome => { const i = el('img'); i.src = imagens[nome]; i.alt = ''; i.decoding = 'async'; return i; };
  let pausado = /(?:^|; )mcf_efeitos=0/.test(document.cookie);
  // 0 parado, 1 leve, 2 completo
  const nivel = () => (pausado || calmo.matches ? 0 : poupar ? 1 : 2);
  // Nenhum enfeite passa por cima de um anúncio.
  const anuncios = () => [...document.querySelectorAll('ins.adsbygoogle,.google-auto-placed')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight);


  /* ---------- partículas ----------
     A chuva do tema cai atrás dos textos e dos cartões, para não atrapalhar a leitura. Só a explosão ao tocar em uma figura passa na frente. */
  const ar = (() => {
    let camadas; let x; let suja = false; let L = 0; let A = 0; let ligado = 0; let antes = 0; let nasce = 0; let buracos = []; let olhou = 0; let vento = 0;
    let nuvem = []; const moldes = new Map(); let pedido = 0;
    // Um ciclo de desenho só: o pedido anterior é cancelado antes de fazer outro.
    const seguir = () => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(quadro); };
    const caminho = {
      coracao: c => { c.moveTo(0, .95); c.bezierCurveTo(-1.5, -.1, -.75, -1.05, 0, -.42); c.bezierCurveTo(.75, -1.05, 1.5, -.1, 0, .95); },
      petala: c => { c.moveTo(0, 1); c.bezierCurveTo(-1.15, .25, -.62, -1, 0, -.72); c.bezierCurveTo(.62, -1, 1.15, .25, 0, 1); },
      estrela: c => { for (let i = 0; i < 10; i++) { const r = i % 2 ? .42 : 1; const a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(r * Math.cos(a), r * Math.sin(a)); } },
      bandeirinha: c => { c.moveTo(-.72, -1); c.lineTo(.72, -1); c.lineTo(.72, 1); c.lineTo(0, .42); c.lineTo(-.72, 1); },
    };
    const clarear = (cor, q) => { const n = parseInt(cor.slice(1), 16); const m = v => Math.round(v + (255 - v) * q); return `rgb(${m(n >> 16)},${m(n >> 8 & 255)},${m(n & 255)})`; };
    /* Cada forma é desenhada uma vez, em alta qualidade, e depois só carimbada. */
    function molde(forma, cor, tam) {
      const r = Math.max(2, Math.round(tam)); const chave = forma + cor + r;
      if (moldes.has(chave)) return moldes.get(chave);
      const f = 2; const k = el('canvas'); const q = Math.ceil(r * 2.6 * f); k.width = k.height = q; const c = k.getContext('2d'); c.translate(q / 2, q / 2); c.scale(r * f, r * f);
      if (forma === 'neve') {
        if (r < 7) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, cor); g.addColorStop(.45, cor); g.addColorStop(1, cor + '00'); c.fillStyle = g; c.fillRect(-1.3, -1.3, 2.6, 2.6); } else {
          c.strokeStyle = cor; c.lineWidth = .13; c.lineCap = 'round';
          for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -1); for (const y of [.42, .68]) { c.moveTo(0, -y); c.lineTo(.24, -y - .2); c.moveTo(0, -y); c.lineTo(-.24, -y - .2); } c.stroke(); c.restore(); }
        }
      } else if (forma === 'brilho' || forma === 'brasa') {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.25); g.addColorStop(0, '#fff'); g.addColorStop(.22, cor); g.addColorStop(1, cor + '00'); c.fillStyle = g; c.fillRect(-1.3, -1.3, 2.6, 2.6);
        if (forma === 'brilho') { c.fillStyle = cor; c.beginPath(); c.moveTo(0, -1.3); c.quadraticCurveTo(.09, -.09, 1.3, 0); c.quadraticCurveTo(.09, .09, 0, 1.3); c.quadraticCurveTo(-.09, .09, -1.3, 0); c.quadraticCurveTo(-.09, -.09, 0, -1.3); c.fill(); }
      } else if (forma === 'nevoa') {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.25); g.addColorStop(0, cor); g.addColorStop(1, cor + '00'); c.fillStyle = g; c.fillRect(-1.3, -1.3, 2.6, 2.6);
      } else if (forma === 'confete') {
        const g = c.createLinearGradient(-.6, -1, .6, 1); g.addColorStop(0, clarear(cor, .35)); g.addColorStop(.5, cor); g.addColorStop(1, cor); c.fillStyle = g; c.beginPath(); c.roundRect(-.55, -1, 1.1, 2, .16); c.fill();
      } else if (forma === 'moeda') {
        const g = c.createLinearGradient(-1, -1, 1, 1); g.addColorStop(0, '#fff3c0'); g.addColorStop(.45, '#f2b632'); g.addColorStop(1, '#b17a0c'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.strokeStyle = '#a06c08'; c.lineWidth = .1; c.beginPath(); c.arc(0, 0, .74, 0, 7); c.stroke(); c.fillStyle = '#8a5c06'; c.font = '900 1px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('%', 0, .06);
      } else if (forma === 'bala') {
        c.fillStyle = cor; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .5, 0); c.lineTo(s * 1.2, -.55); c.lineTo(s * 1.2, .55); c.fill(); } const g = c.createRadialGradient(-.2, -.25, .05, 0, 0, .75); g.addColorStop(0, '#fff'); g.addColorStop(.3, cor); g.addColorStop(1, cor); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, .72, .55, 0, 0, 7); c.fill();
      } else {
        const g = c.createRadialGradient(-.35, -.5, .05, 0, 0, 1.35); g.addColorStop(0, clarear(cor, .62)); g.addColorStop(.42, cor); g.addColorStop(1, cor); c.fillStyle = g; c.beginPath(); (caminho[forma] || caminho.estrela)(c); c.fill();
      }
      moldes.set(chave, k);
      return k;
    }
    /* Morcego, avião e serpentina mudam de forma a cada quadro, então são desenhados na hora. */
    function morcego(p) {
      const b = Math.sin(p.fase * 9); const r = p.r; const s = p.vx < 0 ? -1 : 1; x.scale(s * r, r); x.fillStyle = p.cor; x.beginPath();
      for (const a of [1, -1]) { x.moveTo(0, .12); x.quadraticCurveTo(a * .28, -.42 - b * .3, a * 1.05, -.18 - b * .62); x.quadraticCurveTo(a * .92, .06 - b * .3, a * .78, .30 - b * .22); x.quadraticCurveTo(a * .62, .08, a * .46, .34 - b * .06); x.quadraticCurveTo(a * .30, .12, a * .16, .42); x.lineTo(0, .3); }
      x.fill(); x.beginPath(); x.ellipse(0, .08, .13, .27, 0, 0, 7); x.fill(); x.beginPath(); x.arc(0, -.2, .115, 0, 7); x.moveTo(-.1, -.26); x.lineTo(-.07, -.42); x.lineTo(-.01, -.3); x.moveTo(.1, -.26); x.lineTo(.07, -.42); x.lineTo(.01, -.3); x.fill();
    }
    function aviao(p) {
      const s = p.vx < 0 ? -1 : 1; x.scale(s * p.r, p.r); x.rotate(Math.atan2(p.vy + Math.cos(p.fase * 1.4) * 18, Math.abs(p.vx)) * .9);
      const f = (c, ...q) => { x.fillStyle = c; x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
      f('#8fa6c4', [1, 0], [-.72, .12], [-.52, .44]); f(p.cor === '#ffffff' ? '#dfe8f5' : p.cor, [1, 0], [-.92, -.46], [-.62, .06]); f(p.cor === '#ffffff' ? '#b9c9df' : clarear(p.cor, .3), [1, 0], [-.62, .06], [-.72, .16]);
    }
    function serpentina(p) {
      x.lineWidth = p.r * .42; x.lineCap = 'round'; const n = 13;
      for (let i = 0; i < n; i++) { const a = p.fase * 3 + i * .8; const y0 = (i - n / 2) * p.r * .55; x.strokeStyle = Math.cos(a) > 0 ? p.cor : clarear(p.cor, .45); x.beginPath(); x.moveTo(Math.sin(a) * p.r * .8, y0); x.lineTo(Math.sin(a + .8) * p.r * .8, y0 + p.r * .55); x.stroke(); }
    }
    const novo = (r, inicio) => {
      const vx = sorte(...r.vx); const vy = sorte(...r.vy); const m = r.tamanho[1];
      const p = { r: sorte(...r.tamanho) / 2, cor: um(r.cores), forma: r.forma, vx, vy, fase: sorte(0, 9), giro: sorte(-1, 1) * (r.giro || .5), ang: sorte(0, 7), alfa: r.alfa || .9, regra: r, balanco: sorte(.5, 1.5) };
      const lateral = Math.abs(sorte(...r.vx)) > Math.abs(vy) * 1.2 && Math.min(...r.vx) > 0;
      // Quem atravessa a tela de lado entra aos poucos, um depois do outro.
      p.px = inicio ? sorte(0, L) : lateral ? -m * 2 - sorte(0, L * .7) : sorte(-20, L + 20);
      p.py = inicio ? sorte(0, A) : lateral ? sorte(A * .05, A * .8) : vy > 0 ? -m * 1.5 : A + m;
      if (r.forma === 'nevoa') p.py = sorte(A * .62, A * 1.02);
      return p;
    };
    function medir() {
      const f = Math.min(1.5, devicePixelRatio || 1); L = innerWidth; A = innerHeight;
      for (const c of camadas) { c.canvas.width = L * f; c.canvas.height = A * f; c.setTransform(f, 0, 0, f, 0, 0); }
    }
    function criar() {
      if (camadas) return;
      camadas = ['tras', 'frente'].map(nome => { const k = el('canvas', 'campanha-ar ' + nome); k.setAttribute('aria-hidden', 'true'); document.body.append(k); return k.getContext('2d'); });
      medir();
      addEventListener('resize', medir, { passive: true });
      let mx = 0; addEventListener('pointermove', e => { vento = Math.max(-60, Math.min(60, vento + (e.clientX - mx) * .12)); mx = e.clientX; }, { passive: true });
      document.addEventListener('visibilitychange', () => { if (!document.hidden && ligado) { antes = 0; seguir(); } });
    }
    function quadro(agora) {
      if (!ligado) return;
      if (document.hidden) return;
      const dt = Math.min(.05, antes ? (agora - antes) / 1000 : .016); antes = agora; vento *= .96;
      const [tras, frente] = camadas; tras.clearRect(0, 0, L, A);
      if (suja) { frente.clearRect(0, 0, L, A); suja = false; }
      // Depois de um tempo a chuva afina, para poupar bateria.
      const idade = (agora - nasce) / 1000; const sobra = idade < 18 ? 1 : .5;
      let i = 0;
      nuvem = nuvem.filter(p => {
        p.fase += dt; p.ang += p.giro * dt; p.vida = p.vida === undefined ? undefined : p.vida - dt;
        if (p.vida !== undefined) { p.vy += 620 * dt * (p.peso ?? 1); p.vx *= 1 - 1.4 * dt; p.vy *= 1 - .9 * dt; }
        p.px += (p.vx + (p.vida === undefined ? vento * (.4 + p.r / 14) + Math.sin(p.fase * p.balanco) * 16 : 0)) * dt; p.py += p.vy * dt;
        const m = p.r * 3; const fora = p.py > A + m || p.py < -m * 2 && p.vy < 0 || p.px > L + m * 2 || p.vx <= 0 && p.px < -m * 2 - 30;
        if (p.vida !== undefined ? p.vida <= 0 || p.py > A + m : fora) {
          if (p.vida !== undefined || ++i > 0 && Math.random() > sobra) return false;
          Object.assign(p, novo(p.regra, false));
        }
        x = p.vida === undefined ? tras : frente; suja ||= p.vida !== undefined;
        x.save(); x.translate(p.px, p.py);
        x.globalAlpha = p.vida === undefined ? p.alfa * (p.forma === 'brilho' || p.forma === 'brasa' ? .45 + .55 * Math.abs(Math.sin(p.fase * 2.2)) : 1) : Math.min(1, p.vida * 1.6);
        if (p.forma === 'morcego') morcego(p); else if (p.forma === 'aviao') aviao(p); else if (p.forma === 'serpentina') { x.rotate(p.ang * .3); serpentina(p); } else {
          const k = molde(p.forma, p.cor, p.r); const q = p.r * 2.6;
          if (p.forma !== 'nevoa' && p.forma !== 'brilho') x.rotate(p.forma === 'coracao' ? Math.sin(p.fase) * .3 : p.ang);
          if (['confete', 'petala', 'bandeirinha', 'moeda'].includes(p.forma)) x.scale(1, Math.cos(p.fase * (p.forma === 'petala' ? 1.4 : 3.4)) * .9 + .1);
          x.drawImage(k, -q / 2, -q / 2, q, q);
        }
        x.restore();
        return true;
      });
      // Nada passa por cima de um anúncio.
      if (agora - olhou > 400) { olhou = agora; buracos = anuncios(); }
      for (const r of buracos) for (const c of camadas) c.clearRect(r.left - 4, r.top - 4, r.width + 8, r.height + 8);
      if (nuvem.length) seguir(); else ligado = 0;
    }
    const rodar = () => { if (!ligado) { ligado = 1; antes = 0; nasce = nasce || performance.now(); seguir(); } };
    return {
      chover(regras) {
        const n = nivel();
        if (!n || !regras?.length) return;
        criar();
        const area = Math.min(1.15, L * A / 1296000) * (n === 2 ? 1 : .35);
        for (const r of regras) for (let i = 0; i < Math.max(1, Math.round(r.quantos * area)); i++) nuvem.push(novo(r, r.forma !== 'aviao' && r.forma !== 'morcego'));
        rodar();
      },
      explodir(px, py, quantos = 90) {
        if (!nivel() || !tema.explosao) return;
        criar();
        for (let i = 0; i < quantos * (nivel() === 2 ? 1 : .5); i++) { const a = -Math.PI / 2 + sorte(-1.15, 1.15); const v = sorte(260, 820); const forma = um(tema.explosao.formas); nuvem.push({ forma, cor: um(tema.explosao.cores), r: forma === 'morcego' ? sorte(12, 20) : forma === 'serpentina' ? sorte(6, 9) : sorte(4, 9), px, py, vx: Math.cos(a) * v * .75, vy: Math.sin(a) * v, fase: sorte(0, 9), ang: sorte(0, 7), giro: sorte(-7, 7), alfa: 1, vida: sorte(1.5, 2.7), peso: forma === 'morcego' ? .12 : ['petala', 'neve'].includes(forma) ? .5 : 1 }); }
        rodar();
      },
      parar() { ligado = 0; nuvem = []; camadas?.forEach(c => c.clearRect(0, 0, L, A)); },
    };
  })();

  /* ---------- varal ---------- */
  let varal = null; let largura = 0;
  function pendurar() {
    const v = tema.varal;
    if (!v || v.tipo === 'nenhum' || !fonte.hasAttribute('data-varal')) return;
    const casa = document.querySelector('main');
    varal?.remove();
    varal = el('div', 'varal'); varal.setAttribute('aria-hidden', 'true');
    const W = largura = casa.clientWidth; const pequeno = W < 700; const e = pequeno ? .66 : 1; const topo = -2;
    const s = svg('svg', { width: W, height: 10 }); varal.append(s);
    const arcos = Math.max(pequeno ? 2 : 3, Math.round(W / 340)); const passo = W / arcos; const fundo = (pequeno ? 17 : 27);
    const y = (k, u) => topo + 4 * fundo * u * (1 - u) * (k % 2 ? .82 : 1);
    const curva = () => { let c = `M0 ${topo}`; for (let k = 0; k < arcos; k++) c += `Q${(k + .5) * passo} ${topo + 2 * fundo * (k % 2 ? .82 : 1)} ${(k + 1) * passo} ${topo}`; return c; };
    const linha = a => s.append(svg('path', { d: curva(), fill: 'none', 'stroke-linecap': 'round', ...a }));
    const peca = (nome, larg, px, py, fio = 0, cor = '') => {
      if (!imagens[nome]) return null;
      const p = el('span', 'varal-peca'); const l = larg * e; p.style.cssText = `left:${(px - l / 2).toFixed(1)}px;top:${py.toFixed(1)}px;width:${l.toFixed(0)}px;--t:${sorte(3.2, 5.2).toFixed(2)}s;--d:-${sorte(0, 5).toFixed(2)}s` + (cor ? `;--fio:${cor}` : '');
      if (fio) { const f = el('i'); f.style.height = fio * e + 'px'; p.append(f); }
      p.append(figura(nome)); varal.append(p); return p;
    };
    const cada = (porArco, fn) => { let n = 0; for (let k = 0; k < arcos; k++) for (let i = 0; i < porArco; i++) { const u = (i + .5) / porArco; fn((k + u) * passo, y(k, u), n++, k, u); } };
    const naFila = n => v.pecas[n % v.pecas.length];

    if (v.tipo === 'galho') {
      // Galho de pinheiro: centenas de agulhas ao longo da curva, com lâmpadas que piscam.
      linha({ stroke: v.cores[0], 'stroke-width': 7 * e }); const c = ['', '', ''];
      for (let k = 0; k < arcos; k++) for (let q = 0; q < passo; q += 2.1) { const u = q / passo; const px = (k + u) * passo; const py = y(k, u); const a = sorte(-2.75, -.4) * (Math.random() < .42 ? 1 : -1); const l = sorte(8, 17) * e; c[Math.floor(Math.random() * 3)] += `M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(-Math.sin(a) * l).toFixed(1)}`; }
      c.forEach((dd, i) => s.append(svg('path', { d: dd, stroke: v.cores[i], 'stroke-width': 1.7, 'stroke-linecap': 'round', fill: 'none' })));
      cada(pequeno ? 4 : 6, (px, py, n) => { const cor = v.luzes[n % v.luzes.length]; const g = svg('g', { class: 'luz' + n % 3 }); g.append(svg('circle', { cx: px, cy: py + 7, r: 13 * e, fill: cor, opacity: .28 }), svg('circle', { cx: px, cy: py + 7, r: 4.6 * e, fill: cor }), svg('circle', { cx: px - 1.4, cy: py + 5.4, r: 1.5 * e, fill: '#fff' })); s.append(g); });
      cada(pequeno ? 2 : 3, (px, py, n) => { const [nome, l] = naFila(n); peca(nome, l, px + passo / 12, py + 4, n % 2 ? 9 : 2, '#caa23c'); });
    } else if (v.tipo === 'teia') {
      const teia = (cx, sx, r) => { let c = ''; const raios = 6; for (let i = 0; i <= raios; i++) { const a = i / raios * Math.PI / 2; c += `M${cx} ${topo}L${(cx + sx * r * Math.cos(a)).toFixed(1)} ${(topo + r * Math.sin(a)).toFixed(1)}`; } for (let q = 1; q <= 6; q++) for (let i = 0; i < raios; i++) { const [a, b] = [i / raios * Math.PI / 2, (i + 1) / raios * Math.PI / 2]; const rr = r * q / 6.3; const m = (a + b) / 2; c += `M${(cx + sx * rr * Math.cos(a)).toFixed(1)} ${(topo + rr * Math.sin(a)).toFixed(1)}Q${(cx + sx * rr * .86 * Math.cos(m)).toFixed(1)} ${(topo + rr * .86 * Math.sin(m)).toFixed(1)} ${(cx + sx * rr * Math.cos(b)).toFixed(1)} ${(topo + rr * Math.sin(b)).toFixed(1)}`; } s.append(svg('path', { d: c, stroke: v.cores[0], 'stroke-width': 1.1, fill: 'none', opacity: .6 })); };
      teia(0, 1, 190 * e); teia(W, -1, 190 * e); linha({ stroke: v.cores[0], 'stroke-width': 1.3, opacity: .7 });
      cada(pequeno ? 1 : 2, (px, py, n) => { const [nome, l] = naFila(n); peca(nome, l, px, py, 8 + n % 3 * 13, '#8b7aa8'); });
      [.2, .52, .86].slice(0, pequeno ? 1 : 3).forEach((u, i) => { const a = el('span', 'aranha'); a.style.cssText = `left:${(u * W).toFixed(0)}px;top:${topo}px;--d:-${i * 3.1}s`; const g = svg('svg', { width: 34, height: 78, viewBox: '0 0 34 78' }); g.innerHTML = '<path d="M17-90V52" stroke="#8b7aa8" stroke-width="1"/><g fill="none" stroke="#1d1330" stroke-width="1.8" stroke-linecap="round"><path d="M14 58Q6 50 2 57M14 61Q5 58 1 66M14 64Q6 65 4 74M20 58q8-8 12-1M20 61q9-3 13 5M20 64q8 1 10 10"/></g><ellipse cx="17" cy="64" rx="7" ry="8.5" fill="#241636"/><circle cx="17" cy="54" r="4.6" fill="#1d1330"/><circle cx="15.300" cy="54" r="1.200" fill="#ff8c1a"/><circle cx="18.700" cy="54" r="1.200" fill="#ff8c1a"/><path d="M14 62q3 4 6 0" stroke="#ff8c1a" stroke-width="1.300" fill="none"/>'; a.append(g); varal.append(a); });
    } else if (v.tipo === 'bandeirinhas' || v.tipo === 'triangulos') {
      const l = (v.tipo === 'triangulos' ? 25 : 21) * e; const fileiras = v.tipo === 'triangulos' ? 1 : 2;
      for (let f = 0; f < fileiras; f++) {
        const dy = f * 40 * e; const g = svg('g', { transform: `translate(${f ? -passo / 2 : 0} ${dy})` }); s.append(g);
        let c = `M0 ${topo}`; const total = arcos + (f ? 1 : 0); for (let k = 0; k < total; k++) c += `Q${(k + .5) * passo} ${topo + 2 * fundo} ${(k + 1) * passo} ${topo}`; g.append(svg('path', { d: c, stroke: '#cbb98f', 'stroke-width': 1.6, fill: 'none' }));
        const n = Math.floor(passo / (l * 1.34)); let q = f * 2;
        for (let k = 0; k < total; k++) for (let i = 0; i < n; i++) { const u = (i + .5) / n; const px = (k + u) * passo; const py = topo + 4 * fundo * u * (1 - u); const cor = v.cores[q++ % v.cores.length]; const forma = v.tipo === 'triangulos' ? `M${px - l / 2} ${py}h${l}l${-l / 2} ${l * 1.25}z` : `M${px - l / 2} ${py}h${l}v${l * 1.32}l${-l / 2} ${-l * .42} ${-l / 2} ${l * .42}z`; const p = svg('g', { class: 'g' + q % 2 }); p.append(svg('path', { d: forma, fill: cor }), svg('path', { d: v.tipo === 'triangulos' ? `M${px} ${py}h${l / 2}l${-l / 2} ${l * 1.25}z` : `M${px} ${py}h${l / 2}v${l * 1.32}l${-l / 2} ${-l * .42}z`, fill: '#000', opacity: .1 })); g.append(p); }
      }
      for (let k = 1; k < arcos; k++) if (!pequeno || k % 2) { const [nome, larg] = naFila(k); peca(nome, larg, k * passo, topo + (v.tipo === 'triangulos' ? 2 : 4), v.tipo === 'triangulos' ? 0 : 16, '#cbb98f'); }
    } else if (v.tipo === 'serpentina') {
      linha({ stroke: '#d9a3e6', 'stroke-width': 1.4 });
      cada(pequeno ? 5 : 7, (px, py, n) => {
        const cor = v.cores[n % v.cores.length]; const g = svg('g', { class: 'g' + n % 2 }); const alto = (30 + (n * 37) % 58) * e; const r = 6.5 * e; const voltas = Math.round(alto / 9); let frente = ''; let tras = '';
        for (let i = 0; i < voltas; i++) { const y0 = py + i * 9; const seg = `M${(px + (i % 2 ? r : -r)).toFixed(1)} ${y0.toFixed(1)}q${(i % 2 ? -r : r).toFixed(1)} ${7} ${(i % 2 ? -2 * r : 2 * r).toFixed(1)} 9`; if (i % 2) tras += seg; else frente += seg; }
        g.append(svg('path', { d: tras, stroke: cor, 'stroke-width': 5.4 * e, fill: 'none', opacity: .55 }), svg('path', { d: frente, stroke: cor, 'stroke-width': 5.4 * e, fill: 'none', 'stroke-linecap': 'round' })); s.append(g);
      });
      cada(pequeno ? 1 : 2, (px, py, n) => { const [nome, l] = naFila(n); peca(nome, l, px + passo / 28, py, 5, '#d9a3e6'); });
    } else if (v.tipo === 'flores') {
      linha({ stroke: v.cores[1], 'stroke-width': 3.4 * e }); const c = ['', '', ''];
      for (let k = 0; k < arcos; k++) for (let q = 0; q < passo; q += 11 * e) { const u = q / passo; const px = (k + u) * passo; const py = y(k, u); const lado = Math.random() < .5 ? 1 : -1; const l = sorte(13, 24) * e; const a = sorte(.25, 1.2); const [ax, ay] = [Math.cos(a) * l * (Math.random() < .5 ? 1 : -1), Math.sin(a) * l * lado * .8 + 3]; const [nx, ny] = [-ay * .34, ax * .34]; c[Math.floor(Math.random() * 3)] += `M${px.toFixed(1)} ${py.toFixed(1)}q${(ax / 2 + nx).toFixed(1)} ${(ay / 2 + ny).toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}q${(-ax / 2 - nx).toFixed(1)} ${(-ay / 2 - ny).toFixed(1)} ${(-ax).toFixed(1)} ${(-ay).toFixed(1)}`; }
      c.forEach((dd, i) => s.append(svg('path', { d: dd, fill: v.cores[i] })));
      cada(pequeno ? 4 : 6, (px, py, n) => { const [nome, l] = naFila(n); peca(nome, l * (n % 3 ? .84 : 1.1), px, py - l * e * .42); });
      if (v.voa && !pequeno) [.16, .63, .9].forEach(u => peca(v.voa[0], v.voa[1] * .8, u * W, topo + 52));
    } else if (v.tipo === 'fios') {
      const n = Math.round(W / (pequeno ? 46 : 74)); for (let i = 0; i < n; i++) { const [nome, l] = naFila(i); peca(nome, l * (.72 + (i * 7 % 5) * .11), (i + .5) * W / n + sorte(-8, 8), topo, 10 + (i * 41) % 66, v.cores[0]); }
    } else {
      // Corda com pregadores ou cordão dourado
      const pregador = v.tipo === 'pregadores';
      linha(pregador ? { stroke: '#a88a62', 'stroke-width': 2.6 } : { stroke: v.cores[0], 'stroke-width': 3, 'stroke-dasharray': '.1 5.4' });
      cada(pequeno ? 2 : 3, (px, py, n) => { const [nome, l] = naFila(n); const p = peca(nome, l, px, py - (pregador ? 4 : 0), 0); if (p && pregador) { const g = svg('svg', { width: 12, height: 20, viewBox: '0 0 12 20' }); g.innerHTML = '<path d="M2 1h3.600v18H3.200z" fill="#d8b07a"/><path d="M6.400 1H10L8.800 19H6.400z" fill="#bd8f55"/><path d="M1.600 7.500h8.800" stroke="#7d7d86" stroke-width="1.600"/>'; g.style.cssText = `position:absolute;left:calc(50% - 6px);top:-9px;z-index:1;transform:scale(${e})`; p.append(g); } });
    }
    casa.prepend(varal);
  }

  /* Passar o ponteiro perto balança as peças. */
  function soprar() {
    let quando = 0;
    addEventListener('pointermove', e => {
      if (!varal || e.timeStamp - quando < 60 || e.clientY > 260 || !nivel()) return;
      quando = e.timeStamp;
      varal.querySelectorAll('.varal-peca:not(.vento)').forEach(p => { const r = p.getBoundingClientRect(); if (Math.abs(r.left + r.width / 2 - e.clientX) < 46 && e.clientY < r.bottom + 26) { p.style.setProperty('--v', e.movementX < 0 ? 1 : -1); p.classList.add('vento'); setTimeout(() => p.classList.remove('vento'), 1500); } });
    }, { passive: true });
  }

  /* ---------- cantos: só onde sobra margem dos dois lados do conteúdo ---------- */
  const cantos = [];
  function encostar() {
    cantos.splice(0).forEach(c => c.remove());
    if (!tema.cantos) return;
    const margem = (document.documentElement.clientWidth - 800) / 2 - 20;
    if (margem < 100) return;
    for (const lado of ['esquerda', 'direita']) {
      const [nome, larg] = tema.cantos[lado] || [];
      if (!imagens[nome]) continue;
      const c = el('div', 'canto ' + lado); c.setAttribute('aria-hidden', 'true'); c.style.width = Math.min(larg * 1.15, margem) + 'px'; c.append(figura(nome));
      c.addEventListener('click', () => { const r = c.getBoundingClientRect(); ar.explodir(r.left + r.width / 2, r.top + r.height * .3, 60); c.classList.remove('pulo'); void c.offsetWidth; c.classList.add('pulo'); });
      document.body.append(c); cantos.push(c);
    }
    esconderCantos();
  }
  /* Anúncio automático pode aparecer nas laterais ou no pé da tela a qualquer momento: o enfeite que está ali sai. */
  function ceder() {
    const l = anuncios();
    for (const e of cantos) { const c = e.getBoundingClientRect(); e.classList.toggle('cede', l.some(r => c.left < r.right + 8 && c.right > r.left - 8 && c.top < r.bottom + 8 && c.bottom > r.top - 8)); }
  }
  let cenaVista = false;
  const esconderCantos = () => cantos.forEach(c => c.classList.toggle('dentro', !cenaVista));


  /* ---------- pausa e início ---------- */
  const botao = document.querySelector('[data-pausa]');
  function marcar() {
    document.documentElement.classList.toggle('sem-efeitos', pausado);
    if (!botao) return;
    botao.setAttribute('aria-pressed', String(pausado));
    botao.textContent = pausado ? 'Ligar efeitos' : 'Pausar efeitos';
  }
  marcar();
  botao?.addEventListener('click', () => {
    pausado = !pausado;
    document.cookie = `mcf_efeitos=${pausado ? 0 : 1}; path=/; max-age=2592000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
    marcar();
    if (pausado) ar.parar(); else ar.chover(tema.particulas);
  });

  function comecar() {
    pendurar(); encostar(); soprar(); ar.chover(tema.particulas); ceder();
    addEventListener('scroll', () => requestAnimationFrame(ceder), { passive: true });
    const cena = document.querySelector('.cartaz');
    if (cena) new IntersectionObserver(([x]) => { cenaVista = x.isIntersecting; esconderCantos(); }, { threshold: .15 }).observe(cena);
    let espera = 0;
    addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (varal && Math.abs(varal.parentElement.clientWidth - largura) > 24) pendurar(); encostar(); }, 260); }, { passive: true });
  }
  const logo = () => (window.requestIdleCallback ? requestIdleCallback(comecar, { timeout: 1500 }) : setTimeout(comecar, 300));
  if (document.readyState === 'complete') logo(); else addEventListener('load', logo, { once: true });
}
