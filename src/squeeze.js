// Rearranges a model so that it packs smaller, and puts it back. Nothing is lost.
// Neighbouring points and corners are close to each other, so it stores the steps between them,
// with the low and the high bytes apart. single.mjs does the one, art.js the other.
const HEAD = 12;
const parts = (data) => {
  const [count, corners] = new Uint32Array(data.slice(0, 8).buffer);
  return { count, corners, tail: HEAD + count * 6 + corners * 2, bytes: count * 6 };
};

function steps(from, to, at, n, stride, back) {
  const last = new Uint16Array(stride);
  for (let i = 0; i < n; i++) {
    if (back) {
      const v = last[i % stride] += from[at + i] | from[at + n + i] << 8;
      to[at + i * 2] = v; to[at + i * 2 + 1] = v >> 8;
    } else {
      const v = from[at + i * 2] | from[at + i * 2 + 1] << 8, step = v - last[i % stride];
      last[i % stride] = v;
      to[at + i] = step; to[at + n + i] = step >> 8;
    }
  }
}

function run(data, back) {
  const { count, corners, tail, bytes } = parts(data);
  const out = data.slice();
  steps(data, out, HEAD, count * 3, 3, back);
  steps(data, out, HEAD + count * 6, corners, 1, back);
  // Directions and colours: one byte each, three to a point.
  const end = Math.min(data.length, tail + bytes);
  for (let i = tail + 3; i < end; i++) out[i] = back ? out[i - 3] + data[i] : data[i] - data[i - 3];
  return out;
}
export const squeeze = (data) => run(data, false);
export const restore = (data) => run(data, true);
