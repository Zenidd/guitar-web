/**
 * The neck is always landscape, like GarageBand: on a portrait screen (rotation lock on, or the
 * phone held upright) the whole app is drawn rotated 90° clockwise, so it reads correctly with the
 * phone turned to the left.
 */
export interface Stage {
  width: number;
  height: number;
  rotated: boolean;
}

export function stageFor(screenWidth: number, screenHeight: number): Stage {
  return screenHeight > screenWidth
    ? { width: screenHeight, height: screenWidth, rotated: true }
    : { width: screenWidth, height: screenHeight, rotated: false };
}

/** Screen (client) coordinates → stage coordinates. */
export function toStage(stage: Stage, x: number, y: number): { x: number; y: number } {
  return stage.rotated ? { x: y, y: stage.height - x } : { x, y };
}

/** CSS transform that places the stage on the screen (inverse of toStage). */
export function stageTransform(stage: Stage): string {
  return stage.rotated ? `translateX(${stage.height}px) rotate(90deg)` : 'none';
}
