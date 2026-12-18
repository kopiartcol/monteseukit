// Encaixe das etiquetas na área útil da folha A4 (Silhouette Studio, com marcas de registro).
// Todas as medidas em centésimos de milímetro (inteiros) para evitar erro de arredondamento.
(function (root) {
  const AREA = { w: 18662, h: 25484 };   // 186,62 x 254,84 mm
  const GAP = 300;                        // 3 mm entre etiquetas
  const GIRAR = false;                    // etiquetas podem ser giradas 90°?

  // Ordem = do maior para o menor (usada na lista da tela)
  const TIPOS = [
    { id: 'G',  nome: 'Grande',  w: 8500, h: 4700, uso: 'Livros didáticos, cadernos grandes, pastas catálogo' },
    { id: 'M',  nome: 'Média',   w: 6000, h: 3300, uso: 'Cadernos, pastas, livros menores, agendas' },
    { id: 'P',  nome: 'Pequena', w: 4500, h: 2480, uso: 'Garrafinhas, estojos, potes, lancheiras' },
    { id: 'L',  nome: 'Lápis',   w: 4000, h: 3000, uso: 'Lápis, canetas, canetinhas, lapiseiras' },
    { id: 'PP', nome: 'Mini',    w: 3500, h: 1960, uso: 'Giz de cera, escovas, objetos estreitos' },
  ];
  const POR_ID = Object.fromEntries(TIPOS.map(t => [t.id, t]));

  // Qualquer espaço livre menor que a menor etiqueta (+ espaço de corte) é descartado.
  const MIN_LADO = Math.min(...TIPOS.map(t => Math.min(t.w, t.h))) + GAP;
  const MIN_MAIOR = Math.min(...TIPOS.map(t => Math.max(t.w, t.h))) + GAP;

  // ---- Folha (algoritmo MaxRects). Cada etiqueta ocupa w+GAP x h+GAP numa área de W+GAP x H+GAP,
  // o que garante 3 mm entre etiquetas vizinhas sem sobrar margem nas bordas.
  function Folha() {
    this.livres = [{ x: 0, y: 0, w: AREA.w + GAP, h: AREA.h + GAP }];
    this.itens = [];
  }

  function pontuar(r, w, h, regra) {
    if (regra === 'canto') return [r.y + h, r.x];
    const dw = r.w - w, dh = r.h - h;
    if (regra === 'area') return [r.w * r.h - w * h, Math.min(dw, dh)];
    return [Math.min(dw, dh), Math.max(dw, dh)]; // 'lado'
  }

  Folha.prototype.melhorPosicao = function (tipo, regra) {
    let melhor = null;
    // Etiquetas sempre na horizontal (sem girar). Para voltar a girar, troque GIRAR para true.
    const ori = !GIRAR || tipo.w === tipo.h ? [[tipo.w, tipo.h, false]] : [[tipo.w, tipo.h, false], [tipo.h, tipo.w, true]];
    for (const r of this.livres) {
      for (const [ow, oh, girada] of ori) {
        const w = ow + GAP, h = oh + GAP;
        if (w > r.w || h > r.h) continue;
        const s = pontuar(r, w, h, regra);
        if (!melhor || s[0] < melhor.s[0] || (s[0] === melhor.s[0] && s[1] < melhor.s[1]))
          melhor = { s, x: r.x, y: r.y, w, h, girada };
      }
    }
    return melhor;
  };

  Folha.prototype.colocar = function (tipo, regra) {
    const p = this.melhorPosicao(tipo, regra);
    if (!p) return false;
    this.itens.push({ id: tipo.id, x: p.x, y: p.y, w: p.w - GAP, h: p.h - GAP, girada: p.girada });
    const n = { x: p.x, y: p.y, w: p.w, h: p.h };
    const novos = [];
    for (const f of this.livres) {
      if (n.x >= f.x + f.w || n.x + n.w <= f.x || n.y >= f.y + f.h || n.y + n.h <= f.y) { novos.push(f); continue; }
      if (n.x > f.x) novos.push({ x: f.x, y: f.y, w: n.x - f.x, h: f.h });
      if (n.x + n.w < f.x + f.w) novos.push({ x: n.x + n.w, y: f.y, w: f.x + f.w - n.x - n.w, h: f.h });
      if (n.y > f.y) novos.push({ x: f.x, y: f.y, w: f.w, h: n.y - f.y });
      if (n.y + n.h < f.y + f.h) novos.push({ x: f.x, y: n.y + n.h, w: f.w, h: f.y + f.h - n.y - n.h });
    }
    // descarta espaços inúteis e os contidos em outros
    const uteis = novos.filter(r => Math.min(r.w, r.h) >= MIN_LADO && Math.max(r.w, r.h) >= MIN_MAIOR);
    this.livres = uteis.filter((a, i) => !uteis.some((b, j) => j !== i &&
      a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h &&
      (j < i || a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h)));
    return true;
  };

  // ---- Monta todas as folhas para um pedido com uma ordem de tipos e uma regra.
  function montarCom(qtd, ordem, regra) {
    let resta = ordem.map(id => [id, qtd[id] | 0]).filter(([, n]) => n > 0);
    const folhas = [];
    while (resta.length) {
      const f = new Folha();
      const sobra = [];
      for (const [id, n] of resta) {
        let i = 0;
        while (i < n && f.colocar(POR_ID[id], regra)) i++;
        if (i < n) sobra.push([id, n - i]);
      }
      if (!f.itens.length) break; // nunca deve acontecer: toda etiqueta cabe numa folha vazia
      folhas.push(f);
      resta = sobra;
    }
    return folhas;
  }

  const ORDENS = [['G', 'M', 'L', 'P', 'PP'], ['G', 'M', 'P', 'L', 'PP'], ['G', 'M', 'P', 'PP', 'L']];
  const REGRAS = ['lado', 'area', 'canto'];

  function caixa(f) {
    let w = 0, h = 0;
    for (const it of f.itens) { w = Math.max(w, it.x + it.w); h = Math.max(h, it.y + it.h); }
    return w * h;
  }

  // Desloca o bloco de etiquetas para ficar centralizado na área útil (e, portanto, na folha A4).
  function centralizar(itens) {
    let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
    for (const it of itens) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); }
    const dx = Math.round((AREA.w - (x1 - x0)) / 2) - x0, dy = Math.round((AREA.h - (y1 - y0)) / 2) - y0;
    return itens.map(it => ({ ...it, x: it.x + dx, y: it.y + dy }));
  }

  // Resultado determinístico: a melhor entre as estratégias (menos folhas; empate = última folha mais compacta).
  const cache = new Map();
  function montar(qtd) {
    const chave = TIPOS.map(t => qtd[t.id] | 0).join(',');
    if (cache.has(chave)) return cache.get(chave);
    let melhor = null;
    for (const ordem of ORDENS) for (const regra of REGRAS) {
      const fs = montarCom(qtd, ordem, regra);
      const s = [fs.length, fs.length ? caixa(fs[fs.length - 1]) : 0];
      if (!melhor || s[0] < melhor.s[0] || (s[0] === melhor.s[0] && s[1] < melhor.s[1])) melhor = { s, fs };
    }
    const r = melhor.fs.map(f => centralizar(f.itens));
    if (cache.size > 5000) cache.clear();
    cache.set(chave, r);
    return r;
  }

  // Quantas etiquetas do tipo `id` ainda cabem sem precisar de outra folha.
  function cabemMais(qtd, id) {
    const base = Math.max(1, montar(qtd).length);
    const cabe = k => montar({ ...qtd, [id]: (qtd[id] | 0) + k }).length <= base;
    if (!cabe(1)) return 0;
    let ok = 1, ruim = 2;
    while (cabe(ruim)) { ok = ruim; ruim *= 2; }
    while (ruim - ok > 1) { const m = (ok + ruim) >> 1; if (cabe(m)) ok = m; else ruim = m; }
    return ok;
  }

  function analisar(qtd) {
    const folhas = montar(qtd);
    const sugestoes = Object.fromEntries(TIPOS.map(t => [t.id, cabemMais(qtd, t.id)]));
    const completo = folhas.length > 0 && TIPOS.every(t => sugestoes[t.id] === 0);
    const areaUtil = AREA.w * AREA.h;
    const ocupacao = folhas.map(its => its.reduce((s, it) => s + it.w * it.h, 0) / areaUtil);
    return { folhas, sugestoes, completo, ocupacao };
  }

  const api = { AREA, GAP, TIPOS, POR_ID, montar, cabemMais, analisar };
  root.Encaixe = api; if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
