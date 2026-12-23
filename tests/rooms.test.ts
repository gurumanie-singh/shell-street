import { describe, expect, it } from 'vitest';
import { lookOf } from '../src/scenes/rooms';

describe('rooms', () => {
  it('has one for every name a player can think of', () => {
    const names = ['', 'a', '__proto__', 'constructor', 'toString', 'my folder', 'ключ', '🦊', '-rf', '*', 'x'.repeat(255)];
    for (let i = 0; i < 3000; i++) names.push(`room-${i}`, `${i * 7919}`);
    const seen = new Set<string>();
    for (const name of names) {
      const look = lookOf(`/home/alex/${name}`);
      expect(typeof look.left.draw, name).toBe('function');
      expect(typeof look.resident, name).toBe('function');
      expect(look.wall, name).toMatch(/^#[0-9A-F]{6}$/);
      seen.add(look.wall + look.left.draw.name + String(look.resident));
    }
    // And they shouldn't all look the same.
    expect(seen.size).toBeGreaterThan(20);
  });
});
