import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { qrShape } from '@/lib/book-qr';

import { JoinQr } from './join-qr';

describe('JoinQr', () => {
  const link = 'https://kids.example/tanky-town?room=abc123';

  it('draws the same modules as the link and shows the caption', () => {
    const html = renderToStaticMarkup(<JoinQr link={link} />);
    expect(html).toContain(qrShape(link).path);
    expect(html).toContain('Scan to join');
    expect(html).toContain('QR code to join the game');
  });

  it('draws a different code for a different room', () => {
    const other = renderToStaticMarkup(<JoinQr link={`${link}x`} />);
    expect(other).not.toContain(qrShape(link).path);
  });
});
