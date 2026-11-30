// Tests unitaires de la logique de comptage (aucune caméra requise).
import assert from 'node:assert/strict';
import {
  angleAt,
  elbowAngle,
  createRepCounter,
  DOWN_ANGLE,
  UP_ANGLE
} from '../src/lib/repCounter.js';

let failed = 0;
let total = 0;
function check(name, fn) {
  total += 1;
  try {
    fn();
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}\n    ${err.message}`);
  }
}

// Bras dont l'angle au coude vaut `deg` : épaule (-1,0), coude (0,0), poignet tourné.
function armWithAngle(deg) {
  const rad = ((180 - deg) * Math.PI) / 180;
  return [
    { x: -1, y: 0, visibility: 0.99 },
    { x: 0, y: 0, visibility: 0.99 },
    { x: Math.cos(rad), y: Math.sin(rad), visibility: 0.99 }
  ];
}

// Pose complète (33 points) avec deux bras aux angles demandés.
function fullPose(leftDeg, rightDeg, visibility = 0.99) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const left = armWithAngle(leftDeg);
  const right = armWithAngle(rightDeg);
  [11, 13, 15].forEach((idx, i) => {
    lm[idx] = { ...left[i], visibility };
  });
  [12, 14, 16].forEach((idx, i) => {
    lm[idx] = { ...right[i], visibility };
  });
  return lm;
}

const near = (actual, expected, tolerance = 1) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `attendu ~${expected}, obtenu ${actual}`);

check('angleAt : bras tendu ≈ 180°', () => {
  const [a, b, c] = armWithAngle(180);
  near(angleAt(a, b, c), 180);
});

check('angleAt : coude plié à 90°', () => {
  const [a, b, c] = armWithAngle(90);
  near(angleAt(a, b, c), 90);
});

check('elbowAngle : moyenne des deux bras', () => {
  near(elbowAngle(fullPose(90, 170)), 130);
});

check('elbowAngle : ignore un bras caché', () => {
  const pose = fullPose(90, 170);
  pose[11].visibility = 0.05;
  pose[13].visibility = 0.05;
  pose[15].visibility = 0.05;
  near(elbowAngle(pose), 170);
});

check('elbowAngle : null sans bras visible', () => {
  assert.equal(elbowAngle(fullPose(90, 90, 0.01)), null);
  assert.equal(elbowAngle(null), null);
  assert.equal(elbowAngle([]), null);
});

check('seuils : descente < 100°, remontée > 155°', () => {
  assert.equal(DOWN_ANGLE, 100);
  assert.equal(UP_ANGLE, 155);
});

check('une pompe complète compte 1 fois', () => {
  const c = createRepCounter();
  assert.equal(c.update(60, 1000).counted, false);
  const up = c.update(170, 2000);
  assert.equal(up.counted, true);
  assert.equal(up.reps, 1);
});

check('rester tendu ne compte pas', () => {
  const c = createRepCounter();
  c.update(170, 1000);
  c.update(172, 2000);
  assert.equal(c.reps, 0);
});

check('descente partielle (120°) ne compte pas', () => {
  const c = createRepCounter();
  c.update(120, 1000);
  c.update(170, 2000);
  assert.equal(c.reps, 0);
});

check('anti-rebond : deux remontées en 100 ms comptent 1 fois', () => {
  const c = createRepCounter();
  c.update(60, 1000);
  assert.equal(c.update(170, 1100).counted, true);
  c.update(60, 1150);
  assert.equal(c.update(170, 1200).counted, false);
  assert.equal(c.reps, 1);
});

check('trois pompes espacées comptent 3', () => {
  const c = createRepCounter();
  let t = 0;
  for (let i = 0; i < 3; i += 1) {
    c.update(50, t);
    t += 800;
    c.update(175, t);
    t += 800;
  }
  assert.equal(c.reps, 3);
});

check('valeurs invalides ignorées', () => {
  const c = createRepCounter();
  [NaN, null, undefined, 'abc'].forEach((v) => {
    assert.equal(c.update(v, 1000).counted, false);
  });
  assert.equal(c.reps, 0);
});

check('comptage manuel add()', () => {
  const c = createRepCounter();
  assert.equal(c.add(5), 5);
  assert.equal(c.add(0), 5);
  assert.equal(c.add(-3), 2);
});

check('reset() remet à zéro', () => {
  const c = createRepCounter();
  c.add(7);
  c.reset();
  assert.equal(c.reps, 0);
  assert.equal(c.phase, 'up');
  c.update(60, 5000);
  assert.equal(c.phase, 'down');
});

check('phase suit la descente puis la remontée', () => {
  const c = createRepCounter();
  assert.equal(c.update(90, 1000).phase, 'down');
  assert.equal(c.update(160, 2000).phase, 'up');
});

console.log(failed ? `\n${failed} test(s) de comptage en échec` : `\n${total}/${total} tests de comptage réussis`);
if (failed) process.exitCode = 1;
