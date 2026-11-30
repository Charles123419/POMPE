import { useCallback, useEffect, useRef, useState } from 'react';
import { fmt } from '../lib/format.js';

const DOWN_ANGLE = 100;
const UP_ANGLE = 155;
const MIN_REP_INTERVAL = 300;

const SKELETON = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28]
];

function angleAt(a, b, c) {
  const ab = Math.atan2(a.y - b.y, a.x - b.x);
  const cb = Math.atan2(c.y - b.y, c.x - b.x);
  let deg = Math.abs(ab - cb) * (180 / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

function drawPose(canvas, landmarks) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!landmarks) return;

  const w = canvas.width;
  const h = canvas.height;
  const seen = (i) => landmarks[i] && (landmarks[i].visibility ?? 1) > 0.4;

  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, w / 200);
  ctx.strokeStyle = 'rgba(201, 255, 61, 0.95)';
  ctx.shadowColor = 'rgba(201, 255, 61, 0.55)';
  ctx.shadowBlur = Math.max(4, w / 160);
  for (const [a, b] of SKELETON) {
    if (!seen(a) || !seen(b)) continue;
    ctx.beginPath();
    ctx.moveTo(landmarks[a].x * w, landmarks[a].y * h);
    ctx.lineTo(landmarks[b].x * w, landmarks[b].y * h);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#38e1ff';
  for (let i = 11; i <= 28; i += 1) {
    if (!seen(i)) continue;
    ctx.beginPath();
    ctx.arc(landmarks[i].x * w, landmarks[i].y * h, Math.max(2.5, w / 320), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff4d8d';
  for (const i of [13, 14]) {
    if (!seen(i)) continue;
    ctx.beginPath();
    ctx.arc(landmarks[i].x * w, landmarks[i].y * h, Math.max(5, w / 150), 0, Math.PI * 2);
    ctx.fill();
  }
}

function speak(text) {
  try {
    if (typeof speechSynthesis === 'undefined') return;
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = 'fr-FR';
    utterance.rate = 1.2;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  } catch {
    /* la synthèse vocale est optionnelle */
  }
}

export default function Workout({ user, todayTotal, onSaved, onBack }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const mountedRef = useRef(true);
  const voiceRef = useRef(true);
  const stateRef = useRef({
    phase: 'up',
    reps: 0,
    lastVideoTime: -1,
    lastRepAt: 0,
    lastAnglePush: 0,
    lostSince: 0
  });

  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [reps, setReps] = useState(0);
  const [phase, setPhase] = useState('up');
  const [angle, setAngle] = useState(null);
  const [poseSeen, setPoseSeen] = useState(false);
  const [setTarget, setSetTarget] = useState(15);
  const [voice, setVoice] = useState(true);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus('idle');
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stop();
      if (landmarkerRef.current) {
        landmarkerRef.current.close?.();
        landmarkerRef.current = null;
      }
    };
  }, [stop]);

  const handlePose = useCallback((landmarks) => {
    const state = stateRef.current;

    if (!landmarks) {
      if (!state.lostSince) state.lostSince = Date.now();
      if (Date.now() - state.lostSince > 900) setPoseSeen(false);
      drawPose(canvasRef.current, null);
      return;
    }
    state.lostSince = 0;
    setPoseSeen(true);

    const seen = (i) => landmarks[i] && (landmarks[i].visibility ?? 1) > 0.45;
    const angles = [];
    if (seen(11) && seen(13) && seen(15)) angles.push(angleAt(landmarks[11], landmarks[13], landmarks[15]));
    if (seen(12) && seen(14) && seen(16)) angles.push(angleAt(landmarks[12], landmarks[14], landmarks[16]));

    if (angles.length) {
      const value = angles.reduce((sum, a) => sum + a, 0) / angles.length;
      const now = Date.now();

      if (value < DOWN_ANGLE && state.phase === 'up') {
        state.phase = 'down';
        if (mountedRef.current) setPhase('down');
      } else if (value > UP_ANGLE && state.phase === 'down') {
        state.phase = 'up';
        if (mountedRef.current) setPhase('up');
        if (now - state.lastRepAt > MIN_REP_INTERVAL) {
          state.lastRepAt = now;
          state.reps += 1;
          if (mountedRef.current) setReps(state.reps);
          if (voiceRef.current) speak(state.reps);
        }
      }

      if (now - state.lastAnglePush > 110 && mountedRef.current) {
        state.lastAnglePush = now;
        setAngle(Math.round(value));
      }
    }

    drawPose(canvasRef.current, landmarks);
  }, []);

  const loop = useCallback(() => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker || !mountedRef.current) return;

    if (video.readyState >= 2 && video.currentTime !== stateRef.current.lastVideoTime) {
      stateRef.current.lastVideoTime = video.currentTime;
      try {
        const result = landmarker.detectForVideo(video, performance.now());
        handlePose(result?.landmarks?.[0] || null);
      } catch {
        /* frame ignorée */
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, [handlePose]);

  const start = async () => {
    setError('');
    setSaved('');
    setStatus('loading');

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setError(
        'La caméra n\'est pas disponible dans ce navigateur (ou la page n\'est pas en HTTPS). Tu peux compter tes pompes à la main ci-dessous.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();

      if (!landmarkerRef.current) {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks('/wasm');
        const build = (delegate) => ({
          baseOptions: {
            modelAssetPath: '/models/pose_landmarker_lite.task',
            delegate
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
        try {
          landmarkerRef.current = await vision.PoseLandmarker.createFromOptions(fileset, build('GPU'));
        } catch {
          landmarkerRef.current = await vision.PoseLandmarker.createFromOptions(fileset, build('CPU'));
        }
      }

      const canvas = canvasRef.current;
      if (canvas && video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      setStatus('running');
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stop();
      setStatus('error');
      if (err?.name === 'NotAllowedError') {
        setError('Accès caméra refusé. Autorise la caméra dans ton navigateur, puis réessaie.');
      } else if (err?.name === 'NotFoundError') {
        setError('Aucune caméra détectée sur cet appareil. Tu peux compter à la main ci-dessous.');
      } else {
        setError('Impossible de démarrer la caméra ou le modèle de vision. Tu peux compter à la main.');
      }
    }
  };

  const addManual = (n) => {
    const next = stateRef.current.reps + n;
    stateRef.current.reps = next;
    setReps(next);
  };

  const finish = async () => {
    const value = stateRef.current.reps;
    if (value <= 0) {
      setSaved('Fais au moins une pompe avant d\'enregistrer.');
      return;
    }
    await onSaved(value);
    stateRef.current.reps = 0;
    stateRef.current.phase = 'up';
    setReps(0);
    setPhase('up');
    setSaved(`Séance de ${fmt(value)} pompes enregistrée 💪`);
  };

  const pct = setTarget > 0 ? Math.min(1, reps / setTarget) : 0;

  return (
    <>
      <div className="row">
        <button type="button" className="icon-btn" onClick={() => { stop(); onBack(); }}>
          ← Retour
        </button>
        <span className="tiny">Déjà {fmt(todayTotal)} pompes aujourd'hui</span>
      </div>

      <div className="cam-stage">
        <video ref={videoRef} className="cam-video" playsInline muted autoPlay />
        <canvas ref={canvasRef} className="cam-canvas" width={640} height={480} />

        {(status === 'idle' || status === 'loading' || status === 'error') && (
          <div className="cam-placeholder">
            <div className="cta-icon">⦿</div>
            <strong style={{ fontSize: 17 }}>
              {status === 'loading' ? 'Démarrage de la caméra…' : 'Compteur de pompes par IA'}
            </strong>
            <p className="tiny" style={{ maxWidth: 340 }}>
              Pose ton téléphone au sol, de profil ou légèrement de face, pour que l'épaule, le coude
              et le poignet soient visibles. Chaque remontée valide une pompe.
            </p>
            {status !== 'loading' && (
              <button type="button" className="btn btn-primary" style={{ maxWidth: 260 }} onClick={start}>
                Activer la caméra
              </button>
            )}
            {error && <div className="error" style={{ maxWidth: 360 }}>{error}</div>}
          </div>
        )}

        <div className="cam-overlay">
          <div className="cam-hud">
            <div className="cam-count">
              {reps}/{setTarget}
              <small> pompes</small>
            </div>
            <div className="cam-angle">
              {poseSeen ? `coude ${angle ?? '—'}°` : 'cherche une personne…'}
            </div>
          </div>
          {status === 'running' && (
            <div className={`cam-phase ${phase}`}>
              {phase === 'down' ? 'Remonte !' : poseSeen ? 'Descends' : 'Place-toi dans le cadre'}
            </div>
          )}
        </div>
      </div>

      <div className="card card-tight">
        <div className="row" style={{ marginBottom: 10 }}>
          <div>
            <div className="stat-label">Série en cours</div>
            <div style={{ fontWeight: 900, fontSize: 20 }}>
              {reps} / {setTarget} ({Math.round(pct * 100)}%)
            </div>
          </div>
          <div className="set-target">
            {[10, 15, 20, 30].map((n) => (
              <button
                key={n}
                type="button"
                className={`mini-chip ${setTarget === n ? 'active' : ''}`}
                onClick={() => setSetTarget(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="cam-controls">
          {status === 'running' ? (
            <button type="button" className="btn btn-ghost" onClick={stop}>
              Arrêter la caméra
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={start}>
              {status === 'error' ? 'Réessayer la caméra' : 'Caméra'}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => addManual(1)}>
            +1 manuel
          </button>
          <button type="button" className="btn btn-primary" onClick={finish}>
            Enregistrer {reps > 0 ? fmt(reps) : ''}
          </button>
        </div>

        <div className="row" style={{ marginTop: 12 }}>
          <label className="check-row" style={{ margin: 0 }}>
            <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
            <span>Compter à voix haute</span>
          </label>
          <button
            type="button"
            className="mini-chip"
            onClick={() => {
              stateRef.current.reps = 0;
              stateRef.current.phase = 'up';
              setReps(0);
              setPhase('up');
              setSaved('');
            }}
          >
            Réinitialiser
          </button>
        </div>

        {saved && <p className="tiny" style={{ marginTop: 10, color: 'var(--lime)' }}>{saved}</p>}
      </div>

      <div className="card card-tight">
        <div className="section-title">Comment ça marche</div>
        <ul className="warn-list">
          <li>L'IA suit tes épaules, coudes et poignets : aucun capteur à porter.</li>
          <li>Coude plié sous ~100° puis tendu au-delà de ~155° = 1 pompe validée.</li>
          <li>Un chiffre comme <strong>1/15</strong> s'affiche en haut de l'image à chaque remontée.</li>
          <li>Rien n'est filmé ni envoyé : l'analyse se fait dans ton navigateur, seuls les chiffres sont sauvegardés.</li>
        </ul>
      </div>
    </>
  );
}
