import * as T from 'three';
import type { FxSystem } from '../render/fx';

export function cinderfall(
  fx: FxSystem,
  ground: T.Vector3,
  onImpact: () => void,
) {
  const start = ground.clone().add(new T.Vector3(-4.6, 8.5, -2.1));
  const flight = new T.Group(),
    rock = new T.Group();
  flight.add(rock);
  const core = new T.Mesh(
    new T.IcosahedronGeometry(0.72, 0),
    new T.MeshBasicMaterial({ color: 0xffbf4b }),
  );
  rock.add(core);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996,
      y = ((i + 0.5) / 7) * 2 - 1,
      r = Math.sqrt(1 - y * y);
    const plate = new T.Mesh(
      new T.DodecahedronGeometry(0.52, 0),
      new T.MeshStandardMaterial({
        color: i % 2 ? 0x482a30 : 0x672d22,
        flatShading: true,
        roughness: 1,
      }),
    );
    plate.position
      .set(Math.cos(a) * r, y, Math.sin(a) * r)
      .multiplyScalar(0.51);
    plate.rotation.set(a, y, a * 0.37);
    rock.add(plate);
  }
  const back = start.clone().sub(ground).normalize();
  for (let i = 0; i < 3; i++) {
    const length = 3.5 - i * 0.8;
    const flame = new T.Mesh(
      new T.ConeGeometry(0.53 - i * 0.08, length, 7),
      new T.MeshBasicMaterial({ color: [0xf35419, 0xff9335, 0xffdb73][i] }),
    );
    flame.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), back);
    flame.position.copy(back).multiplyScalar(length * 0.46 + 0.3);
    flame.position.x += (i - 1) * 0.31;
    flight.add(flame);
  }
  fx.ring(ground, 0xffb647, 2.55, 2.6, 0.52);
  fx.ring(ground, 0xffdc99, 2.5, 0.24, 0.48);
  fx.addTimed(
    flight,
    0.53,
    (u) => {
      flight.position.lerpVectors(start, ground, 0.22 * u + 0.78 * u * u);
      rock.rotation.set(u * 4, u * 3.4, u);
      flight.scale.setScalar(0.58 + 0.48 * u);
    },
    () => {
      onImpact();
      fx.flash(ground, 0xffd58a, 3, 0.17);
      fx.ring(ground, 0xff9934, 0.28, 2.62, 0.37);
      fx.burstVec(ground, 0xffa034, 38, 5.5, { up: 1, grav: 7, life: 0.7 });
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.17,
          dist = 1.25 + (i % 3) * 0.52;
        const chip = new T.Mesh(
          new T.IcosahedronGeometry(0.11 + (i % 3) * 0.06, 0),
          new T.MeshStandardMaterial({ color: 0x813c27, flatShading: true }),
        );
        fx.addTimed(chip, 0.58 + (i % 3) * 0.06, (u) => {
          chip.position.set(
            ground.x + Math.cos(a) * dist * u,
            ground.y + 4 * u * (1 - u) * (1 + (i % 3) * 0.36),
            ground.z + Math.sin(a) * dist * u,
          );
          chip.rotation.set(u * 7, a + u * 5, 0);
          chip.scale.setScalar(1 - u * u);
        });
      }
    },
  );
}

// Freeze the departure pose. Geometry stays owned by the rig.
export function shadeEcho(fx: FxSystem, root: T.Object3D) {
  const echo = new T.Group();
  const ink = new T.MeshBasicMaterial({
    color: 0x9061d8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  root.updateWorldMatrix(true, true);
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || obj.userData.ink) return;
    const shell = new T.Mesh(obj.geometry, ink);
    shell.matrixAutoUpdate = false;
    shell.matrix.copy(obj.matrixWorld);
    echo.add(shell);
  });
  fx.group.add(echo);
  fx.addTimed(
    null,
    0.27,
    (u) => {
      ink.opacity = 0.34 * (1 - u) * (1 - u);
    },
    () => {
      echo.removeFromParent();
      ink.dispose();
    },
  );
}
