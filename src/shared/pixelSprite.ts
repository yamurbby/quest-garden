/**
 * Küçük piksel çizimleri metinle tarif etmek için yardımcı.
 * Her satır bir dizi karakterdir; '.' boş, diğer karakterler paletteki renge karşılık gelir.
 * Örnek: drawSprite(ctx, ['.o.', 'oYo'], { o: '#000', Y: '#ff0' }, 10, 20)
 */
export type Sprite = readonly string[];

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  palette: Record<string, string>,
  x: number,
  y: number,
  flip = false,
): void {
  const w = sprite.reduce((m, r) => Math.max(m, r.length), 0);
  for (let row = 0; row < sprite.length; row++) {
    const line = sprite[row];
    let col = 0;
    while (col < line.length) {
      const ch = line[col];
      if (ch === '.' || !palette[ch]) {
        col++;
        continue;
      }
      // Aynı renkteki ardışık pikselleri tek dikdörtgende çiz
      let end = col + 1;
      while (end < line.length && line[end] === ch) end++;
      ctx.fillStyle = palette[ch];
      const dx = flip ? w - end : col;
      ctx.fillRect(Math.round(x) + dx, Math.round(y) + row, end - col, 1);
      col = end;
    }
  }
}

/** 3×5 piksellik rakam yazısı (puan baloncukları için). */
const GLYPHS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  'x': ['...', '#.#', '.#.', '#.#', '...'],
};

/** Gölgeli küçük piksel yazı; ortası (cx) verilir. */
export function drawPixelText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, color: string, shadow = 'rgba(0,0,0,0.45)'): void {
  const width = text.length * 4 - 1;
  const x0 = Math.round(cx - width / 2);
  const draw = (ox: number, oy: number, fill: string) => {
    ctx.fillStyle = fill;
    [...text].forEach((ch, i) => {
      const g = GLYPHS[ch];
      if (!g) return;
      g.forEach((line, r) => {
        for (let c = 0; c < 3; c++) if (line[c] === '#') ctx.fillRect(x0 + i * 4 + c + ox, Math.round(y) + r + oy, 1, 1);
      });
    });
  };
  draw(1, 1, shadow);
  draw(0, 0, color);
}
