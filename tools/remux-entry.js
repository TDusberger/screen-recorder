// Umpacken einer (fragmentierten) MP4 in eine normale MP4 mit moov am Anfang – ohne Neukodierung.
import {
  Input, Output, BlobSource, BufferTarget, Mp4OutputFormat, MP4,
  EncodedPacketSink, EncodedVideoPacketSource, EncodedAudioPacketSource,
} from 'mediabunny';

export async function remuxMp4(blob, onProgress) {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4] });
  try {
    const vt = await input.getPrimaryVideoTrack();
    if (!vt) throw new Error('Keine Videospur gefunden');
    const at = await input.getPrimaryAudioTrack();
    const duration = await input.computeDuration();

    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const lanes = [];
    const vSrc = new EncodedVideoPacketSource(vt.codec);
    output.addVideoTrack(vSrc);
    lanes.push({ src: vSrc, it: new EncodedPacketSink(vt).packets(), cfg: await vt.getDecoderConfig() });
    if (at) {
      const aSrc = new EncodedAudioPacketSource(at.codec);
      output.addAudioTrack(aSrc);
      lanes.push({ src: aSrc, it: new EncodedPacketSink(at).packets(), cfg: await at.getDecoderConfig() });
    }
    await output.start();

    // Pakete beider Spuren nach Zeit verschränkt übernehmen
    for (const l of lanes) { l.next = await l.it.next(); l.first = true; l.count = 0; }
    let lastPct = -1;
    for (;;) {
      const open = lanes.filter((l) => !l.next.done);
      if (!open.length) break;
      const l = open.reduce((a, b) => (b.next.value.timestamp < a.next.value.timestamp ? b : a));
      const p = l.next.value;
      await l.src.add(p, l.first ? { decoderConfig: l.cfg } : undefined);
      l.first = false; l.count++;
      if (onProgress && duration > 0) {
        const pct = Math.min(99, Math.floor((p.timestamp / duration) * 100));
        if (pct !== lastPct) { lastPct = pct; onProgress(pct / 100); }
      }
      l.next = await l.it.next();
    }
    await output.finalize();
    if (onProgress) onProgress(1);
    return {
      blob: new Blob([output.target.buffer], { type: 'video/mp4' }),
      videoPackets: lanes[0].count,
      audioPackets: lanes[1] ? lanes[1].count : 0,
      duration,
    };
  } finally {
    try { input.dispose && input.dispose(); } catch { /* egal */ }
  }
}
