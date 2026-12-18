// Encaixe das etiquetas na área útil da folha A4 (Silhouette Studio, com marcas de registro).
// Todas as medidas em centésimos de milímetro (inteiros) para evitar erro de arredondamento.
//
// Montagem em LINHAS: cada linha tem um tamanho só. Numa linha completa as etiquetas ocupam
// toda a largura da área útil, com o espaço entre elas distribuído por igual (nunca menor que GAP).
// Uma linha incompleta usa as mesmas colunas das linhas completas do mesmo tamanho, então tudo
// fica alinhado. As linhas de cada folha seguem a ordem da lista: Grande, Média, Pequena, Lápis, Mini.
(function (root) {
  const AREA = { w: 18662, h: 25484 };   // 186,62 x 254,84 mm
  const GAP = 300;                        // espaço MÍNIMO entre etiquetas: 3 mm (na horizontal pode ficar maior)

  // Ordem = do maior para o menor (usada na lista da tela e na ordem das linhas na folha)
  const TIPOS = [
    { id: 'G',  nome: 'Grande',  w: 8500, h: 4700, uso: 'Livros didáticos, cadernos grandes, pastas catálogo' },
    { id: 'M',  nome: 'Média',   w: 6000, h: 3300, uso: 'Cadernos, pastas, livros menores, agendas' },
    { id: 'P',  nome: 'Pequena', w: 4500, h: 2480, uso: 'Garrafinhas, estojos, potes, lancheiras' },
    { id: 'L',  nome: 'Lápis',   w: 4000, h: 3000, uso: 'Lápis, canetas, canetinhas, lapiseiras' },
    { id: 'PP', nome: 'Mini',    w: 3500, h: 1960, uso: 'Giz de cera, escovas, objetos estreitos' },
  ];
  const POR_ID = Object.fromEntries(TIPOS.map(t => [t.id, t]));
  const ORDEM = Object.fromEntries(TIPOS.map((t, i) => [t.id, i]));

  // Quantas etiquetas de um tamanho cabem numa linha, respeitando o espaço mínimo.
  const POR_LINHA = Object.fromEntries(TIPOS.map(t => [t.id, Math.max(1, Math.floor((AREA.w + GAP) / (t.w + GAP)))]));

  // Posição horizontal da coluna i: a primeira encosta na esquerda, a última na direita.
  function colunaX(t, i) {
    const k = POR_LINHA[t.id];
    return k === 1 ? Math.round((AREA.w - t.w) / 2) : Math.round(i * (AREA.w - t.w) / (k - 1));
  }

  // Quebra o pedido em linhas (completas primeiro; no máximo uma incompleta por tamanho).
  function linhasDo(qtd) {
    const ls = [];
    for (const t of TIPOS) {
      let n = qtd[t.id] | 0;
      const k = POR_LINHA[t.id];
      while (n > 0) { const c = Math.min(k, n); ls.push({ id: t.id, n: c, h: t.h }); n -= c; }
    }
    return ls;
  }

  // Distribui as linhas nas folhas (maiores primeiro, cada uma na primeira folha onde couber).
  function distribuir(ls) {
    const CAP = AREA.h + GAP;
    const ordenadas = ls.slice().sort((a, b) => b.h - a.h || ORDEM[a.id] - ORDEM[b.id] || b.n - a.n);
    const folhas = [];
    for (const l of ordenadas) {
      let f = folhas.find(f => f.usado + l.h + GAP <= CAP);
      if (!f) { f = { usado: 0, linhas: [] }; folhas.push(f); }
      f.linhas.push(l);
      f.usado += l.h + GAP;
    }
    return folhas;
  }

  // Desenha uma folha: linhas na ordem da lista, bloco centralizado na vertical.
  function desenhar(linhas) {
    const ls = linhas.slice().sort((a, b) => ORDEM[a.id] - ORDEM[b.id] || b.n - a.n);
    const altura = ls.reduce((s, l) => s + l.h, 0) + GAP * Math.max(0, ls.length - 1);
    let y = Math.max(0, Math.round((AREA.h - altura) / 2));
    const itens = [];
    for (const l of ls) {
      const t = POR_ID[l.id];
      for (let i = 0; i < l.n; i++) itens.push({ id: t.id, x: colunaX(t, i), y, w: t.w, h: t.h, girada: false });
      y += l.h + GAP;
    }
    return itens;
  }

  const cache = new Map();
  function montar(qtd) {
    const chave = TIPOS.map(t => qtd[t.id] | 0).join(',');
    if (cache.has(chave)) return cache.get(chave);
    const r = distribuir(linhasDo(qtd)).map(f => desenhar(f.linhas));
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

  const api = { AREA, GAP, TIPOS, POR_ID, POR_LINHA, montar, cabemMais, analisar };
  root.Encaixe = api; if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
