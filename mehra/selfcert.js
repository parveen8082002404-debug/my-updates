// Makes (and re-uses) a self-signed HTTPS certificate using only Node.js. No openssl, no internet, no packages.
// Files go in the "certs" folder: key.pem, cert.pem, mehra-cert.cer (for installing on other computers), info.json, thumbprint.txt
const crypto = require('crypto'), fs = require('fs'), path = require('path'), net = require('net');

const len = n => n < 128 ? Buffer.from([n]) : n < 256 ? Buffer.from([0x81, n]) : Buffer.from([0x82, n >> 8, n & 255]);
const tlv = (tag, ...c) => { const b = Buffer.concat(c); return Buffer.concat([Buffer.from([tag]), len(b.length), b]); };
const oid = s => {
  const p = s.split('.').map(Number), out = [p[0] * 40 + p[1]];
  for (const v of p.slice(2)) { const t = [v & 127]; let x = v >> 7; while (x) { t.unshift((x & 127) | 128); x >>= 7; } out.push(...t); }
  return tlv(0x06, Buffer.from(out));
};
const utc = d => tlv(0x17, Buffer.from(d.toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z'));
const SHA256RSA = tlv(0x30, oid('1.2.840.113549.1.1.11'), tlv(0x05));
const name = cn => tlv(0x30, tlv(0x31, tlv(0x30, oid('2.5.4.3'), tlv(0x0c, Buffer.from(cn)))));
const ext = (o, crit, val) => tlv(0x30, oid(o), ...(crit ? [tlv(0x01, Buffer.from([0xff]))] : []), tlv(0x04, val));

function build(names, years) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const serial = crypto.randomBytes(16); serial[0] &= 0x7f; if (!serial[0]) serial[0] = 1;
  const from = new Date(Date.now() - 864e5), to = new Date(from.getTime() + years * 365 * 864e5);
  const san = tlv(0x30, ...names.map(n => net.isIPv4(n)
    ? tlv(0x87, Buffer.from(n.split('.').map(Number)))
    : tlv(0x82, Buffer.from(n))));
  const exts = tlv(0xa3, tlv(0x30,
    ext('2.5.29.19', true, tlv(0x30)),                                   // not a CA
    ext('2.5.29.15', true, Buffer.from([0x03, 0x02, 0x05, 0xa0])),        // digitalSignature, keyEncipherment
    ext('2.5.29.37', false, tlv(0x30, oid('1.3.6.1.5.5.7.3.1'))),         // serverAuth
    ext('2.5.29.17', false, san)));                                       // names / IP addresses
  const tbs = tlv(0x30,
    tlv(0xa0, tlv(0x02, Buffer.from([2]))), tlv(0x02, serial), SHA256RSA,
    name('MEHRA Accounting Software'), tlv(0x30, utc(from), utc(to)), name('MEHRA Accounting Software'),
    publicKey.export({ type: 'spki', format: 'der' }), exts);
  const sig = crypto.sign('sha256', tbs, privateKey);
  const der = tlv(0x30, tbs, SHA256RSA, tlv(0x03, Buffer.from([0]), sig));
  const pem = '-----BEGIN CERTIFICATE-----\n' + der.toString('base64').replace(/(.{64})/g, '$1\n').trim() + '\n-----END CERTIFICATE-----\n';
  return { der, cert: pem, key: privateKey.export({ type: 'pkcs8', format: 'pem' }), notAfter: to.getTime() };
}

// names: host names and IPv4 addresses the certificate must be valid for
function ensureCert(dir, names) {
  names = [...new Set(names.filter(Boolean))];
  const F = n => path.join(dir, n);
  try {
    fs.accessSync(F('mehra-cert.cer'));   // an older certificate made under another name is replaced
    const info = JSON.parse(fs.readFileSync(F('info.json'), 'utf8'));
    if (info.notAfter > Date.now() + 30 * 864e5 && names.every(n => info.names.includes(n)))
      return { key: fs.readFileSync(F('key.pem')), cert: fs.readFileSync(F('cert.pem')), made: false, names: info.names };
  } catch (e) {}
  fs.mkdirSync(dir, { recursive: true });
  const c = build(names, 10);
  fs.writeFileSync(F('key.pem'), c.key, { mode: 0o600 });
  fs.writeFileSync(F('cert.pem'), c.cert);
  fs.writeFileSync(F('mehra-cert.cer'), c.der);
  fs.writeFileSync(F('thumbprint.txt'), crypto.createHash('sha1').update(c.der).digest('hex').toUpperCase());
  fs.writeFileSync(F('info.json'), JSON.stringify({ names, notAfter: c.notAfter }));
  return { key: c.key, cert: c.cert, made: true, names };
}
module.exports = { ensureCert };
