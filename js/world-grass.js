const GRASS_SHEET_W = 7301;
const GRASS_SHEET_H = 355;
const GRASS_WORLD_W = 9600;
const GRASS_WORLD_H = 1080;
const GRASS_NEAR_PAD_X = 110;

const GRASS_CLUMPS = [
  { x: 0, y: 136, w: 234, h: 146, wx: 2299, wy: 843, dur: 3.6, delay: 0.0 },
  { x: 497, y: 1, w: 217, h: 134, wx: 2796, wy: 708, dur: 3.2, delay: -0.7 },
  { x: 810, y: 133, w: 252, h: 125, wx: 3109, wy: 840, dur: 3.8, delay: -1.4 },
  { x: 1102, y: 22, w: 257, h: 142, wx: 3401, wy: 729, dur: 3.4, delay: -2.1 },
  { x: 1444, y: 214, w: 328, h: 141, wx: 3743, wy: 921, dur: 4.0, delay: -0.5 },
  { x: 2033, y: 32, w: 254, h: 143, wx: 4332, wy: 739, dur: 3.5, delay: -1.8 },
  { x: 2461, y: 152, w: 304, h: 147, wx: 4760, wy: 859, dur: 4.1, delay: -2.6 },
  { x: 2711, y: 0, w: 239, h: 136, wx: 5010, wy: 707, dur: 3.7, delay: -1.2 },
  { x: 3299, y: 167, w: 250, h: 147, wx: 5598, wy: 874, dur: 3.3, delay: -0.9 },
  { x: 3705, y: 35, w: 259, h: 126, wx: 6004, wy: 742, dur: 3.7, delay: -1.5 },
  { x: 4258, y: 176, w: 244, h: 143, wx: 6557, wy: 883, dur: 3.9, delay: -2.9 },
  { x: 4768, y: 67, w: 229, h: 143, wx: 7067, wy: 774, dur: 3.4, delay: -0.4 },
  { x: 5549, y: 71, w: 270, h: 144, wx: 7848, wy: 778, dur: 3.8, delay: -1.9 },
  { x: 6185, y: 141, w: 320, h: 141, wx: 8484, wy: 848, dur: 3.5, delay: -2.4 },
  { x: 7055, y: 207, w: 246, h: 137, wx: 9354, wy: 914, dur: 3.6, delay: -1.1 }
];

function createWorldGrassController() {
  const backHost = document.querySelector('[data-grass-back]');
  const frontHost = document.querySelector('[data-grass-front]');
  if (!backHost || !frontHost) {
    return { update: () => {} };
  }

  const items = [];
  const frag = document.createDocumentFragment();
  for (const c of GRASS_CLUMPS) {
    const el = document.createElement('div');
    el.className = 'world-grass-clump';
    el.style.left = `${((c.wx / GRASS_WORLD_W) * 100).toFixed(4)}%`;
    el.style.top = `${((c.wy / GRASS_WORLD_H) * 100).toFixed(4)}%`;
    el.style.width = `${((c.w / GRASS_WORLD_W) * 100).toFixed(4)}%`;
    el.style.height = `${((c.h / GRASS_WORLD_H) * 100).toFixed(4)}%`;
    el.style.backgroundSize = `${((GRASS_SHEET_W / c.w) * 100).toFixed(4)}% ${((GRASS_SHEET_H / c.h) * 100).toFixed(4)}%`;
    const posX = GRASS_SHEET_W > c.w ? (c.x / (GRASS_SHEET_W - c.w)) * 100 : 0;
    const posY = GRASS_SHEET_H > c.h ? (c.y / (GRASS_SHEET_H - c.h)) * 100 : 0;
    el.style.backgroundPosition = `${posX.toFixed(4)}% ${posY.toFixed(4)}%`;
    el.style.animationDuration = `${c.dur}s`;
    el.style.animationDelay = `${c.delay}s`;
    frag.appendChild(el);
    items.push({
      el,
      minX: c.wx - GRASS_NEAR_PAD_X,
      maxX: c.wx + c.w + GRASS_NEAR_PAD_X,
      baseY: c.wy + c.h,
      isBack: false
    });
  }
  frontHost.appendChild(frag);

  const update = (playerX, playerY) => {
    for (const item of items) {
      const isNear = playerX >= item.minX && playerX <= item.maxX;
      const shouldBeBack = isNear && playerY > item.baseY;
      if (shouldBeBack !== item.isBack) {
        item.isBack = shouldBeBack;
        if (shouldBeBack) {
          backHost.appendChild(item.el);
        } else {
          frontHost.appendChild(item.el);
        }
      }
    }
  };

  return { update };
}

window.worldGrass = createWorldGrassController();
