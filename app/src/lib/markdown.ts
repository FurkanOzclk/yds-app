/** İçerik dosyalarındaki sade markdown için küçük ayrıştırıcı (bağımlılık yok). */

export interface InlineSeg {
  t: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
}

export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'li'; marker: string; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] };

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\*([^*\s][^*]*?)\*/g;

export function parseInline(text: string): InlineSeg[] {
  const out: InlineSeg[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > last) out.push({ t: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: m[1], b: true });
    else if (m[2] !== undefined) out.push({ t: m[2], code: true });
    else out.push({ t: m[3], i: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out.length ? out : [{ t: '' }];
}

export function parseBlocks(md: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  let table: string[][] | null = null;
  const flushTable = () => {
    if (table?.length) out.push({ kind: 'table', header: table[0], rows: table.slice(1) });
    table = null;
  };
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
    flushTable();
  };
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line.startsWith('|')) {
      if (para.length) {
        out.push({ kind: 'p', text: para.join(' ') });
        para = [];
      }
      if (/^\|[\s:|-]+\|?$/.test(line)) continue; // ayraç satırı
      const cells = line.replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
      (table ??= []).push(cells);
      continue;
    }
    flushTable();
    const num = line.match(/^(\d+\.)\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const head = line.match(/^#{1,6}\s+(.*)$/);
    if (num) {
      flush();
      out.push({ kind: 'li', marker: num[1], text: num[2] });
    } else if (bullet) {
      flush();
      out.push({ kind: 'li', marker: '•', text: bullet[1] });
    } else if (head) {
      flush();
      out.push({ kind: 'h', text: head[1] });
    } else {
      para.push(line);
    }
  }
  flush();
  return out;
}
