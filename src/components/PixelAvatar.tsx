import React, { useEffect, useRef } from 'react';
import { getEnemySprite, getUnitSprite } from '../game/pixelSprites';

interface PixelAvatarProps {
  unitId?: string;
  enemyId?: string;
  size?: number;
  animate?: boolean;
  className?: string;
}

export const PixelAvatar: React.FC<PixelAvatarProps> = ({
  unitId,
  enemyId,
  size = 56,
  animate = false,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = (frame: 0 | 1) => {
      const sprite = unitId
        ? getUnitSprite(unitId, frame)
        : enemyId
          ? getEnemySprite(enemyId, frame)
          : null;
      canvas.width = sprite ? sprite.width : 28;
      canvas.height = sprite ? sprite.height : 28;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (sprite) ctx.drawImage(sprite, 0, 0);
    };

    draw(0);
    if (!animate) return;

    let frame: 0 | 1 = 0;
    const id = window.setInterval(() => {
      frame = frame === 0 ? 1 : 0;
      draw(frame);
    }, 380);
    return () => window.clearInterval(id);
  }, [unitId, enemyId, animate]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={`pixelated shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
};
