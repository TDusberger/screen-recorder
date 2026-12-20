// Text aus einer von Chrome/Edge erzeugten PDF lesen (ohne Abhängigkeiten).
// Chrome schreibt Text als Glyph-Nummern (<0012003A>) und liefert je Schrift eine ToUnicode-Tabelle.
// Hier: alle Objekte lesen, Flate-Streams entpacken, ToUnicode-Tabellen den Schriftnamen der Seite
// zuordnen und die Textoperatoren mit der jeweils aktiven Schrift (Tf) übersetzen.
import { inflateSync } from 'node:zlib';

function objekte(roh) {
  const text = roh.toString('latin1');
  const map = new Map();
  const re = /(\d+)\s+0\s+obj\b/g;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length;
    const ende = text.indexOf('endobj', start);
    if (ende < 0) break;
    const teil = text.slice(start, ende);
    const s = teil.search(/stream\r?\n/);
    let dict = teil, daten = null;
    if (s >= 0) {
      dict = teil.slice(0, s);
      const datenStart = start + s + teil.slice(s).match(/stream\r?\n/)[0].length;
      const datenEnde = text.lastIndexOf('endstream', ende);
      let roh2 = roh.subarray(datenStart, datenEnde);
      if (/\/FlateDecode/.test(dict)) { try { roh2 = inflateSync(roh2); } catch { try { roh2 = inflateSync(roh2.subarray(0, roh2.length - 1)); } catch { roh2 = null; } } }
      daten = roh2 ? roh2.toString('latin1') : null;
    }
    map.set(Number(m[1]), { dict, daten });
    re.lastIndex = ende;
  }
  return map;
}

function cmapLesen(text) {
  const tabelle = new Map();
  const utf16 = (hex) => { let s = ''; for (let i = 0; i + 3 < hex.length; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16)); return s; };
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, von, nach] of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) tabelle.set(parseInt(von, 16), utf16(nach));
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const [, a, b, nach, liste] of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
      const von = parseInt(a, 16), bis = parseInt(b, 16);
      if (nach) { const basis = parseInt(nach, 16); for (let c = von; c <= bis; c++) tabelle.set(c, String.fromCharCode(basis + (c - von))); }
      else { const ziele = [...liste.matchAll(/<([0-9A-Fa-f]+)>/g)].map((x) => utf16(x[1])); for (let c = von; c <= bis; c++) tabelle.set(c, ziele[c - von] ?? ''); }
    }
  }
  return tabelle;
}

/** Gesamter Text der PDF als eine Zeichenkette (Wörter durch Leerzeichen bzw. Zeilenumbrüche getrennt). */
export function pdfText(roh) {
  const obj = objekte(roh);
  // Schriftname (/F4) → ToUnicode-Tabelle
  const schriften = new Map();
  for (const { dict } of obj.values()) {
    for (const f of dict.matchAll(/\/Font\s*<<([^>]*)>>/g)) {
      for (const [, name, nr] of f[1].matchAll(/\/([A-Za-z0-9_.-]+)\s+(\d+)\s+0\s+R/g)) {
        const font = obj.get(Number(nr));
        const tu = font && /\/ToUnicode\s+(\d+)\s+0\s+R/.exec(font.dict);
        const cmap = tu && obj.get(Number(tu[1]))?.daten;
        if (cmap) schriften.set(name, cmapLesen(cmap));
      }
    }
  }
  let ergebnis = '';
  for (const { daten } of obj.values()) {
    if (!daten || !/\bBT\b/.test(daten) || !/T[Jj]/.test(daten)) continue;
    let tabelle = null;
    for (const tok of daten.matchAll(/\/([A-Za-z0-9_.-]+)\s+[\d.]+\s+Tf|<([0-9A-Fa-f]*)>|\b(ET|T\*|Td|TD)\b/g)) {
      if (tok[1]) { tabelle = schriften.get(tok[1]) ?? null; continue; }
      if (tok[3]) { ergebnis += tok[3] === 'ET' ? '\n' : ' '; continue; }
      if (!tabelle) continue;
      const hex = tok[2];
      for (let i = 0; i + 3 < hex.length; i += 4) ergebnis += tabelle.get(parseInt(hex.slice(i, i + 4), 16)) ?? '';
    }
  }
  return ergebnis;
}
