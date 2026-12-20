// Kleiner ISO-BMFF-Parser (ohne Abhängigkeiten) für die PowerPoint-Tauglichkeit einer MP4:
// Struktur, Fragmentierung, Index (stts/stsz/stss), Codecs, Dauer und Keyframe-Abstände.
const CONTAINER = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'mvex', 'moof', 'traf', 'edts', 'dinf', 'udta']);

function boxen(buf, start, ende, tiefe, out) {
  let p = start;
  while (p + 8 <= ende) {
    let groesse = buf.readUInt32BE(p);
    const typ = buf.toString('latin1', p + 4, p + 8);
    let kopf = 8;
    if (groesse === 1) { groesse = Number(buf.readBigUInt64BE(p + 8)); kopf = 16; } else if (groesse === 0) groesse = ende - p;
    if (groesse < 8 || p + groesse > ende) { out.push({ typ: '!defekt', pos: p, groesse, tiefe }); break; }
    const b = { typ, pos: p, groesse, kopf, tiefe };
    out.push(b);
    if (CONTAINER.has(typ)) boxen(buf, p + kopf, p + groesse, tiefe + 1, out);
    if (typ === 'stsd') boxen(buf, p + kopf + 8, p + groesse, tiefe + 1, out);
    p += groesse;
  }
  return out;
}

export function mp4Analyse(buf) {
  const alle = boxen(buf, 0, buf.length, 0, []);
  const inhalt = (b) => buf.subarray(b.pos + b.kopf, b.pos + b.groesse);
  const oben = alle.filter((b) => b.tiefe === 0).map((b) => b.typ);
  const spuren = [];
  for (const trak of alle.filter((b) => b.typ === 'trak')) {
    const innen = alle.filter((b) => b.pos > trak.pos && b.pos < trak.pos + trak.groesse);
    const hole = (t) => innen.find((b) => b.typ === t);
    const mdhd = inhalt(hole('mdhd'));
    const zeitbasis = mdhd[0] === 1 ? mdhd.readUInt32BE(20) : mdhd.readUInt32BE(12);
    const art = inhalt(hole('hdlr')).toString('latin1', 8, 12);
    const stsd = hole('stsd');
    const codec = innen.filter((b) => b.tiefe === stsd.tiefe + 1 && b.pos > stsd.pos && b.pos < stsd.pos + stsd.groesse).map((b) => b.typ).join(',');
    const stts = hole('stts'), stss = hole('stss'), stsz = hole('stsz');
    const zeiten = [];
    let dauer = 0;
    if (stts) {
      const s = inhalt(stts); let n = s.readUInt32BE(4), o = 8;
      while (n--) { const anz = s.readUInt32BE(o), d = s.readUInt32BE(o + 4); o += 8; for (let i = 0; i < anz; i++) { zeiten.push(dauer); dauer += d; } }
    }
    const keyframes = [];
    if (stss) { const s = inhalt(stss); const n = s.readUInt32BE(4); for (let i = 0; i < n; i++) keyframes.push(zeiten[s.readUInt32BE(8 + 4 * i) - 1] / zeitbasis); }
    const abstaende = keyframes.slice(1).map((k, i) => k - keyframes[i]);
    spuren.push({
      art, codec,
      samples: stsz ? inhalt(stsz).readUInt32BE(8) : 0,
      dauer: dauer / zeitbasis,
      hatStss: !!stss,
      keyframes: keyframes.length,
      keyframeAbstandMax: abstaende.length ? Math.max(...abstaende) : null,
    });
  }
  const mvhd = inhalt(alle.find((b) => b.typ === 'mvhd'));
  const moov = alle.find((b) => b.typ === 'moov' && b.tiefe === 0);
  const mdat = alle.find((b) => b.typ === 'mdat' && b.tiefe === 0);
  return {
    oben,
    defekt: alle.some((b) => b.typ === '!defekt'),
    fragmentiert: alle.some((b) => b.typ === 'moof' || b.typ === 'mvex'),
    moovVorMdat: !!moov && !!mdat && moov.pos < mdat.pos,
    dauer: (mvhd[0] === 1 ? Number(mvhd.readBigUInt64BE(24)) : mvhd.readUInt32BE(16)) / (mvhd[0] === 1 ? mvhd.readUInt32BE(20) : mvhd.readUInt32BE(12)),
    spuren,
  };
}
