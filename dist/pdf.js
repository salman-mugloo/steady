export function canvasesToPdfBytes(canvases) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const push = (part) => {
    const bytes = typeof part === 'string' ? enc.encode(part) : part;
    chunks.push(bytes);
    offset += bytes.length;
  };
  push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  const offsets = [0];
  const objs = [];
  const pageCount = canvases.length;
  const pageIds = [];
  let nextId = 3;
  for (let i = 0; i < pageCount; i++) {
    const c = canvases[i];
    const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1];
    const bin = atob(b64);
    const jpg = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) jpg[j] = bin.charCodeAt(j);
    const w = Math.round(c.width * 0.75);
    const h = Math.round(c.height * 0.75);
    const imgId = nextId++;
    const contentId = nextId++;
    const pageId = nextId++;
    pageIds.push(pageId);
    objs.push({
      id: imgId,
      head: `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`,
      bin: jpg,
      tail: '\nendstream'
    });
    const stream = `q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`;
    objs.push({
      id: contentId,
      head: `<< /Length ${stream.length} >>\nstream\n${stream}endstream`
    });
    objs.push({
      id: pageId,
      head: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    });
  }
  const all = [
    { id: 1, head: '<< /Type /Catalog /Pages 2 0 R >>' },
    { id: 2, head: `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>` },
    ...objs
  ].sort((a, b) => a.id - b.id);
  for (const o of all) {
    offsets[o.id] = offset;
    push(`${o.id} 0 obj\n${o.head}`);
    if (o.bin) { push(o.bin); push(o.tail); }
    push('\nendobj\n');
  }
  const xrefPos = offset;
  push(`xref\n0 ${all.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= all.length; i++) {
    push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  push(`trailer\n<< /Size ${all.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  const out = new Uint8Array(offset);
  let pos = 0;
  for (const ch of chunks) { out.set(ch, pos); pos += ch.length; }
  return out;
}

export function savePdfCanvases(filename, canvases, notify) {
  const bytes = canvasesToPdfBytes(canvases);
  const bridge = window.webkit?.messageHandlers?.saveBinaryFile;
  if (bridge) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    bridge.postMessage({ name: filename, base64: btoa(bin), mime: 'application/pdf' });
    return;
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  if (notify) notify(`Downloaded ${filename}`);
}
