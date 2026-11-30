import PDFDocument from 'pdfkit';

/*
 * Draws the invoice payload (invoice.service.js) as an A4 PDF. Built-in fonts only, so amounts are
 * written "Rs." rather than with the rupee sign (Helvetica has no glyph for it).
 */

const INK = '#1d1d1f';
const MUTED = '#636366';
const LINE = '#d9d9de';
const ACCENT = '#0a66d6';
const M = 40; // page margin
const W = 595.28 - M * 2; // content width

const rs = (paise) => {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100).toString().replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');
  return `${neg ? '-' : ''}Rs. ${whole}.${String(abs % 100).padStart(2, '0')}`;
};
const IST = { timeZone: 'Asia/Kolkata' };
const day = (d) => new Date(d).toLocaleDateString('en-IN', { ...IST, day: 'numeric', month: 'short', year: 'numeric' });
const dayTime = (d) => `${day(d)}, ${new Date(d).toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()}`;

export const renderInvoicePdf = (inv) => {
  const doc = new PDFDocument({ size: 'A4', margin: M, info: { Title: `${inv.document.title} ${inv.document.number}`, Author: inv.supplier.name } });
  const text = (s, x, y, o = {}) => doc.fillColor(o.color ?? INK).font(o.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(o.size ?? 9).text(String(s), x, y, { width: o.width, align: o.align, lineBreak: o.lineBreak ?? true });
  const rule = (y, color = LINE) => doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.6).strokeColor(color).stroke();

  /* ---- header ---- */
  text(inv.supplier.name, M, M, { bold: true, size: 17, width: 330 });
  let y = doc.y + 2;
  if (inv.supplier.name !== inv.supplier.tradeName) { text(inv.supplier.tradeName, M, y, { color: MUTED, width: 330 }); y = doc.y; }
  for (const l of inv.supplier.address) { text(l, M, y, { color: MUTED, width: 330 }); y = doc.y; }
  const contact = [inv.supplier.phone && `Phone ${inv.supplier.phone}`, inv.supplier.email].filter(Boolean).join('   ');
  if (contact) { text(contact, M, y, { color: MUTED, width: 330 }); y = doc.y; }
  if (inv.supplier.gstin) { text(`GSTIN: ${inv.supplier.gstin}${inv.supplier.stateName ? `  (${inv.supplier.stateName}, ${inv.supplier.stateCode})` : ''}`, M, y + 2, { bold: true, width: 330 }); y = doc.y; }
  if (inv.supplier.pan) { text(`PAN: ${inv.supplier.pan}`, M, y, { color: MUTED, width: 330 }); y = doc.y; }

  text(inv.document.title.toUpperCase(), M + 340, M, { bold: true, size: 15, color: ACCENT, width: W - 340, align: 'right' });
  text(`No. ${inv.document.number}`, M + 340, M + 24, { bold: true, size: 10, width: W - 340, align: 'right' });
  text(`Date: ${day(inv.payment.paidAt)}`, M + 340, M + 40, { width: W - 340, align: 'right' });
  if (inv.document.originalNumber) text(`Against receipt ${inv.document.originalNumber}`, M + 340, M + 54, { color: MUTED, width: W - 340, align: 'right' });
  if (inv.status.value === 'reversed') text(`REVERSED${inv.status.reversedByReceipt ? ` by ${inv.status.reversedByReceipt}` : ''}`, M + 340, M + 68, { bold: true, color: '#c4281c', width: W - 340, align: 'right' });
  else if (!inv.status.verified && !inv.document.originalNumber) text('Awaiting owner verification', M + 340, M + 68, { color: '#8a5300', width: W - 340, align: 'right' });

  y = Math.max(y, M + 84) + 10;
  rule(y);
  y += 10;

  /* ---- bill to / payment ---- */
  const colW = W / 2 - 10;
  text('BILLED TO', M, y, { bold: true, size: 7.5, color: MUTED });
  text('PAYMENT', M + colW + 20, y, { bold: true, size: 7.5, color: MUTED });
  const top = y + 12;
  text(inv.customer.name, M, top, { bold: true, size: 10.5, width: colW });
  let ly = doc.y;
  if (inv.customer.name !== inv.customer.residentName) { text(`Resident: ${inv.customer.residentName}`, M, ly, { width: colW }); ly = doc.y; }
  for (const l of [inv.customer.room && `Room / bed: ${inv.customer.room}`, inv.customer.phone && `Phone: ${inv.customer.phone}`, inv.customer.email, inv.customer.address, inv.customer.gstin && `GSTIN: ${inv.customer.gstin}`].filter(Boolean)) {
    text(l, M, ly, { color: MUTED, width: colW });
    ly = doc.y;
  }
  const pay = [
    ['Method', inv.payment.methodLabel],
    inv.payment.reference && [inv.payment.online ? 'Gateway payment id' : 'Reference / UTR', inv.payment.reference],
    ['Paid on', day(inv.payment.paidAt)],
    ['Recorded at', dayTime(inv.payment.recordedAt)],
    inv.payment.receivedBy && ['Received by', inv.payment.receivedBy],
    ['Place of supply', inv.placeOfSupply],
  ].filter(Boolean);
  let ry = top;
  for (const [k, v] of pay) {
    text(k, M + colW + 20, ry, { color: MUTED, width: 95 });
    text(v, M + colW + 118, ry, { width: colW - 98 });
    ry = Math.max(ry + 13, doc.y + 1);
  }
  y = Math.max(ly, ry) + 12;

  /* ---- lines ---- */
  const gst = inv.tax.type === 'tax_invoice';
  const cols = gst
    ? [{ h: '#', w: 18 }, { h: 'Description', w: 175 }, { h: 'SAC', w: 40 }, { h: 'Taxable', w: 62, r: 1 }, { h: inv.tax.regime === 'igst' ? 'IGST' : 'CGST', w: 56, r: 1 }, { h: inv.tax.regime === 'igst' ? '' : 'SGST', w: 56, r: 1 }, { h: 'Amount', w: 0, r: 1 }]
    : [{ h: '#', w: 22 }, { h: 'Description', w: 300 }, { h: 'SAC', w: 50 }, { h: 'Amount', w: 0, r: 1 }];
  const used = cols.reduce((t, c) => t + c.w, 0);
  cols[cols.length - 1].w = W - used;
  const xs = cols.map((_, i) => M + cols.slice(0, i).reduce((t, c) => t + c.w, 0));
  doc.rect(M, y, W, 20).fillColor('#f4f4f6').fill();
  cols.forEach((c, i) => text(c.h, xs[i] + 4, y + 6, { bold: true, size: 8, width: c.w - 8, align: c.r ? 'right' : 'left', color: MUTED }));
  y += 24;
  for (const l of inv.lines) {
    const cells = gst
      ? [l.no, l.description, l.sac, rs(l.taxablePaise), rs(inv.tax.regime === 'igst' ? l.igstPaise : l.cgstPaise), inv.tax.regime === 'igst' ? '' : rs(l.sgstPaise), rs(l.grossPaise)]
      : [l.no, l.description, l.sac, rs(l.grossPaise)];
    cells.forEach((c, i) => text(c, xs[i] + 4, y, { width: cols[i].w - 8, align: cols[i].r ? 'right' : 'left', size: 9 }));
    const h = Math.max(doc.y - y, 12);
    text(l.detail, xs[1] + 4, y + h, { size: 7.5, color: MUTED, width: cols[1].w - 8 });
    y = doc.y + 6;
    rule(y - 2);
  }

  /* ---- totals ---- */
  y += 6;
  const tx = M + W - 230;
  const row = (k, v, o = {}) => {
    text(k, tx, y, { bold: o.bold, width: 120, size: o.size ?? 9, color: o.color });
    text(v, tx + 100, y, { bold: o.bold, width: 130, align: 'right', size: o.size ?? 9, color: o.color });
    y += o.gap ?? 15;
  };
  if (gst) {
    row('Taxable value', rs(inv.totals.taxablePaise));
    if (inv.tax.regime === 'igst') row(`IGST @ ${inv.tax.ratePercent}%`, rs(inv.totals.igstPaise));
    else { row(`CGST @ ${inv.tax.ratePercent / 2}%`, rs(inv.totals.cgstPaise)); row(`SGST @ ${inv.tax.ratePercent / 2}%`, rs(inv.totals.sgstPaise)); }
  }
  doc.moveTo(tx, y).lineTo(M + W, y).lineWidth(0.8).strokeColor(INK).stroke();
  y += 6;
  row(inv.document.originalNumber ? 'Total reversed' : 'Total received', rs(inv.totals.grandTotalPaise), { bold: true, size: 12, gap: 20 });
  text(inv.totals.inWords, M, y - 14, { size: 8.5, bold: true, width: W - 250 });
  y = Math.max(y, doc.y + 6);
  if (inv.balance.outstandingPaise > 0 || inv.balance.advancesPaise > 0) {
    text(`Balance after this payment: ${inv.balance.outstandingPaise > 0 ? `Rs. ${rs(inv.balance.outstandingPaise).slice(4)} still due` : 'nothing due'}${inv.balance.advancesPaise > 0 ? `; advance held ${rs(inv.balance.advancesPaise)}` : ''}`, M, y, { size: 8.5, color: MUTED, width: W });
    y = doc.y + 6;
  }
  text(inv.tax.note, M, y, { size: 8.5, color: MUTED, width: W });
  y = doc.y + 12;

  /* ---- bank, terms, signature ---- */
  rule(y);
  y += 10;
  const half = W / 2 - 10;
  if (inv.bank) {
    text('PAY BY TRANSFER', M, y, { bold: true, size: 7.5, color: MUTED });
    let by = y + 12;
    for (const l of [inv.bank.accountName && `A/c name: ${inv.bank.accountName}`, inv.bank.accountNumber && `A/c no: ${inv.bank.accountNumber}`, inv.bank.ifsc && `IFSC: ${inv.bank.ifsc}`, inv.bank.bankName, inv.bank.upiId && `UPI: ${inv.bank.upiId}`].filter(Boolean)) {
      text(l, M, by, { size: 8.5, width: half });
      by = doc.y;
    }
    y = by + 6;
  }
  if (inv.terms) {
    text('TERMS', M, y, { bold: true, size: 7.5, color: MUTED });
    text(inv.terms, M, y + 12, { size: 8, color: MUTED, width: half + 120 });
    y = doc.y + 6;
  }
  const sy = Math.min(Math.max(y, doc.y) + 20, 760);
  text(`For ${inv.supplier.name}`, M + W - 200, sy, { size: 8.5, width: 200, align: 'right' });
  doc.moveTo(M + W - 160, sy + 38).lineTo(M + W, sy + 38).lineWidth(0.6).strokeColor(MUTED).stroke();
  text(`Authorised signatory${inv.signatory ? `: ${inv.signatory}` : ''}`, M + W - 200, sy + 42, { size: 8, color: MUTED, width: 200, align: 'right' });
  text('This is a computer-generated document and does not need a signature.', M, 800, { size: 7.5, color: MUTED, width: W, align: 'center' });
  doc.end();
  return doc;
};
