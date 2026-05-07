import { natron } from './scripts/natron-engine.mjs';

async function runIsolation() {
  const input = 'video-projects/cinema-phonk-v1/assets/Person_walking_towards_home_202605032321.mp4';
  const output = 'video-projects/cinema-phonk-v1/renders/spatial_isolation_test.mp4';

  const options = {
    fontSize: 80,
    depth: 'mid',
    neonGlow: true,
    neonColor: [0, 1, 1, 1], // cyan
    entryAnimation: 'popup',
    exitAnimation: 'fade',
    duration: 192,
    position: { x: 540, y: 960 },
    cornerPin: {
      to1: [300, 400],
      to2: [700, 420],
      to3: [700, 800],
      to4: [300, 850]
    },
    animPath: [
      { frame: 1,   x: 0,   y: 0,   scale: 1.0, rotate: 0 },
      { frame: 96,  x: 100, y: -50, scale: 1.1, rotate: 5 },
      { frame: 192, x: 200, y: -100, scale: 1.2, rotate: 10 }
    ]
  };

  await natron.addSpatialText3D(input, "TEST", output, options);
}

runIsolation();
