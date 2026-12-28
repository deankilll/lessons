// Invented students used by the tests.
import { lesson, plain, day } from './harness.mjs';
export const GP = 'aa11bb22cc33dd44ee55', GP2 = 'ab11bb22cc33dd44ee55', PDF = 'ff11bb22cc33dd44ee55', CHF = 'cc11bb22cc33dd44ee55';
export function students() {
  const gp = { fid: GP, name: 'טאב מומצא א', ext: 'gp', kind: 'GP', size: 10 }, gp2 = { fid: GP2, name: 'טאב מומצא ב', ext: 'gp', kind: 'GP', size: 10 }, pdf = { fid: PDF, name: 'דף מומצא', ext: 'pdf', kind: 'PDF', size: 10 };
  const A = plain('TestAAAA0001', 'נועם בדיקה', [
    lesson(1, -16, { project: 'שיר א', did: [{ type: 'chords', chords: ['G', 'C'], capo: 0, title: 'שיעור בדיקה 1', new: ['G', 'C'] }, { type: 'tab', title: 'טאב מומצא א', bars: '', file: gp, track: null, new: true }], files: [gp] }),
    lesson(2, -9, { did: [{ type: 'strum', name: 'קלאסית', m: '44', res: 2, s: 'D-DU-UDU', new: true }, { type: 'metronome', bpm: 90, drums: 'rock' }], tasks: [{ min: 0, text: 'בלי דקות' }] }),
    lesson(3, -2, { project: 'שיר ב', video: 'https://example.com/v', did: [{ type: 'strum', name: 'רבעים', m: '44', res: 1, s: 'DDDD', new: true }, { type: 'chords', chords: ['Bm7', 'G', 'D'], capo: 2, title: 'דף אקורדים', file: { fid: CHF, name: 'chart', ext: 'json' }, new: ['Bm7', 'D'] }, { type: 'tab', title: 'טאב מומצא ב', bars: '', file: gp2, track: null, new: true }, { type: 'metronome', bpm: 100, drums: 'rock' }], files: [gp2, pdf] }),
  ], { next: day(3) + 'T17:00' });
  const B = plain('TestBBBB0002', 'שירה בדיקה', [], { open: { strums: true } });
  B.unlocked.strums = [{ name: 'רבעים', m: '44', res: 1, s: 'DDDD' }, { name: 'שמיניות', m: '44', res: 2, s: 'DUDUDUDU' }];
  const C = plain('TestCCCC0003', 'אורי בדיקה', [lesson(1, -3)]);
  return [{ plain: A, code: '111122223333' }, { plain: B, code: '444455556666' }, { plain: C, code: '12345678' }];
}
export const files = (gpA = Buffer.from('gp-a'), gpB = Buffer.from('gp-b')) => ({ [GP]: { sid: 'TestAAAA0001', bytes: gpA }, [GP2]: { sid: 'TestAAAA0001', bytes: gpB }, [PDF]: { sid: 'TestAAAA0001', bytes: Buffer.from('%PDF-1.4 invented') }, [CHF]: { sid: 'TestAAAA0001', bytes: Buffer.from('{"title":"דף אקורדים"}') } });
export const [A, B, C] = ['TestAAAA0001', 'TestBBBB0002', 'TestCCCC0003'];
// a blank page locked with a password
export const LOCKED = 'JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPDkwNGI2NWQ2OWE+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMC4wIDAuMCAxMDAgMTAwIF0KL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNSAwIG9iago8PAovViAyCi9SIDMKL0xlbmd0aCAxMjgKL1AgNDI5NDk2NzI5MgovRmlsdGVyIC9TdGFuZGFyZAovTyA8N2Q1ZjE3N2YyZDAyMDRiMjk3Mzk0YzYxNzZjNGU1ZjBiNTIyNGNhMzM2YjQxZmRhYWRiNjdiOTJkZGRmYTFiZD4KL1UgPDhlZmI3ODQ4YWExY2Q3YzU1NDY3NzljYzZkMzM1M2EzMjhiZjRlNWU0ZTc1OGE0MTY0MDA0ZTU2ZmZmYTAxMDg+Cj4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA1OSAwMDAwMCBuIAowMDAwMDAwMTE4IDAwMDAwIG4gCjAwMDAwMDAxNjcgMDAwMDAgbiAKMDAwMDAwMDI2MSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDYKL1Jvb3QgMyAwIFIKL0luZm8gMSAwIFIKL0lEIFsgPDMwMzkzNTMzMzE2NjYzMzg2MTM3MzAzMTYzMzczMDYyMzc2MzM3MzIzMzMwMzAzNjM4MzUzNjMyMzYzODY0NjM+IDwzMDM5MzUzMzMxNjY2MzM4NjEzNzMwMzE2MzM3MzA2MjM3NjMzNzMyMzMzMDMwMzYzODM1MzYzMjM2Mzg2NDYzPiBdCi9FbmNyeXB0IDUgMCBSCj4+CnN0YXJ0eHJlZgo0NzYKJSVFT0YK';
