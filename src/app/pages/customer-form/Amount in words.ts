// Amount in words, Indian system (Thousand, Lakh, Crore).
// 250000 -> "Rupees Two Lakh Fifty Thousand Only"

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
  'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function below100(n: number): string {
  return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
}

function below1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  return (h ? ONES[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? below100(r) : '');
}

function wordsInt(n: number): string {
  if (n <= 0) return '';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  if (crore) { parts.push(wordsInt(crore) + ' Crore'); n %= 10000000; }
  const lakh = Math.floor(n / 100000);
  if (lakh) { parts.push(below100(lakh) + ' Lakh'); n %= 100000; }
  const thousand = Math.floor(n / 1000);
  if (thousand) { parts.push(below100(thousand) + ' Thousand'); n %= 1000; }
  if (n) parts.push(below1000(n));
  return parts.join(' ');
}

export function amountInWords(value: number | null | undefined): string {
  const v = Math.round(Math.abs(+(value ?? 0)) * 100) / 100;
  const rupees = Math.floor(v);
  const paise = Math.round((v - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Rupees Zero Only';
  let text = 'Rupees ' + (rupees ? wordsInt(rupees) : 'Zero');
  if (paise) text += ' and ' + below100(paise) + ' Paise';
  return text + ' Only';
}