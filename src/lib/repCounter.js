// Logique pure du comptage de pompes : angles du coude + machine à états plié/tendu.
// Extraite du composant caméra pour être testable sans navigateur ni webcam.

export const DOWN_ANGLE = 100; // coude plié sous cet angle = position basse
export const UP_ANGLE = 155; // coude tendu au-delà = position haute validée
export const MIN_REP_INTERVAL = 300; // ms : anti-rebond entre deux pompes
export const MIN_VISIBILITY = 0.4; // confiance minimale d'un point du corps

const isNum = (n) => typeof n === 'number' && n - n === 0;

export function angleAt(a, b, c) {
  const ab = Math.atan2(a.y - b.y, a.x - b.x);
  const cb = Math.atan2(c.y - b.y, c.x - b.x);
  let deg = Math.abs(ab - cb) * (180 / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

export function isVisible(landmark) {
  return !!landmark && (landmark.visibility ?? 1) > MIN_VISIBILITY;
}

// Moyenne des angles des deux coudes (gauche 11-13-15, droit 12-14-16).
// Renvoie null si aucun bras n'est visible.
export function elbowAngle(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 17) return null;
  const angles = [];
  if (isVisible(landmarks[11]) && isVisible(landmarks[13]) && isVisible(landmarks[15])) {
    angles.push(angleAt(landmarks[11], landmarks[13], landmarks[15]));
  }
  if (isVisible(landmarks[12]) && isVisible(landmarks[14]) && isVisible(landmarks[16])) {
    angles.push(angleAt(landmarks[12], landmarks[14], landmarks[16]));
  }
  if (!angles.length) return null;
  return angles.reduce((sum, a) => sum + a, 0) / angles.length;
}

export function createRepCounter(options = {}) {
  const downAngle = options.downAngle ?? DOWN_ANGLE;
  const upAngle = options.upAngle ?? UP_ANGLE;
  const minInterval = options.minRepInterval ?? MIN_REP_INTERVAL;

  let phase = 'up';
  let reps = 0;
  let lastRepAt = 0;
  let angle = null;

  return {
    get phase() {
      return phase;
    },
    get reps() {
      return reps;
    },
    get angle() {
      return angle;
    },
    reset() {
      phase = 'up';
      reps = 0;
      lastRepAt = 0;
      angle = null;
    },
    // Comptage manuel (+1, +5…) quand la caméra n'est pas disponible.
    add(n = 1) {
      const step = Math.trunc(Number(n) || 0);
      if (!step) return reps;
      reps = Math.max(0, reps + step);
      return reps;
    },
    // Appelé à chaque image. Une pompe = descendre sous downAngle puis remonter au-dessus de upAngle.
    update(value, now = Date.now()) {
      if (!isNum(value)) {
        return { counted: false, reps, phase, angle };
      }
      angle = value;
      let counted = false;

      if (value < downAngle && phase === 'up') {
        phase = 'down';
      } else if (value > upAngle && phase === 'down') {
        phase = 'up';
        if (now - lastRepAt > minInterval) {
          lastRepAt = now;
          reps += 1;
          counted = true;
        }
      }

      return { counted, reps, phase, angle };
    }
  };
}
