// Minimal PDF writer: pages are drawn on a canvas (so every alphabet renders) and embedded as JPEG.
export async function pdfReport(lines: [string, string][]): Promise<Blob> {
  const W = 1240, H = 1754, M = 100;
  const pages: Uint8Array[] = []; let c!: HTMLCanvasElement, g!: CanvasRenderingContext2D, y = 0;
  const flush = () => { if (!c) return; const b = atob(c.toDataURL('image/jpeg', .9).split(',')[1]); pages.push(Uint8Array.from(b, x => x.charCodeAt(0))); };
  const page = () => { flush(); c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); y = M; };
  page();
  for (const [kind, text] of lines) {
    const size = kind === 'h1' ? 44 : kind === 'h2' ? 32 : 24, font = `${kind === 'p' ? 400 : 700} ${size}px Inter, system-ui, sans-serif`;
    if (kind === 'h2') { y += 24; if (y > H - M - 120) page(); }
    for (const para of text.split('\n')) {
      g.font = font; let row = ''; const rows: string[] = [];
      for (let word of para.split(' ')) {
        if (g.measureText(row ? row + ' ' + word : word).width <= W - 2 * M) { row = row ? row + ' ' + word : word; continue; }
        if (row) rows.push(row);
        while (g.measureText(word).width > W - 2 * M) { let n = word.length; while (g.measureText(word.slice(0, n)).width > W - 2 * M) n--; rows.push(word.slice(0, n)); word = word.slice(n); }
        row = word;
      }
      rows.push(row);
      for (const r of rows) { if (y + size * 1.5 > H - M) page(); g.font = font; g.fillStyle = '#16181d'; g.textBaseline = 'top'; g.fillText(r, M, y); y += size * 1.5; }
    }
  }
  flush();
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const offsets: number[] = []; let len = 0;
  const add = (s: string | Uint8Array) => { const b = typeof s === 'string' ? enc.encode(s) : s; parts.push(b); len += b.length; };
  const obj = (n: number, body: string, stream?: Uint8Array) => { offsets[n] = len; add(`${n} 0 obj\n${body}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pages.forEach((img, i) => { const n = 3 + i * 3, draw = enc.encode('q 595 0 0 842 0 0 cm /I Do Q');
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${draw.length} >>`, draw);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img); });
  const xref = len, count = offsets.length;
  add(`xref\n0 ${count}\n0000000000 65535 f \n`); for (let i = 1; i < count; i++) add(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
