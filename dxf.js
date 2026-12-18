// Arquivo de corte para o Silhouette Studio: um DXF (R12, em milímetros) por folha, todos dentro de um .zip.
(function (root) {
  const A4 = { w: 210, h: 297 };
  const ORIGEM = { x: 10, y: 21 };         // canto superior esquerdo da área útil 190 x 255 mm, centralizada na A4
  const RAIO = { G: 2, M: 2, P: 2, PP: 2, L: 0 }; // raio dos cantos em mm (lápis é retangular; oval é elipse)
  const OVAIS = { O: true };
  const SEG_OVAL = 72;                      // pontos no contorno do oval
  const SEG = 10;                          // segmentos por canto arredondado

  const n = v => (Math.round(v * 10000) / 10000).toFixed(4);

  // Contorno de uma etiqueta em coordenadas DXF (mm, origem no canto inferior esquerdo da folha).
  function contorno(x, y, w, h, r) {
    if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const cantos = [[x + r, y + r, 180], [x + w - r, y + r, 270], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90]];
    const pts = [];
    for (const [cx, cy, a0] of cantos)
      for (let i = 0; i <= SEG; i++) {
        const a = (a0 + 90 * i / SEG) * Math.PI / 180;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
    return pts;
  }

  function elipse(x, y, w, h) {
    const pts = [];
    for (let i = 0; i < SEG_OVAL; i++) {
      const a = 2 * Math.PI * i / SEG_OVAL;
      pts.push([x + w / 2 + (w / 2) * Math.cos(a), y + h / 2 + (h / 2) * Math.sin(a)]);
    }
    return pts;
  }

  function dxfFolha(itens) {
    const L = ['0', 'SECTION', '2', 'HEADER',
      '9', '$ACADVER', '1', 'AC1009',
      '9', '$INSUNITS', '70', '4',
      '9', '$MEASUREMENT', '70', '1',
      '9', '$EXTMIN', '10', '0.0', '20', n(-A4.h), '30', '0.0',
      '9', '$EXTMAX', '10', n(A4.w), '20', '0.0', '30', '0.0',
      '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    for (const it of itens) {
      const w = it.w / 100, h = it.h / 100;
      const x = ORIGEM.x + it.x / 100;
      // O Silhouette Studio põe o zero do DXF no canto superior esquerdo da página e lê Y = -y.
      // Por isso a folha fica em y negativo: o topo da etiqueta vai em -(distância até o topo da página).
      const y = -(ORIGEM.y + it.y / 100) - h;
      L.push('0', 'POLYLINE', '8', 'CORTE_' + it.id, '66', '1', '10', '0.0', '20', '0.0', '30', '0.0', '70', '1');
      const pts = OVAIS[it.id] ? elipse(x, y, w, h) : contorno(x, y, w, h, Math.min(RAIO[it.id] || 0, w / 2, h / 2));
      for (const [px, py] of pts)
        L.push('0', 'VERTEX', '8', 'CORTE_' + it.id, '10', n(px), '20', n(py), '30', '0.0');
      L.push('0', 'SEQEND', '8', 'CORTE_' + it.id);
    }
    L.push('0', 'ENDSEC', '0', 'EOF');
    return L.join('\r\n') + '\r\n';
  }

  // ---- ZIP simples (sem compressão) ----
  const TAB = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function zip(arquivos) {
    const enc = new TextEncoder(), d = new Date();
    const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const partes = [], central = [];
    let pos = 0;
    for (const a of arquivos) {
      const nome = enc.encode(a.nome), dados = enc.encode(a.texto), crc = crc32(dados);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, dados.length, true); lh.setUint32(22, dados.length, true); lh.setUint16(26, nome.length, true); lh.setUint16(28, 0, true);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, dados.length, true); ch.setUint32(24, dados.length, true); ch.setUint16(28, nome.length, true);
      ch.setUint32(42, pos, true);
      partes.push(new Uint8Array(lh.buffer), nome, dados);
      central.push(new Uint8Array(ch.buffer), nome);
      pos += 30 + nome.length + dados.length;
    }
    const tamCentral = central.reduce((s, p) => s + p.length, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
    const tudo = [...partes, ...central, new Uint8Array(fim.buffer)];
    const out = new Uint8Array(tudo.reduce((s, p) => s + p.length, 0));
    let o = 0; for (const p of tudo) { out.set(p, o); o += p.length; }
    return out;
  }

  // Monta o .zip do kit: um DXF por folha.
  function zipDoKit(codigo, folhas) {
    return zip(folhas.map((its, i) => ({ nome: `kit_${codigo}_folha${i + 1}de${folhas.length}.dxf`, texto: dxfFolha(its) })));
  }

  const api = { dxfFolha, zip, zipDoKit, RAIO, ORIGEM };
  root.ArquivoCorte = api; if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
