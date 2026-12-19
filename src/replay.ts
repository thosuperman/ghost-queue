// Compact storage for input logs: run-length encoded "value*count" pairs.

export function encodeInputs(inputs: readonly number[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < inputs.length) {
    let j = i;
    while (j < inputs.length && inputs[j] === inputs[i]) j++;
    out.push(`${inputs[i]}*${j - i}`);
    i = j;
  }
  return out.join(',');
}

export function decodeInputs(text: string): number[] {
  const out: number[] = [];
  if (!text) return out;
  for (const part of text.split(',')) {
    const [v, n] = part.split('*').map(Number);
    if (!Number.isFinite(v) || !Number.isInteger(n) || n < 0) throw new Error('bad input log');
    for (let k = 0; k < n; k++) out.push(v);
  }
  return out;
}
