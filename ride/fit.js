// Minimal FIT activity writer for an indoor cycling ride.
const EPOCH = 631065600;
const T = {enum: [0x00, 1], u8: [0x02, 1], u16: [0x84, 2], u32: [0x86, 4]};

function crc16(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xA001 : crc >>> 1;
  }
  return crc;
}
const le = (v, n) => Array.from({length: n}, (_, i) => Math.floor(v / 256 ** i) % 256);
const ts = ms => Math.floor(ms / 1000) - EPOCH;

export function encodeRide(samples) {
  if (!samples.length) throw new Error('No ride data');
  const body = [];
  const msg = (num, fields) => {
    body.push(0x40, 0, 0, ...le(num, 2), fields.length);
    for (const [id, type] of fields) body.push(id, T[type][1], T[type][0]);
    body.push(0x00);
    for (const [, type, value] of fields) body.push(...le(Math.max(0, Math.round(value)), T[type][1]));
  };
  const first = samples[0], last = samples.at(-1);
  const start = ts(first.time) - 1, end = ts(last.time);
  const timer = samples.length, elapsed = end - start;
  const avg = k => samples.reduce((s, x) => s + x[k], 0) / samples.length;
  let ascent = 0;
  samples.forEach((s, i) => { if (i) ascent += Math.max(0, s.height - samples[i - 1].height); });

  msg(0, [[0,'enum',4],[1,'u16',255],[2,'u16',1],[4,'u32',start]]);
  msg(21, [[253,'u32',start],[0,'enum',0],[1,'enum',0]]);
  for (const s of samples) {
    msg(20, [[253,'u32',ts(s.time)],[5,'u32',s.distance*100],[6,'u16',s.speed*1000],
      [7,'u16',s.power],[4,'u8',s.cadence],[2,'u16',(s.height+500)*5]]);
  }
  msg(21, [[253,'u32',end],[0,'enum',0],[1,'enum',4]]);
  const common = [[253,'u32',end],[254,'u16',0],[2,'u32',start],[7,'u32',elapsed*1000],
    [8,'u32',timer*1000],[9,'u32',last.distance*100]];
  const speed = last.distance / timer * 1000;
  msg(19, [...common,[13,'u16',speed],[17,'u8',avg('cadence')],[19,'u16',avg('power')],[25,'enum',2],[39,'enum',6]]);
  msg(18, [...common,[14,'u16',speed],[18,'u8',avg('cadence')],[20,'u16',avg('power')],[22,'u16',ascent],
    [5,'enum',2],[6,'enum',6],[25,'u16',0],[26,'u16',1]]);
  msg(34, [[253,'u32',end],[0,'u32',timer*1000],[1,'u16',1],[2,'enum',0]]);

  const header = [14, 0x10, ...le(2140, 2), ...le(body.length, 4), 46, 70, 73, 84];
  header.push(...le(crc16(header), 2));
  const file = [...header, ...body];
  file.push(...le(crc16(file), 2));
  return new Uint8Array(file);
}
