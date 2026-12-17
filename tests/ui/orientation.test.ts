import { describe, expect, it } from 'vitest';
import { stageFor, toStage } from '../../src/ui/orientation';

describe('stageFor', () => {
  it('keeps a landscape screen as is', () => {
    expect(stageFor(844, 390)).toEqual({ width: 844, height: 390, rotated: false });
  });
  it('turns a portrait screen into a landscape stage', () => {
    expect(stageFor(390, 844)).toEqual({ width: 844, height: 390, rotated: true });
  });
});

describe('toStage', () => {
  const portrait = stageFor(390, 844);
  it('passes points through when not rotated', () => {
    expect(toStage(stageFor(844, 390), 100, 50)).toEqual({ x: 100, y: 50 });
  });
  it('maps the screen top-right corner to the stage top-left', () => {
    expect(toStage(portrait, 390, 0)).toEqual({ x: 0, y: 0 });
  });
  it('maps the screen bottom-left corner to the stage bottom-right', () => {
    expect(toStage(portrait, 0, 844)).toEqual({ x: 844, y: 390 });
  });
  it('maps a finger moving down the screen to moving right along the neck', () => {
    const a = toStage(portrait, 200, 300);
    const b = toStage(portrait, 200, 400);
    expect(b.x - a.x).toBe(100);
    expect(b.y).toBe(a.y);
  });
});
