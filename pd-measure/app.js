import { FilesetResolver, FaceLandmarker } from './vendor/vision_bundle.mjs';
import * as M from './pd-math.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ } },
};
let embedded = true;
try { embedded = window.self !== window.top; } catch { embedded = true; }
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const plug = n => (native && Cap.Plugins && Cap.Plugins[n]) || null;

/* ============================ language ============================ */
const T = {
  en: {
    heroT: 'Pupillary distance, measured to the half millimetre',
    heroP: 'Hold a bank card on your forehead, look into the lens, and the app captures a steady burst, finds both pupils in 3D and gives you every number a lab needs.',
    live: 'Live camera · auto capture', snap: 'Take photo', file: 'Choose photo', sample: 'Try the sample photo',
    mCard: 'Card on forehead', mIris: 'Iris only', wearing: 'Wearing the frame',
    howT: 'How to get a lab-grade reading', whatT: 'What you get', histT: 'Saved measurements',
    lookLens: 'Look into the lens', snapE: 'Snap', retake: 'Retake', results: 'Results',
    pdDist: 'Distance PD (binocular)', photoT: 'Measured photo', budT: 'Error budget', tblT: 'All values',
    namePh: 'Customer / your name', save: 'Save', copy: 'Copy results', dl: 'Download report', share: 'Share',
    swap: 'Swap R/L', edit: 'Adjust marks', new: 'New measurement', setT: 'Measurement settings', reset: 'Defaults', done: 'Done',
    loading: 'Loading the face model', ready: 'Face model ready · works offline after first load', loadFail: 'Could not load the face model. Check the connection and reload.',
    analysing: 'Finding pupils in 3D…', noFace: 'No face found. Use a sharp, front-facing photo with both eyes open.',
    camErr: 'Camera not available here. Use “Take photo” instead.',
    noGL: 'This browser has graphics acceleration (WebGL) turned off. Open the app in Chrome or Safari.',
    chFace: 'Face', chDist: 'Distance', chLevel: 'Eye level', chStraight: 'Straight', chEyes: 'Eyes open', chSteady: 'Steady', chLight: 'Light', chCard: 'Card',
    tFace: 'Bring your face into the oval', tCloser: 'Move a little closer', tFarther: 'Move back a little', tUp: 'Raise the phone to eye level', tDown: 'Lower the phone to eye level',
    tCenter: 'Centre your face', tStraight: 'Face the camera straight, head level', tEyes: 'Open your eyes wide', tSteady: 'Hold still', tLight: 'Face a window or a lamp',
    tCard: 'Press the card flat on your forehead, long side across', tHold: 'Perfect — hold still', tCap: 'Capturing…',
    tabCard: '1 · Card edges', tabEyes: '2 · Pupils & bridge', tabFrame: '3 · Frame box',
    insCard: 'Drag the two amber lines onto the left and right edges of the card. Tap Snap to lock onto the edge. Use the arrows for fine moves.',
    insEyes: 'Pupil centres and the nose-bridge line are found automatically. Drag them only if they are clearly off.',
    insFrame: 'Drag each white line onto the inside edge of the frame rim: top, bottom, nose side and temple side, for both lenses.',
    rdPD: 'PD', rdMono: 'R / L', rdFH: 'FH R / L', rdSigma: 'Error ±',
    cMonoR: 'Right eye mono PD', cMonoL: 'Left eye mono PD', cNear: 'Near PD', cNearR: 'Near mono R', cNearL: 'Near mono L',
    cFhR: 'Fitting height R', cFhL: 'Fitting height L', cA: 'Lens width A', cB: 'Lens height B', cDBL: 'Bridge DBL', cDBC: 'Frame PD (A + DBL)',
    cHvidR: 'Iris diameter R', cHvidL: 'Iris diameter L', cDist: 'Camera distance', cFace: 'Face width', cInner: 'Inner canthal', cOuter: 'Outer canthal',
    cAsPhoto: 'PD as photographed', cPose: 'Head turn / tilt', cReadAt: 'at reading distance',
    gA: 'Lab grade', gB: 'Very good', gC: 'Good — re-measure for progressives', gD: 'Rough — re-measure',
    wIris: 'Iris-only mode assumes an average iris of 11.7 mm. Use a card for dispensing-grade accuracy.',
    wCardMiss: 'The card edges were not found automatically. Check that both amber lines sit exactly on the card edges.',
    wYaw: 'The head was turned by {v}°. Face the camera straight for the best mono PDs.',
    wPitch: 'The head was tilted up or down by {v}°. Fitting heights may be off.',
    wClose: 'The camera was closer than 25 cm. Hold it at 30–45 cm.', wFar: 'The camera was far away. Hold it at 30–45 cm.',
    wMirror: 'Selfie photos are sometimes saved mirrored. If right and left look swapped, tap Swap R/L.',
    wSample: 'Sample photo with a card added for demonstration. Your own photo gives your own numbers.',
    wFrame: 'Fitting heights assume the frame is adjusted as it will be worn and the camera was at eye level.',
    saved: 'Saved', copied: 'Copied', noHist: 'Nothing saved yet. Results you save appear here, on this device only.',
    rx: 'Rx card', near: 'Near', mm: 'mm', cm: 'cm',
    steps: [
      ['Card on forehead', 'Any bank, ID or loyalty card (85.6 mm). Press it flat just above the eyebrows, long side across.'],
      ['Phone at eye level', 'Hold the phone 30–45 cm away, straight in front of your eyes, in good even light.'],
      ['Look into the lens', 'Look at the small camera dot, not the screen. The app captures a 12-frame burst on its own.'],
      ['Check and read', 'Confirm the card edges, add the frame box if you wear the frame, and read the numbers.'],
    ],
    facts: [
      ['Distance & near PD', 'Binocular and monocular PDs, corrected for the eyes converging on the camera.'],
      ['Fitting heights', 'Pupil to lens bottom for each eye, corrected for camera height parallax — for progressives and bifocals.'],
      ['Frame & face', 'Boxing A, B and DBL, iris diameters, canthal widths, face width, and a 1-sigma error estimate.'],
    ],
    fld: {
      cardW: ['Reference card width', 'ID-1 cards are 85.60 mm'], cardOffset: ['Card in front of pupils', 'Depth from card to entrance pupils'],
      hvid: ['Average iris diameter', 'Used in iris-only mode'], vertex: ['Vertex distance', 'Cornea to back of lens'],
      readDist: ['Near working distance', 'Spectacle plane to the page'], crCornea: ['Eye centre of rotation', 'Behind the corneal apex'],
      fovDiag: ['Camera field of view (diagonal, °)', 'Used when the photo has no lens data'], distOverride: ['Measured camera distance', '0 = estimate automatically'],
    },
  },
  kn: {
    heroT: 'ಪ್ಯೂಪಿಲರಿ ಡಿಸ್ಟೆನ್ಸ್ — ಅರ್ಧ ಮಿಲಿಮೀಟರ್ ನಿಖರತೆಯಲ್ಲಿ',
    heroP: 'ಹಣೆಯ ಮೇಲೆ ಒಂದು ಬ್ಯಾಂಕ್ ಕಾರ್ಡ್ ಇಟ್ಟು, ಕ್ಯಾಮೆರಾ ಲೆನ್ಸ್ ಕಡೆ ನೋಡಿ. ಆ್ಯಪ್ ತಾನೇ ಸ್ಥಿರವಾದ ಫೋಟೋಗಳನ್ನು ತೆಗೆದು, ಎರಡೂ ಕಣ್ಣುಗುಡ್ಡೆಗಳನ್ನು 3D ಯಲ್ಲಿ ಗುರುತಿಸಿ, ಲ್ಯಾಬ್‌ಗೆ ಬೇಕಾದ ಎಲ್ಲ ಅಳತೆಗಳನ್ನು ಕೊಡುತ್ತದೆ.',
    live: 'ಲೈವ್ ಕ್ಯಾಮೆರಾ · ತಾನೇ ಫೋಟೋ', snap: 'ಫೋಟೋ ತೆಗೆಯಿರಿ', file: 'ಫೋಟೋ ಆರಿಸಿ', sample: 'ಮಾದರಿ ಫೋಟೋದಲ್ಲಿ ನೋಡಿ',
    mCard: 'ಹಣೆಯ ಮೇಲೆ ಕಾರ್ಡ್', mIris: 'ಐರಿಸ್ ಮಾತ್ರ', wearing: 'ಫ್ರೇಮ್ ಧರಿಸಿದ್ದೇನೆ',
    howT: 'ಲ್ಯಾಬ್ ಮಟ್ಟದ ಅಳತೆ ಪಡೆಯುವುದು ಹೇಗೆ', whatT: 'ನಿಮಗೆ ಸಿಗುವ ಅಳತೆಗಳು', histT: 'ಉಳಿಸಿದ ಅಳತೆಗಳು',
    lookLens: 'ಲೆನ್ಸ್ ಕಡೆ ನೋಡಿ', snapE: 'ಹೊಂದಿಸು', retake: 'ಮತ್ತೆ ತೆಗೆ', results: 'ಫಲಿತಾಂಶ',
    pdDist: 'ದೂರದ PD (ಎರಡೂ ಕಣ್ಣು)', photoT: 'ಅಳತೆ ಮಾಡಿದ ಫೋಟೋ', budT: 'ದೋಷದ ಲೆಕ್ಕ', tblT: 'ಎಲ್ಲ ಅಳತೆಗಳು',
    namePh: 'ಗ್ರಾಹಕರ / ನಿಮ್ಮ ಹೆಸರು', save: 'ಉಳಿಸಿ', copy: 'ಕಾಪಿ ಮಾಡಿ', dl: 'ರಿಪೋರ್ಟ್ ಡೌನ್‌ಲೋಡ್', share: 'ಹಂಚಿಕೊಳ್ಳಿ',
    swap: 'ಬಲ/ಎಡ ಬದಲಿಸು', edit: 'ಗುರುತು ಸರಿಪಡಿಸಿ', new: 'ಹೊಸ ಅಳತೆ', setT: 'ಅಳತೆಯ ಸೆಟ್ಟಿಂಗ್‌ಗಳು', reset: 'ಮೂಲ ಮೌಲ್ಯ', done: 'ಆಯಿತು',
    loading: 'ಮುಖ ಗುರುತಿಸುವ ಮಾಡೆಲ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ', ready: 'ಮಾಡೆಲ್ ಸಿದ್ಧ · ಮೊದಲ ಬಾರಿಯ ನಂತರ ಆಫ್‌ಲೈನ್‌ನಲ್ಲೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ', loadFail: 'ಮಾಡೆಲ್ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ನೋಡಿ, ಮತ್ತೆ ತೆರೆಯಿರಿ.',
    analysing: 'ಕಣ್ಣುಗುಡ್ಡೆಗಳನ್ನು 3D ಯಲ್ಲಿ ಹುಡುಕುತ್ತಿದೆ…', noFace: 'ಮುಖ ಸಿಗಲಿಲ್ಲ. ಎರಡೂ ಕಣ್ಣು ತೆರೆದ, ನೇರವಾದ, ಸ್ಪಷ್ಟ ಫೋಟೋ ಬಳಸಿ.',
    camErr: 'ಇಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಸಿಗುತ್ತಿಲ್ಲ. “ಫೋಟೋ ತೆಗೆಯಿರಿ” ಬಳಸಿ.',
    noGL: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ WebGL ಆಫ್ ಆಗಿದೆ. Chrome ಅಥವಾ Safari ಯಲ್ಲಿ ತೆರೆಯಿರಿ.',
    chFace: 'ಮುಖ', chDist: 'ದೂರ', chLevel: 'ಕಣ್ಣಿನ ಮಟ್ಟ', chStraight: 'ನೇರ', chEyes: 'ಕಣ್ಣು ತೆರೆದಿದೆ', chSteady: 'ಸ್ಥಿರ', chLight: 'ಬೆಳಕು', chCard: 'ಕಾರ್ಡ್',
    tFace: 'ಮುಖವನ್ನು ಅಂಡಾಕಾರದೊಳಗೆ ತನ್ನಿ', tCloser: 'ಸ್ವಲ್ಪ ಹತ್ತಿರ ಬನ್ನಿ', tFarther: 'ಸ್ವಲ್ಪ ಹಿಂದೆ ಸರಿಯಿರಿ', tUp: 'ಫೋನನ್ನು ಕಣ್ಣಿನ ಮಟ್ಟಕ್ಕೆ ಎತ್ತಿ', tDown: 'ಫೋನನ್ನು ಕಣ್ಣಿನ ಮಟ್ಟಕ್ಕೆ ಇಳಿಸಿ',
    tCenter: 'ಮುಖವನ್ನು ಮಧ್ಯಕ್ಕೆ ತನ್ನಿ', tStraight: 'ಕ್ಯಾಮೆರಾಗೆ ನೇರವಾಗಿ ನೋಡಿ, ತಲೆ ಸಮತಟ್ಟಾಗಿರಲಿ', tEyes: 'ಕಣ್ಣುಗಳನ್ನು ಚೆನ್ನಾಗಿ ತೆರೆಯಿರಿ', tSteady: 'ಅಲುಗಾಡದೆ ಇರಿ', tLight: 'ಕಿಟಕಿ ಅಥವಾ ದೀಪದ ಕಡೆ ಮುಖ ಮಾಡಿ',
    tCard: 'ಕಾರ್ಡನ್ನು ಹಣೆಗೆ ಸಮತಟ್ಟಾಗಿ ಒತ್ತಿ, ಉದ್ದದ ಬದಿ ಅಡ್ಡವಾಗಿರಲಿ', tHold: 'ಸರಿಯಾಗಿದೆ — ಅಲುಗಾಡಬೇಡಿ', tCap: 'ಫೋಟೋ ತೆಗೆಯುತ್ತಿದೆ…',
    tabCard: '1 · ಕಾರ್ಡ್ ಅಂಚು', tabEyes: '2 · ಕಣ್ಣುಗುಡ್ಡೆ ಮತ್ತು ಮೂಗು', tabFrame: '3 · ಫ್ರೇಮ್ ಬಾಕ್ಸ್',
    insCard: 'ಎರಡು ಹಳದಿ ಗೆರೆಗಳನ್ನು ಕಾರ್ಡಿನ ಎಡ ಮತ್ತು ಬಲ ಅಂಚಿನ ಮೇಲೆ ಎಳೆದು ಇಡಿ. ಅಂಚಿಗೆ ಹೊಂದಿಸಲು “ಹೊಂದಿಸು” ಒತ್ತಿ. ಸೂಕ್ಷ್ಮ ಬದಲಾವಣೆಗೆ ಬಾಣದ ಗುಂಡಿಗಳು.',
    insEyes: 'ಕಣ್ಣುಗುಡ್ಡೆಯ ಕೇಂದ್ರ ಮತ್ತು ಮೂಗಿನ ಮಧ್ಯರೇಖೆ ತಾನೇ ಸಿಗುತ್ತದೆ. ಸ್ಪಷ್ಟವಾಗಿ ತಪ್ಪಿದ್ದರೆ ಮಾತ್ರ ಎಳೆಯಿರಿ.',
    insFrame: 'ಪ್ರತಿ ಬಿಳಿ ಗೆರೆಯನ್ನು ಫ್ರೇಮ್ ರಿಮ್‌ನ ಒಳ ಅಂಚಿಗೆ ಎಳೆಯಿರಿ: ಮೇಲೆ, ಕೆಳಗೆ, ಮೂಗಿನ ಬದಿ, ಕಿವಿಯ ಬದಿ — ಎರಡೂ ಲೆನ್ಸ್‌ಗೆ.',
    rdPD: 'PD', rdMono: 'ಬಲ / ಎಡ', rdFH: 'FH ಬಲ / ಎಡ', rdSigma: 'ದೋಷ ±',
    cMonoR: 'ಬಲಗಣ್ಣಿನ ಮೊನೊ PD', cMonoL: 'ಎಡಗಣ್ಣಿನ ಮೊನೊ PD', cNear: 'ಹತ್ತಿರದ PD', cNearR: 'ಹತ್ತಿರ ಮೊನೊ ಬಲ', cNearL: 'ಹತ್ತಿರ ಮೊನೊ ಎಡ',
    cFhR: 'ಫಿಟ್ಟಿಂಗ್ ಎತ್ತರ ಬಲ', cFhL: 'ಫಿಟ್ಟಿಂಗ್ ಎತ್ತರ ಎಡ', cA: 'ಲೆನ್ಸ್ ಅಗಲ A', cB: 'ಲೆನ್ಸ್ ಎತ್ತರ B', cDBL: 'ಬ್ರಿಡ್ಜ್ DBL', cDBC: 'ಫ್ರೇಮ್ PD (A + DBL)',
    cHvidR: 'ಐರಿಸ್ ವ್ಯಾಸ ಬಲ', cHvidL: 'ಐರಿಸ್ ವ್ಯಾಸ ಎಡ', cDist: 'ಕ್ಯಾಮೆರಾ ದೂರ', cFace: 'ಮುಖದ ಅಗಲ', cInner: 'ಒಳ ಕಣ್ಣಂಚು ಅಂತರ', cOuter: 'ಹೊರ ಕಣ್ಣಂಚು ಅಂತರ',
    cAsPhoto: 'ಫೋಟೋದಲ್ಲಿ ಕಂಡ PD', cPose: 'ತಲೆ ತಿರುವು / ಬಾಗು', cReadAt: 'ಓದುವ ದೂರದಲ್ಲಿ',
    gA: 'ಲ್ಯಾಬ್ ಮಟ್ಟ', gB: 'ತುಂಬಾ ಒಳ್ಳೆಯದು', gC: 'ಒಳ್ಳೆಯದು — ಪ್ರೋಗ್ರೆಸಿವ್‌ಗೆ ಮತ್ತೆ ಅಳೆಯಿರಿ', gD: 'ಸ್ಥೂಲ — ಮತ್ತೆ ಅಳೆಯಿರಿ',
    wIris: 'ಐರಿಸ್-ಮಾತ್ರ ವಿಧಾನವು ಸರಾಸರಿ 11.7 mm ಐರಿಸ್ ಎಂದು ಊಹಿಸುತ್ತದೆ. ಕನ್ನಡಕ ಮಾಡಿಸಲು ಕಾರ್ಡ್ ಬಳಸಿ.',
    wCardMiss: 'ಕಾರ್ಡ್ ಅಂಚು ತಾನೇ ಸಿಗಲಿಲ್ಲ. ಎರಡೂ ಹಳದಿ ಗೆರೆಗಳು ಕಾರ್ಡಿನ ಅಂಚಿನ ಮೇಲೆ ನಿಖರವಾಗಿ ಇವೆಯೇ ನೋಡಿ.',
    wYaw: 'ತಲೆ {v}° ತಿರುಗಿತ್ತು. ಸರಿಯಾದ ಮೊನೊ PD ಗೆ ನೇರವಾಗಿ ನೋಡಿ.',
    wPitch: 'ತಲೆ ಮೇಲೆ/ಕೆಳಗೆ {v}° ಬಾಗಿತ್ತು. ಫಿಟ್ಟಿಂಗ್ ಎತ್ತರ ತಪ್ಪಾಗಬಹುದು.',
    wClose: 'ಕ್ಯಾಮೆರಾ 25 cm ಗಿಂತ ಹತ್ತಿರ ಇತ್ತು. 30–45 cm ದೂರದಲ್ಲಿ ಹಿಡಿಯಿರಿ.', wFar: 'ಕ್ಯಾಮೆರಾ ತುಂಬಾ ದೂರ ಇತ್ತು. 30–45 cm ದೂರದಲ್ಲಿ ಹಿಡಿಯಿರಿ.',
    wMirror: 'ಸೆಲ್ಫಿ ಫೋಟೋಗಳು ಕೆಲವೊಮ್ಮೆ ಕನ್ನಡಿ ರೂಪದಲ್ಲಿ ಉಳಿಯುತ್ತವೆ. ಬಲ-ಎಡ ಅದಲುಬದಲಾಗಿದ್ದರೆ “ಬಲ/ಎಡ ಬದಲಿಸು” ಒತ್ತಿ.',
    wSample: 'ಇದು ಮಾದರಿ ಫೋಟೋ, ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಕಾರ್ಡ್ ಸೇರಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಫೋಟೋ ನಿಮ್ಮದೇ ಅಳತೆ ಕೊಡುತ್ತದೆ.',
    wFrame: 'ಫ್ರೇಮ್ ಧರಿಸುವಂತೆಯೇ ಸರಿಪಡಿಸಿದ್ದು ಮತ್ತು ಕ್ಯಾಮೆರಾ ಕಣ್ಣಿನ ಮಟ್ಟದಲ್ಲಿತ್ತು ಎಂದು ಫಿಟ್ಟಿಂಗ್ ಎತ್ತರ ಊಹಿಸುತ್ತದೆ.',
    saved: 'ಉಳಿಸಲಾಗಿದೆ', copied: 'ಕಾಪಿ ಆಯಿತು', noHist: 'ಇನ್ನೂ ಏನೂ ಉಳಿಸಿಲ್ಲ. ಉಳಿಸಿದ ಅಳತೆಗಳು ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.',
    rx: 'Rx ಕಾರ್ಡ್', near: 'ಹತ್ತಿರ', mm: 'mm', cm: 'cm',
    steps: [
      ['ಹಣೆಯ ಮೇಲೆ ಕಾರ್ಡ್', 'ಯಾವುದೇ ಬ್ಯಾಂಕ್/ಐಡಿ ಕಾರ್ಡ್ (85.6 mm). ಹುಬ್ಬುಗಳ ಸ್ವಲ್ಪ ಮೇಲೆ, ಉದ್ದದ ಬದಿ ಅಡ್ಡವಾಗಿ, ಸಮತಟ್ಟಾಗಿ ಒತ್ತಿ ಹಿಡಿಯಿರಿ.'],
      ['ಕಣ್ಣಿನ ಮಟ್ಟದಲ್ಲಿ ಫೋನ್', 'ಫೋನನ್ನು 30–45 cm ದೂರದಲ್ಲಿ, ಕಣ್ಣುಗಳ ನೇರ ಎದುರು, ಸಮ ಬೆಳಕಿನಲ್ಲಿ ಹಿಡಿಯಿರಿ.'],
      ['ಲೆನ್ಸ್ ಕಡೆ ನೋಡಿ', 'ಸ್ಕ್ರೀನ್ ಅಲ್ಲ, ಸಣ್ಣ ಕ್ಯಾಮೆರಾ ಚುಕ್ಕೆಯನ್ನು ನೋಡಿ. ಆ್ಯಪ್ ತಾನೇ 12 ಫೋಟೋಗಳನ್ನು ತೆಗೆಯುತ್ತದೆ.'],
      ['ಪರಿಶೀಲಿಸಿ, ಓದಿ', 'ಕಾರ್ಡ್ ಅಂಚು ಖಚಿತಪಡಿಸಿ, ಫ್ರೇಮ್ ಧರಿಸಿದ್ದರೆ ಫ್ರೇಮ್ ಬಾಕ್ಸ್ ಸೇರಿಸಿ, ಅಳತೆಗಳನ್ನು ಓದಿ.'],
    ],
    facts: [
      ['ದೂರ ಮತ್ತು ಹತ್ತಿರದ PD', 'ಎರಡೂ ಕಣ್ಣಿನ ಮತ್ತು ಪ್ರತಿ ಕಣ್ಣಿನ PD — ಕ್ಯಾಮೆರಾ ಕಡೆ ಕಣ್ಣುಗಳು ಒಳಗೆ ತಿರುಗುವುದನ್ನು ಸರಿಪಡಿಸಿ.'],
      ['ಫಿಟ್ಟಿಂಗ್ ಎತ್ತರ', 'ಪ್ರತಿ ಕಣ್ಣಿಗೆ ಕಣ್ಣುಗುಡ್ಡೆಯಿಂದ ಲೆನ್ಸ್ ಕೆಳ ಅಂಚಿನವರೆಗೆ — ಕ್ಯಾಮೆರಾ ಎತ್ತರದ ಪ್ಯಾರಲಾಕ್ಸ್ ಸರಿಪಡಿಸಿ; ಪ್ರೋಗ್ರೆಸಿವ್/ಬೈಫೋಕಲ್‌ಗೆ.'],
      ['ಫ್ರೇಮ್ ಮತ್ತು ಮುಖ', 'A, B, DBL ಬಾಕ್ಸ್ ಅಳತೆ, ಐರಿಸ್ ವ್ಯಾಸ, ಕಣ್ಣಂಚು ಅಂತರ, ಮುಖದ ಅಗಲ, ಮತ್ತು ದೋಷದ ಅಂದಾಜು.'],
    ],
    fld: {
      cardW: ['ಕಾರ್ಡಿನ ಅಗಲ', 'ID-1 ಕಾರ್ಡ್‌ಗಳು 85.60 mm'], cardOffset: ['ಕಣ್ಣುಗುಡ್ಡೆಗಿಂತ ಕಾರ್ಡ್ ಮುಂದೆ', 'ಕಾರ್ಡ್‌ನಿಂದ ಪ್ಯೂಪಿಲ್‌ವರೆಗಿನ ಆಳ'],
      hvid: ['ಸರಾಸರಿ ಐರಿಸ್ ವ್ಯಾಸ', 'ಐರಿಸ್-ಮಾತ್ರ ವಿಧಾನದಲ್ಲಿ'], vertex: ['ವರ್ಟೆಕ್ಸ್ ದೂರ', 'ಕಾರ್ನಿಯಾದಿಂದ ಲೆನ್ಸ್ ಹಿಂಭಾಗ'],
      readDist: ['ಹತ್ತಿರದ ಕೆಲಸದ ದೂರ', 'ಕನ್ನಡಕದಿಂದ ಪುಸ್ತಕದವರೆಗೆ'], crCornea: ['ಕಣ್ಣಿನ ತಿರುಗುವ ಕೇಂದ್ರ', 'ಕಾರ್ನಿಯಾದ ಹಿಂದೆ'],
      fovDiag: ['ಕ್ಯಾಮೆರಾ ದೃಷ್ಟಿ ಕೋನ (°)', 'ಫೋಟೋದಲ್ಲಿ ಲೆನ್ಸ್ ಮಾಹಿತಿ ಇಲ್ಲದಾಗ'], distOverride: ['ಅಳೆದ ಕ್ಯಾಮೆರಾ ದೂರ', '0 = ತಾನೇ ಅಂದಾಜು'],
    },
  },
};
let lang = store.get('pdm.lang', 'en');
const t = (k, v) => { let s = (T[lang] && T[lang][k]) ?? T.en[k] ?? k; if (v !== undefined) s = String(s).replace('{v}', v); return s; };

/* ============================ settings & state ============================ */
let S = { ...M.DEFAULTS, ...store.get('pdm.settings', {}) };
let mode = store.get('pdm.mode', 'card');
let wearing = store.get('pdm.wearing', false);
let view = 'home';
let sess = null;          // current measurement session
let result = null;

const fmt = (v, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '—';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2600); }
function busy(msg) { $('busy').classList.toggle('on', !!msg); $('busyT').textContent = msg || ''; }

function show(v) {
  view = v;
  for (const id of ['home', 'live', 'mark', 'result']) $(id).classList.toggle('on', id === v);
  if (v !== 'result') cancelAnimationFrame(meshAnim);
  if (v === 'mark') { renderTabs(); requestAnimationFrame(() => { fitView(); draw(); }); }
  window.scrollTo(0, 0);
}

/* ============================ face model ============================ */
let lmImg = null, lmVid = null, loading = null;
async function fetchBytes(url, label) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const total = +res.headers.get('content-length') || 0;
  if (!res.body || !res.body.getReader) return new Uint8Array(await res.arrayBuffer());
  const rd = res.body.getReader(); const parts = []; let got = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    parts.push(value); got += value.length;
    $('loadMsg').textContent = `${label} · ${(got / 1048576).toFixed(1)}${total ? ' / ' + (total / 1048576).toFixed(1) : ''} MB`;
  }
  const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function ensureModels() {
  if (loading) return loading;
  loading = (async () => {
    const base = new URL('./vendor/wasm', import.meta.url).href;
    const simd = await FilesetResolver.isSimdSupported().catch(() => true);
    await fetchBytes(`vendor/wasm/${simd ? 'vision_wasm_internal' : 'vision_wasm_nosimd_internal'}.wasm`, t('loading') + ' 1/2').catch(() => null);
    let model;
    try { if (embedded) throw 0; model = await fetchBytes('models/face_landmarker.task', t('loading') + ' 2/2'); }
    catch {
      // fallback: the same model packed as a JS module (for hosts that do not serve .task files)
      $('loadMsg').textContent = t('loading') + ' 2/2';
      const b64 = (await import('./models/face_landmarker.model.js')).default;
      const bin = atob(b64); model = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) model[i] = bin.charCodeAt(i);
    }
    const fileset = await FilesetResolver.forVisionTasks(base);
    const opts = (runningMode, delegate) => ({
      baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode, numFaces: 1,
      outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    lmImg = await FaceLandmarker.createFromOptions(fileset, opts('IMAGE', 'CPU'));
    try { lmVid = await FaceLandmarker.createFromOptions(fileset, opts('VIDEO', 'GPU')); }
    catch { lmVid = await FaceLandmarker.createFromOptions(fileset, opts('VIDEO', 'CPU')); }
    $('loadMsg').textContent = t('ready');
  })().catch(e => { console.error(e); $('loadMsg').textContent = t('loadFail'); loading = null; throw e; });
  return loading;
}

function toFrame(res, w, h, flip = false) {
  if (!res || !res.faceLandmarks || !res.faceLandmarks.length) return null;
  const lm = res.faceLandmarks[0].map(p => ({ x: (flip ? 1 - p.x : p.x) * w, y: p.y * h, z: p.z * w }));
  const g = M.geometry(lm);
  let pose = M.poseFromMatrix(res.facialTransformationMatrixes && res.facialTransformationMatrixes[0] && res.facialTransformationMatrixes[0].data);
  if (pose && flip) pose = { ...pose, yaw: -pose.yaw, roll: -pose.roll };
  const bs = {};
  if (res.faceBlendshapes && res.faceBlendshapes[0]) for (const c of res.faceBlendshapes[0].categories) bs[c.categoryName] = c.score;
  return { g, pose, lm, bs };
}

/* ============================ photo input ============================ */
async function fromBlob(blob, source) {
  busy(t('analysing'));
  try {
    const buf = await blob.arrayBuffer();
    const ex = M.readExif(buf);
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, 4032 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    await ensureModels();
    const f1 = toFrame(lmImg.detect(c), c.width, c.height);
    if (!f1) { busy(); toast(t('noFace')); return; }
    const fc = document.createElement('canvas'); fc.width = c.width; fc.height = c.height;
    const x = fc.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0);
    const f2 = toFrame(lmImg.detect(fc), c.width, c.height, true);
    // EXIF 35 mm-equivalent focal length; valid at any resize (scales with the diagonal), not after cropping
    const f35 = ex.f35 || 0;
    startSession(c, [f1, f2].filter(Boolean), { f35, source });
  } catch (e) { console.error(e); toast(/webgl|texture|gl/i.test(String(e && (e.stack || e))) ? t('noGL') : t('noFace')); }
  busy();
}

/* ============================ live capture ============================ */
let stream = null, liveRun = false, liveState = 'aim', okSince = 0, burst = null, hist = [], lastLight = 128, lastCard = false, frameNo = 0;
const wc = document.createElement('canvas');
const BURST = 12;

async function startLive() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast(t('camErr')); return; }
  busy(t('loading'));
  try { await ensureModels(); } catch { busy(); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) { busy(); console.warn(e); toast(t('camErr')); return; }
  busy();
  const v = $('vid'); v.srcObject = stream; await v.play().catch(() => {});
  await new Promise(r => v.videoWidth ? r() : v.addEventListener('loadedmetadata', r, { once: true }));
  wc.width = v.videoWidth; wc.height = v.videoHeight;
  const ov = $('ov'); ov.width = v.videoWidth; ov.height = v.videoHeight;
  show('live'); liveRun = true; liveState = 'aim'; okSince = 0; hist = []; burst = null; frameNo = 0;
  $('count').textContent = '';
  loopLive();
}
function stopLive() {
  liveRun = false;
  if (stream) for (const tr of stream.getTracks()) tr.stop();
  stream = null; $('vid').srcObject = null;
}
function loopLive() {
  if (!liveRun) return;
  const v = $('vid');
  const next = () => liveRun && (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(loopLive) : requestAnimationFrame(loopLive));
  if (v.readyState < 2) { next(); return; }
  const W = v.videoWidth, H = v.videoHeight;
  if (wc.width !== W || wc.height !== H) { wc.width = W; wc.height = H; $('ov').width = W; $('ov').height = H; }
  let fr = null;
  try {
    if (liveState === 'burst') {
      const ctx = wc.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(v, 0, 0, W, H);
      fr = toFrame(lmVid.detectForVideo(wc, performance.now()), W, H);
    } else {
      fr = toFrame(lmVid.detectForVideo(v, performance.now()), W, H);
    }
  } catch (e) { console.warn(e); }
  frameNo++;
  const chk = liveChecks(fr, W, H, v);
  drawLive(fr, chk, W, H);
  if (liveState === 'burst') burstStep(fr, W, H);
  else if (chk.all) {
    if (!okSince) okSince = performance.now();
    const el = performance.now() - okSince;
    $('count').textContent = el > 300 ? (el < 800 ? '2' : '1') : '';
    if (el > 1300) beginBurst();
  } else { okSince = 0; $('count').textContent = ''; }
  next();
}
function liveChecks(fr, W, H, v) {
  const c = { face: !!fr };
  let tip = t('tFace');
  if (!fr) { c.all = false; setChips(c, tip); return c; }
  const g = fr.g;
  const irisPx = (g.R.dH + g.L.dH) / 2;
  const f = M.focalPx(W, H, S);
  const Z = f * S.hvid / irisPx;
  c.Z = Z;
  c.dist = Z > 280 && Z < 480;
  const mx = (g.R.x + g.L.x) / 2, my = (g.R.y + g.L.y) / 2;
  c.level = Math.abs(my - H / 2) < H * 0.1 && Math.abs(mx - W / 2) < W * 0.14;
  const roll = g.roll * 180 / Math.PI;
  c.straight = fr.pose ? Math.abs(fr.pose.yaw) < 4 && Math.abs(fr.pose.pitch) < 12 && Math.abs(roll) < 3 : Math.abs(roll) < 3;
  c.eyes = (fr.bs.eyeBlinkLeft ?? 0) < 0.42 && (fr.bs.eyeBlinkRight ?? 0) < 0.42;
  hist.push({ x: mx, y: my, s: irisPx }); if (hist.length > 8) hist.shift();
  const spread = hist.length < 6 ? 1e9 : Math.max(...hist.map(p => Math.hypot(p.x - hist[0].x, p.y - hist[0].y)));
  c.steady = spread < W * 0.006;
  if (frameNo % 8 === 0) {
    // brightness around the eyes, and a quick look for the card
    const s = document.createElement('canvas'); const sw = 96, sh = 48; s.width = sw; s.height = sh;
    const sx = Math.max(0, g.R.x - irisPx * 3), sy = Math.max(0, my - irisPx * 1.5);
    const sctx = s.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(v, sx, sy, (g.L.x - g.R.x) + irisPx * 6, irisPx * 3, 0, 0, sw, sh);
    const d = sctx.getImageData(0, 0, sw, sh).data; let L = 0; for (let i = 0; i < d.length; i += 4) L += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    lastLight = L / (sw * sh);
    if (mode === 'card') {
      const k = 0.5, cw = Math.round(W * k), ch = Math.round(H * k);
      const cc = document.createElement('canvas'); cc.width = cw; cc.height = ch;
      const cctx = cc.getContext('2d', { willReadFrequently: true }); cctx.drawImage(v, 0, 0, cw, ch);
      const G = M.toGray(cctx.getImageData(0, 0, cw, ch));
      const sc = p => ({ ...p, x: p.x * k, y: p.y * k, dH: p.dH * k });
      const gs = { ...g, R: sc(g.R), L: sc(g.L), bridge: sc(g.bridge), browY: g.browY * k };
      lastCard = M.findCard(G, gs, S).found;
    }
  }
  c.light = lastLight > 60;
  c.card = mode !== 'card' || lastCard;
  c.all = c.face && c.dist && c.level && c.straight && c.eyes && c.steady && c.light;
  if (!c.dist) tip = Z > 480 ? t('tCloser') : t('tFarther');
  else if (!c.level) tip = Math.abs(my - H / 2) >= H * 0.1 ? (my > H / 2 ? t('tDown') : t('tUp')) : t('tCenter');
  else if (!c.straight) tip = t('tStraight');
  else if (!c.eyes) tip = t('tEyes');
  else if (!c.light) tip = t('tLight');
  else if (!c.card) tip = t('tCard');
  else if (!c.steady) tip = t('tSteady');
  else tip = t('tHold');
  if (liveState === 'burst') tip = t('tCap');
  setChips(c, tip);
  const gm = $('gim');
  if (fr.pose) gm.style.transform = `rotateY(${-fr.pose.yaw * 2}deg) rotateX(${fr.pose.pitch * 2}deg) rotateZ(${-roll}deg)`;
  return c;
}
function setChips(c, tip) {
  const list = [['face', 'chFace'], ['dist', 'chDist'], ['level', 'chLevel'], ['straight', 'chStraight'], ['eyes', 'chEyes'], ['steady', 'chSteady'], ['light', 'chLight']];
  if (mode === 'card') list.push(['card', 'chCard']);
  $('chips').innerHTML = list.map(([k, n]) => `<span class="chip${c[k] ? ' ok' : ''}"><i></i>${esc(t(n))}${k === 'dist' && c.Z ? ' ' + Math.round(c.Z / 10) + ' cm' : ''}</span>`).join('');
  $('tip').textContent = tip;
}
function drawLive(fr, c, W, H) {
  const ov = $('ov'), x = ov.getContext('2d');
  x.clearRect(0, 0, W, H);
  // face target oval
  const col = c.all ? '#3ddc97' : 'rgba(255,255,255,.8)';
  x.lineWidth = Math.max(3, W / 300); x.strokeStyle = col; x.setLineDash([W / 60, W / 90]);
  x.beginPath(); x.ellipse(W / 2, H * 0.52, W * 0.27, Math.min(H * 0.33, W * 0.37), 0, 0, Math.PI * 2); x.stroke();
  x.setLineDash([]);
  if (!fr) return;
  const g = fr.g, ir = (g.R.dH + g.L.dH) / 4;
  if (mode === 'card') {
    const pxmm = (g.R.dH + g.L.dH) / 2 / S.hvid, cw = M.CARD_W * pxmm, ch = M.CARD_H * pxmm;
    x.strokeStyle = c.card ? '#3ddc97' : '#ffb020'; x.setLineDash([10, 8]);
    x.strokeRect(g.bridge.x - cw / 2, g.browY - ch * 1.02, cw, ch); x.setLineDash([]);
  }
  x.strokeStyle = '#2fd3d8'; x.lineWidth = Math.max(2, W / 500);
  for (const p of [g.R, g.L]) { x.beginPath(); x.arc(p.x, p.y, ir, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(p.x, p.y, 2.5, 0, Math.PI * 2); x.fillStyle = '#ffb020'; x.fill(); }
  x.beginPath(); x.moveTo(g.R.x, g.R.y); x.lineTo(g.L.x, g.L.y); x.strokeStyle = 'rgba(255,176,32,.9)'; x.stroke();
}
function beginBurst() {
  if (liveState === 'burst') return;
  liveState = 'burst'; burst = { frames: [], best: -1, bestCanvas: document.createElement('canvas'), bestFrame: null };
  $('shut').classList.add('busy');
}
function burstStep(fr, W, H) {
  if (!fr) return;
  const g = fr.g, ir = (g.R.dH + g.L.dH) / 2;
  const x0 = g.R.x - ir * 2, x1 = g.L.x + ir * 2, y0 = Math.min(g.R.y, g.L.y) - ir * 1.5, y1 = Math.max(g.R.y, g.L.y) + ir * 1.5;
  const ctx = wc.getContext('2d', { willReadFrequently: true });
  const id = ctx.getImageData(Math.max(0, x0 | 0), Math.max(0, y0 | 0), Math.max(4, (x1 - x0) | 0), Math.max(4, (y1 - y0) | 0));
  const sh = M.sharpness(M.toGray(id), 0, 0, id.width, id.height);
  burst.frames.push(fr);
  if (sh > burst.best) {
    burst.best = sh; burst.bestFrame = fr;
    burst.bestCanvas.width = W; burst.bestCanvas.height = H; burst.bestCanvas.getContext('2d').drawImage(wc, 0, 0);
  }
  $('count').textContent = '';
  if (burst.frames.length >= BURST) {
    const frames = [burst.bestFrame, ...burst.frames.filter(f => f !== burst.bestFrame)];
    const cnv = burst.bestCanvas;
    stopLive(); $('shut').classList.remove('busy');
    startSession(cnv, frames, { f35: 0, source: 'live' });
  }
}

/* ============================ measurement session ============================ */
function startSession(img, frames, meta) {
  const G = M.toGray(img.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, img.width, img.height));
  const g = frames[0].g;
  // photo: frames are the image and its mirror (test-time augmentation) -> average; live: reference frame only
  const same = meta.source === 'live' ? [frames[0]] : frames;
  const avg = k => ({ x: M.mean(same.map(f => f.g[k].x)), y: M.mean(same.map(f => f.g[k].y)) });
  const marks = { pR: avg('R'), pL: avg('L'), pB: { x: g.bridge.x, y: g.bridge.y } };
  let cardFound = false;
  if (mode === 'card') {
    const c = M.findCard(G, g, S); marks.cardL = c.L; marks.cardR = c.R; cardFound = c.found;
  }
  const pxmm = (g.R.dH + g.L.dH) / 2 / S.hvid;
  const box = (side) => {
    const P = side === 'R' ? marks.pR : marks.pL, sgn = side === 'R' ? -1 : 1;
    const nasal = g.bridge.x + sgn * 9 * pxmm, temporal = nasal + sgn * 50 * pxmm;
    return { top: P.y - 15 * pxmm, bottom: P.y + 20 * pxmm, nasal, temporal };
  };
  marks.frame = { R: box('R'), L: box('L') };
  let frameFound = 0;
  if (wearing) {
    // pixels per mm near the eyes: from the card when present, else from the iris
    let ppm = pxmm;
    if (marks.cardL) { const cpx = M.lineGap(marks.cardL[0], marks.cardL[1], marks.cardR[0], marks.cardR[1]); if (cpx > 20) ppm = cpx / S.cardW * 0.97; }
    const fr = M.findFrame(G, g, ppm, marks.frame); frameFound = fr.found; marks.frame = { R: fr.R, L: fr.L };
  }
  sess = { img, G, w: img.width, h: img.height, frames, f35: meta.f35 || 0, source: meta.source, marks, cardFound, frameFound, touched: {}, swapped: false };
  tab = mode === 'card' ? 'card' : 'eyes';
  sel = null;
  show('mark');
}

function solveNow() {
  if (!sess) return null;
  const m = sess.marks;
  const input = { w: sess.w, h: sess.h, frames: sess.frames, f35: sess.f35, mode, camAtEyes: sess.source === 'sample' };
  if (mode === 'card' && m.cardL) input.cardPx = M.lineGap(m.cardL[0], m.cardL[1], m.cardR[0], m.cardR[1]);
  if (sess.touched.pupils) input.pupils = { R: m.pR, L: m.pL };
  if (sess.touched.bridge) input.bridge = m.pB;
  if (wearing) input.frame = m.frame;
  try { return M.solve(input, S); } catch (e) { console.error(e); return null; }
}

/* ============================ marking canvas ============================ */
let tab = 'card', sel = null, drag = null, vw = { cx: 0, cy: 0, s: 1 };
const pointers = new Map();
const tabs = () => [mode === 'card' && 'card', 'eyes', wearing && 'frame'].filter(Boolean);
function renderTabs() {
  const names = { card: 'tabCard', eyes: 'tabEyes', frame: 'tabFrame' };
  if (!tabs().includes(tab)) tab = tabs()[0];
  $('tabs').innerHTML = tabs().map(k => `<button class="tab" role="tab" aria-selected="${k === tab}" data-k="${k}">${esc(t(names[k]))}</button>`).join('');
  $('instr').textContent = t({ card: 'insCard', eyes: 'insEyes', frame: 'insFrame' }[tab]);
  $('snapBtn').style.visibility = tab === 'eyes' ? 'hidden' : 'visible';
}
function stageSize() { const r = $('stage').getBoundingClientRect(); return { W: r.width, H: r.height }; }
function fitView() {
  if (!sess) return;
  const { W, H } = stageSize();
  const lm = sess.frames[0].lm;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const pts = [...lm];
  if (sess.marks.cardL) pts.push(...sess.marks.cardL, ...sess.marks.cardR);
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  // focus on the eye/card band: top of card to the nose tip
  const nose = lm[1].y; y1 = Math.min(y1, nose + (nose - y0) * 0.15);
  const pad = 0.08 * (x1 - x0);
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  vw.cx = (x0 + x1) / 2; vw.cy = (y0 + y1) / 2;
  const top = $('instr').offsetHeight + 16, bottom = 70;
  vw.s = Math.min(W / (x1 - x0), (H - top - bottom) / (y1 - y0));
  vw.cy -= (top - bottom) / 2 / vw.s;
}
const toS = p => { const { W, H } = stageSize(); return { x: (p.x - vw.cx) * vw.s + W / 2, y: (p.y - vw.cy) * vw.s + H / 2 }; };
const toI = (x, y) => { const { W, H } = stageSize(); return { x: (x - W / 2) / vw.s + vw.cx, y: (y - H / 2) / vw.s + vw.cy }; };

function handles() {
  const m = sess.marks, hs = [];
  if (m.cardL) for (const side of ['L', 'R']) {
    const L = m['card' + side];
    hs.push({ id: 'c' + side + '0', g: 'card', p: L[0] }, { id: 'c' + side + '1', g: 'card', p: L[1] }, { id: 'c' + side + 'm', g: 'card', p: { x: (L[0].x + L[1].x) / 2, y: (L[0].y + L[1].y) / 2 } });
  }
  hs.push({ id: 'pR', g: 'eyes', p: m.pR }, { id: 'pL', g: 'eyes', p: m.pL }, { id: 'pB', g: 'eyes', p: m.pB });
  if (wearing) for (const e of ['R', 'L']) {
    const b = m.frame[e], cx = (b.nasal + b.temporal) / 2, cy = (b.top + b.bottom) / 2;
    hs.push({ id: e + '.top', g: 'frame', p: { x: cx, y: b.top } }, { id: e + '.bottom', g: 'frame', p: { x: cx, y: b.bottom } },
      { id: e + '.nasal', g: 'frame', p: { x: b.nasal, y: cy } }, { id: e + '.temporal', g: 'frame', p: { x: b.temporal, y: cy } });
  }
  return hs;
}
function moveHandle(id, dx, dy) {
  const m = sess.marks;
  if (id[0] === 'c') {
    const L = m['card' + id[1]], w = id[2];
    if (w === 'm' || w === '0') { L[0].x += dx; L[0].y += dy; }
    if (w === 'm' || w === '1') { L[1].x += dx; L[1].y += dy; }
  } else if (id === 'pR' || id === 'pL') { m[id].x += dx; m[id].y += dy; sess.touched.pupils = true; }
  else if (id === 'pB') { m.pB.x += dx; m.pB.y += dy; sess.touched.bridge = true; }
  else { const [e, k] = id.split('.'); m.frame[e][k] += (k === 'top' || k === 'bottom') ? dy : dx; }
}
function snapSel(id) {
  if (!sess) return false;
  const m = sess.marks;
  if (id && id[0] === 'c') {
    const L = m['card' + id[1]], s = M.snapVerticalEdge(sess.G, L[0], L[1], Math.max(4, 10 / Math.max(0.5, vw.s)));
    if (s) { L[0] = s.p0; L[1] = s.p1; return true; }
    return false;
  }
  if (id && id.includes('.')) {
    // frame rims: lock onto the thin dark line nearest in darkness contrast, within about 4 mm
    const [e, k] = id.split('.'), b = m.frame[e], G = sess.G, horiz = k === 'top' || k === 'bottom';
    const g = sess.frames[0].g, ppm = (g.R.dH + g.L.dH) / 2 / S.hvid;
    const a0 = Math.round(Math.min(horiz ? b.nasal : b.top, horiz ? b.temporal : b.bottom)), a1 = Math.round(Math.max(horiz ? b.nasal : b.top, horiz ? b.temporal : b.bottom));
    const inner = 0.2 * (a1 - a0), band = Math.max(1, Math.round(2 * ppm)), rad = Math.round(4 * ppm);
    const mean = q => { let v = 0, n = 0; for (let a = a0 + inner; a <= a1 - inner; a++) { const x = Math.round(horiz ? a : q), y = Math.round(horiz ? q : a); if (x < 0 || y < 0 || x >= G.w || y >= G.h) continue; v += G.g[y * G.w + x]; n++; } return n ? v / n : NaN; };
    let best = 0, bp = b[k];
    for (let q = Math.round(b[k] - rad); q <= Math.round(b[k] + rad); q++) { const sc = (mean(q - band) + mean(q + band)) / 2 - mean(q); if (sc > best) { best = sc; bp = q; } }
    if (best > 8) { b[k] = bp; return true; }
    return false;
  }
  return false;
}

function draw() {
  if (!sess || view !== 'mark') return;
  const cv = $('cv'), { W, H } = stageSize(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.fillStyle = '#0a1416'; x.fillRect(0, 0, W, H);
  x.imageSmoothingQuality = 'high';
  const o = toS({ x: 0, y: 0 });
  x.drawImage(sess.img, o.x, o.y, sess.w * vw.s, sess.h * vw.s);
  overlay(x, toS, 1, tab);
  // handles
  for (const h of handles()) {
    const p = toS(h.p), act = h.g === tab, on = sel === h.id;
    x.beginPath(); x.arc(p.x, p.y, on ? 11 : act ? 9 : 5, 0, Math.PI * 2);
    x.fillStyle = on ? '#fff' : act ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.12)';
    x.strokeStyle = h.g === 'card' ? '#ffb020' : h.g === 'eyes' ? '#2fd3d8' : '#ffffff';
    x.lineWidth = 2; x.fill(); x.stroke();
  }
  // loupe
  $('pad').style.display = sel || tab !== 'eyes' ? '' : 'none';
  const lh = drag && drag.id ? handles().find(h => h.id === drag.id) : (sel ? handles().find(h => h.id === sel) : null);
  if (lh) loupe(x, lh.p, W, H);
  readout();
}

// Draw all marks; `S2` maps image->screen; `k` scales line widths.
function overlay(x, S2, k, active) {
  const m = sess.marks;
  x.save();
  if (m.cardL && mode === 'card') {
    const a = [S2(m.cardL[0]), S2(m.cardL[1]), S2(m.cardR[1]), S2(m.cardR[0])];
    x.fillStyle = 'rgba(255,176,32,.12)'; x.beginPath(); a.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); x.fill();
    x.strokeStyle = '#ffb020'; x.lineWidth = (active === 'card' ? 2 : 1.5) * k;
    for (const L of [m.cardL, m.cardR]) { const p0 = S2(L[0]), p1 = S2(L[1]); const ex = (p1.x - p0.x) * 0.25, ey = (p1.y - p0.y) * 0.25; x.beginPath(); x.moveTo(p0.x - ex, p0.y - ey); x.lineTo(p1.x + ex, p1.y + ey); x.stroke(); }
    const mid = { x: (a[0].x + a[3].x) / 2, y: Math.min(a[0].y, a[3].y) - 8 * k };
    x.font = `600 ${13 * k}px Inter, sans-serif`; x.textAlign = 'center'; x.fillStyle = '#ffb020'; x.fillText(`${S.cardW.toFixed(2)} mm`, mid.x, mid.y);
  }
  // pupils, PD line, midline
  const R = S2(m.pR), L = S2(m.pL), B = S2(m.pB), g = sess.frames[0].g;
  const ir = (g.R.dH + g.L.dH) / 4;
  const irs = Math.abs(S2({ x: ir, y: 0 }).x - S2({ x: 0, y: 0 }).x);
  x.strokeStyle = '#2fd3d8'; x.lineWidth = 1.5 * k;
  for (const p of [R, L]) {
    x.beginPath(); x.arc(p.x, p.y, irs, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.moveTo(p.x - irs * 0.5, p.y); x.lineTo(p.x + irs * 0.5, p.y); x.moveTo(p.x, p.y - irs * 0.5); x.lineTo(p.x, p.y + irs * 0.5); x.stroke();
  }
  x.setLineDash([6 * k, 4 * k]); x.beginPath(); x.moveTo(R.x, R.y); x.lineTo(L.x, L.y); x.stroke();
  const ux = L.x - R.x, uy = L.y - R.y, n = Math.hypot(ux, uy) || 1, nx = -uy / n, ny = ux / n;
  x.beginPath(); x.moveTo(B.x - nx * irs * 4, B.y - ny * irs * 4); x.lineTo(B.x + nx * irs * 3, B.y + ny * irs * 3); x.stroke(); x.setLineDash([]);
  if (wearing) {
    x.strokeStyle = '#ffffff'; x.lineWidth = (active === 'frame' ? 2 : 1.2) * k;
    x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 3 * k;
    for (const e of ['R', 'L']) {
      const b = m.frame[e], p0 = S2({ x: Math.min(b.nasal, b.temporal), y: b.top }), p1 = S2({ x: Math.max(b.nasal, b.temporal), y: b.bottom });
      x.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
      const P = e === 'R' ? R : L, bot = S2({ x: 0, y: b.bottom }).y;
      x.setLineDash([3 * k, 3 * k]); x.beginPath(); x.moveTo(P.x, P.y); x.lineTo(P.x, bot); x.stroke(); x.setLineDash([]);
    }
    x.shadowBlur = 0;
  }
  x.restore();
}
function loupe(x, p, W, H) {
  const r = Math.min(80, W * 0.2), z = Math.max(4, vw.s * 4);
  const sp = toS(p);
  const cx = sp.x < W / 2 ? W - r - 12 : r + 12, cy = r + 62;
  x.save();
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath();
  x.fillStyle = '#000'; x.fill(); x.clip();
  x.imageSmoothingEnabled = false;
  x.drawImage(sess.img, cx - p.x * z, cy - p.y * z, sess.w * z, sess.h * z);
  const L = q => ({ x: cx + (q.x - p.x) * z, y: cy + (q.y - p.y) * z });
  overlay(x, L, 1.2, tab);
  x.restore();
  x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1; x.beginPath(); x.moveTo(cx - 10, cy); x.lineTo(cx + 10, cy); x.moveTo(cx, cy - 10); x.lineTo(cx, cy + 10); x.stroke();
}
function readout() {
  const r = solveNow(); if (!r) { $('rd').innerHTML = ''; return; }
  const [mr, ml] = sess.swapped ? [r.monoL, r.monoR] : [r.monoR, r.monoL];
  let h = `<div>${esc(t('rdPD'))}<b>${fmt(r.pd)}</b></div><div>${esc(t('rdMono'))}<b>${fmt(mr)} / ${fmt(ml)}</b></div>`;
  if (r.frame) { const [a, b] = sess.swapped ? [r.frame.fhL, r.frame.fhR] : [r.frame.fhR, r.frame.fhL]; h += `<div>${esc(t('rdFH'))}<b>${fmt(a)} / ${fmt(b)}</b></div>`; }
  h += `<div>${esc(t('rdSigma'))}<b>${fmt(r.sigma)}</b></div>`;
  $('rd').innerHTML = h;
}

function setupStage() {
  const st = $('stage');
  st.addEventListener('pointerdown', e => {
    st.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pointers.size === 2) { drag = { pinch: true, ...pinchState() }; return; }
    const hs = handles();
    let best = null, bd = 30;
    for (const h of hs) { const p = toS(h.p); const d = Math.hypot(p.x - e.offsetX, p.y - e.offsetY) - (h.g === tab ? 8 : 0); if (d < bd) { bd = d; best = h; } }
    if (best) { sel = best.id; if (best.g !== tab) { tab = best.g; renderTabs(); } drag = { id: best.id, last: toI(e.offsetX, e.offsetY) }; }
    else { drag = { pan: true, x: e.offsetX, y: e.offsetY, moved: 0 }; }
    draw();
  });
  st.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (!drag) return;
    if (drag.pinch && pointers.size === 2) {
      const p = pinchState(); const k = p.d / drag.d;
      const before = toI(drag.mx, drag.my);
      vw.s = Math.min(40, Math.max(0.05, drag.s0 * k));
      const after = toI(p.mx, p.my); vw.cx += before.x - after.x; vw.cy += before.y - after.y;
      drag.mx = p.mx; drag.my = p.my; drag.d = p.d; drag.s0 = vw.s;
    } else if (drag.id) {
      // finger moves are scaled down 2.5x near the handle for precision when zoomed out
      const q = toI(e.offsetX, e.offsetY);
      moveHandle(drag.id, q.x - drag.last.x, q.y - drag.last.y); drag.last = q;
    } else if (drag.pan) {
      drag.moved += Math.abs(e.offsetX - drag.x) + Math.abs(e.offsetY - drag.y);
      vw.cx -= (e.offsetX - drag.x) / vw.s; vw.cy -= (e.offsetY - drag.y) / vw.s; drag.x = e.offsetX; drag.y = e.offsetY;
    }
    draw();
  });
  const up = e => {
    pointers.delete(e.pointerId);
    if (drag && drag.id && drag.id[0] === 'c') snapSel(drag.id);
    if (drag && drag.pan && drag.moved < 6) sel = null;   // a tap on empty space deselects
    if (pointers.size === 0) drag = null;
    else if (drag && drag.pinch) drag = null;
    draw();
  };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('wheel', e => {
    e.preventDefault(); const before = toI(e.offsetX, e.offsetY);
    vw.s = Math.min(40, Math.max(0.05, vw.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    const after = toI(e.offsetX, e.offsetY); vw.cx += before.x - after.x; vw.cy += before.y - after.y; draw();
  }, { passive: false });
  const zoomBy = k => { vw.s = Math.min(40, Math.max(0.05, vw.s * k)); draw(); };
  $('zin').onclick = () => zoomBy(1.4); $('zout').onclick = () => zoomBy(1 / 1.4); $('zfit').onclick = () => { fitView(); draw(); };
  for (const b of document.querySelectorAll('.pad [data-d]')) b.onclick = () => {
    if (!sel) { const h = handles().find(h => h.g === tab); if (!h) return; sel = h.id; }
    const [dx, dy] = b.dataset.d.split(',').map(Number), step = Math.max(0.25, 0.5 / vw.s);
    moveHandle(sel, dx * step, dy * step); draw();
  };
  $('snapBtn').onclick = () => {
    let ids = sel && sel[0] === 'c' ? [sel] : [];
    if (tab === 'card' && !ids.length) ids = ['cL0', 'cR0'];
    if (tab === 'frame') ids = sel && sel.includes('.') ? [sel] : ['R.top', 'R.bottom', 'R.nasal', 'R.temporal', 'L.top', 'L.bottom', 'L.nasal', 'L.temporal'];
    const ok = ids.map(snapSel).every(Boolean); draw(); toast(ok ? '✓' : '—');
  };
  $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; tab = b.dataset.k; sel = null; renderTabs(); draw(); });
  window.addEventListener('resize', () => { if (view === 'mark') draw(); });
}
function pinchState() { const [a, b] = [...pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s0: vw.s }; }

/* ============================ results ============================ */
let meshAnim = 0;
function goResult() {
  result = solveNow(); if (!result) return;
  renderResult(); show('result'); startMesh();
}
function vals() {
  const r = result, sw = sess.swapped;
  const pick = (a, b) => sw ? [b, a] : [a, b];
  const [mR, mL] = pick(r.monoR, r.monoL), [nR, nL] = pick(r.nearR, r.nearL), [hR, hL] = pick(r.hvidR, r.hvidL);
  const f = r.frame; const [fR, fL] = f ? pick(f.fhR, f.fhL) : [NaN, NaN];
  return { mR, mL, nR, nL, hR, hL, fR, fL };
}
function rxLine() {
  const r = result, v = vals();
  let s = `PD ${M.half(r.pd).toFixed(1)} / ${M.half(r.pdNear).toFixed(1)} · R ${M.half(v.mR).toFixed(1)} · L ${M.half(v.mL).toFixed(1)}`;
  if (r.frame) s += ` · FH R ${M.half(v.fR).toFixed(1)} · L ${M.half(v.fL).toFixed(1)} · ${M.half(r.frame.A).toFixed(1)}□${M.half(r.frame.DBL).toFixed(1)}`;
  return s;
}
function renderResult() {
  if (!result) return;
  const r = result, v = vals(), p = sess.frames[0].pose;
  $('rBig').innerHTML = `${fmt(r.pd)}<small>mm</small>`;
  $('rPm').textContent = `± ${fmt(r.sigma)} mm · ${t('cNear')} ${fmt(r.pdNear)} mm`;
  const gc = { A: '#3ddc97', B: '#9be15d', C: '#ffb020', D: '#ff5d5d' }[r.grade];
  $('rGrade').innerHTML = `<b style="background:${gc}">${r.grade}</b>${esc(t('g' + r.grade))}`;
  $('rRx').textContent = `${t('rx')}: ${rxLine()}`;
  const cards = [
    ['cMonoR', v.mR, 'mm', true], ['cMonoL', v.mL, 'mm', true], ['cNear', r.pdNear, 'mm', true],
    ['cNearR', v.nR, 'mm'], ['cNearL', v.nL, 'mm'],
  ];
  if (r.frame) cards.push(['cFhR', v.fR, 'mm', true], ['cFhL', v.fL, 'mm', true], ['cA', r.frame.A, 'mm'], ['cB', r.frame.B, 'mm'], ['cDBL', r.frame.DBL, 'mm'], ['cDBC', r.frame.dbc, 'mm']);
  cards.push(['cHvidR', v.hR, 'mm'], ['cHvidL', v.hL, 'mm'], ['cDist', r.distance / 10, 'cm'], ['cFace', r.faceW, 'mm']);
  $('rCards').innerHTML = cards.map(([k, val, u, key]) => `<div class="mc${key ? ' key' : ''}"><small>${esc(t(k))}</small><b>${fmt(val)}</b><span>${u}${k.startsWith('cNear') ? ' · ' + esc(t('cReadAt')) + ' ' + Math.round(S.readDist / 10) + ' cm' : ''}</span></div>`).join('');
  // warnings
  const w = [];
  if (sess.source === 'sample') w.push(t('wSample'));
  if (mode !== 'card') w.push(t('wIris'));
  if (mode === 'card' && !sess.cardFound) w.push(t('wCardMiss'));
  if (p && Math.abs(p.yaw) > 4) w.push(t('wYaw', Math.abs(p.yaw).toFixed(1)));
  if (p && Math.abs(p.pitch) > 12 && r.frame) w.push(t('wPitch', Math.abs(p.pitch).toFixed(1)));
  if (r.notes.includes('close')) w.push(t('wClose'));
  if (r.notes.includes('far')) w.push(t('wFar'));
  if (sess.source === 'photo') w.push(t('wMirror'));
  if (r.frame) w.push(t('wFrame'));
  $('rWarn').innerHTML = w.map(s => `<div class="warn">${esc(s)}</div>`).join('');
  const mx = Math.max(...r.sigmaParts.map(q => q[1]), 0.01);
  $('rBud').innerHTML = r.sigmaParts.map(([n, s]) => `<div><span>${esc(n)}</span><i style="width:${(s / mx * 100).toFixed(0)}%"></i><span>±${s.toFixed(2)}</span></div>`).join('') +
    `<div><b>total</b><i style="width:100%;background:var(--amber)"></i><b>±${r.sigma.toFixed(2)}</b></div>`;
  const rows = [
    [t('pdDist'), fmt(r.pd)], [t('cMonoR'), fmt(v.mR)], [t('cMonoL'), fmt(v.mL)], [t('cNear'), fmt(r.pdNear)], [t('cNearR'), fmt(v.nR)], [t('cNearL'), fmt(v.nL)],
    [t('cAsPhoto'), fmt(r.pdAsPhotographed)],
  ];
  if (r.frame) rows.push([t('cFhR'), fmt(v.fR)], [t('cFhL'), fmt(v.fL)], [t('cA'), fmt(r.frame.A)], [t('cB'), fmt(r.frame.B)], [t('cDBL'), fmt(r.frame.DBL)], [t('cDBC'), fmt(r.frame.dbc)]);
  rows.push([t('cHvidR'), fmt(v.hR)], [t('cHvidL'), fmt(v.hL)], [t('cInner'), fmt(r.canthiIn)], [t('cOuter'), fmt(r.canthiOut)], [t('cFace'), fmt(r.faceW)],
    [t('cDist'), fmt(r.distance / 10) + ' cm'], [t('cPose'), p ? `${p.yaw.toFixed(1)}° / ${p.pitch.toFixed(1)}°` : '—'], ['frames', String(r.nFrames)]);
  $('rTbl').innerHTML = rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('');
  drawAnnot();
  $('rDl').style.display = embedded || native ? 'none' : '';
  $('rShare').style.display = (native && plug('Share') && plug('Filesystem')) || (!embedded && navigator.share) ? '' : 'none';
}
function drawAnnot(target) {
  const c = target || $('annot');
  const m = sess.marks, g = sess.frames[0].g;
  const xs = [m.pR.x, m.pL.x, g.cheekA.x, g.cheekB.x], ys = [m.pR.y, m.pL.y, sess.frames[0].lm[1].y];
  if (m.cardL) { xs.push(m.cardL[0].x, m.cardR[0].x); ys.push(m.cardL[0].y, m.cardR[0].y); }
  if (wearing) for (const e of ['R', 'L']) { ys.push(m.frame[e].bottom, m.frame[e].top); xs.push(m.frame[e].temporal); }
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (x1 - x0) * 0.1; x0 = Math.max(0, x0 - pad); x1 = Math.min(sess.w, x1 + pad); y0 = Math.max(0, y0 - pad); y1 = Math.min(sess.h, y1 + pad);
  const outW = 1200, k = outW / (x1 - x0), outH = Math.round((y1 - y0) * k);
  c.width = outW; c.height = outH;
  const x = c.getContext('2d');
  x.drawImage(sess.img, x0, y0, x1 - x0, y1 - y0, 0, 0, outW, outH);
  const S2 = p => ({ x: (p.x - x0) * k, y: (p.y - y0) * k });
  overlay(x, S2, 2, 'none');
  // labels
  const r = result, v = vals();
  const R = S2(m.pR), L = S2(m.pL), B = S2(m.pB);
  const lab = (txt, px, py, col) => { x.font = '700 30px Inter, sans-serif'; const w = x.measureText(txt).width + 22; x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(px - w / 2, py - 22, w, 40, 20) : x.rect(px - w / 2, py - 22, w, 40); x.fill(); x.fillStyle = '#032125'; x.textAlign = 'center'; x.fillText(txt, px, py + 9); };
  const yb = Math.max(R.y, L.y) + 70;
  lab(`${fmt(r.pd)} mm`, (R.x + L.x) / 2, yb, '#2fd3d8');
  lab(`R ${fmt(v.mR)}`, (R.x + B.x) / 2, yb + 52, '#e9fbfb');
  lab(`L ${fmt(v.mL)}`, (L.x + B.x) / 2, yb + 52, '#e9fbfb');
  if (r.frame) { lab(`FH ${fmt(v.fR)}`, R.x - 120, R.y + 40, '#ffffff'); lab(`FH ${fmt(v.fL)}`, L.x + 120, L.y + 40, '#ffffff'); }
}

function startMesh() {
  cancelAnimationFrame(meshAnim);
  const cv = $('mesh'), lm = sess.frames[0].lm, edges = FaceLandmarker.FACE_LANDMARKS_TESSELATION || [];
  const cx = M.mean(lm.map(p => p.x)), cy = M.mean(lm.map(p => p.y)), cz = M.mean(lm.map(p => p.z));
  const span = Math.max(...lm.map(p => Math.abs(p.x - cx)), ...lm.map(p => Math.abs(p.y - cy)));
  const pts = lm.map(p => ({ x: (p.x - cx) / span, y: (p.y - cy) / span, z: (p.z - cz) / span }));
  const g = sess.frames[0].g;
  const nrm = p => ({ x: (p.x - cx) / span, y: (p.y - cy) / span, z: (p.z - cz) / span });
  const pR = nrm(g.R), pL = nrm(g.L);
  let dragY = 0, dragging = false, lx = 0, t0 = performance.now();
  cv.onpointerdown = e => { dragging = true; lx = e.clientX; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (dragging) { dragY += (e.clientX - lx) / 120; lx = e.clientX; } };
  cv.onpointerup = cv.onpointercancel = () => { dragging = false; };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = now => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    const a = (still ? 0.35 : Math.sin((now - t0) / 1400) * 0.55) + dragY, ca = Math.cos(a), sa = Math.sin(a);
    const sc = Math.min(W, H) * 0.42, F = 3.2;
    const P = p => { const X = p.x * ca + p.z * sa, Z = -p.x * sa + p.z * ca; const k = F / (F + Z); return { x: W / 2 + X * sc * k, y: H / 2 + p.y * sc * k, z: Z }; };
    const q = pts.map(P);
    x.lineWidth = 1 * dpr;
    for (const e of edges) {
      const A = q[e.start], B = q[e.end]; if (!A || !B) continue;
      const d = (A.z + B.z) / 2; const al = Math.max(0.08, Math.min(0.7, 0.45 - d * 1.4));
      x.strokeStyle = `rgba(47,211,216,${al.toFixed(3)})`; x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.stroke();
    }
    const a1 = P(pR), a2 = P(pL);
    x.strokeStyle = '#ffb020'; x.lineWidth = 3 * dpr; x.beginPath(); x.moveTo(a1.x, a1.y); x.lineTo(a2.x, a2.y); x.stroke();
    for (const s of [a1, a2]) { x.beginPath(); x.arc(s.x, s.y, 5 * dpr, 0, Math.PI * 2); x.fillStyle = '#ffb020'; x.fill(); }
    x.font = `700 ${16 * dpr}px Inter, sans-serif`; x.fillStyle = '#fff'; x.textAlign = 'center';
    x.fillText(`${fmt(result.pd)} mm`, (a1.x + a2.x) / 2, Math.min(a1.y, a2.y) - 12 * dpr);
    if (view === 'result') meshAnim = requestAnimationFrame(frame);
  };
  meshAnim = requestAnimationFrame(frame);
}

function resultText() {
  const r = result, v = vals();
  const L = [`PD Measure — ${new Date().toLocaleString()}`, `${t('pdDist')}: ${fmt(r.pd)} mm (± ${fmt(r.sigma)})`,
    `${t('cMonoR')}: ${fmt(v.mR)} mm`, `${t('cMonoL')}: ${fmt(v.mL)} mm`, `${t('cNear')}: ${fmt(r.pdNear)} mm (${t('cReadAt')} ${Math.round(S.readDist / 10)} cm)`,
    `${t('cNearR')}: ${fmt(v.nR)} · ${t('cNearL')}: ${fmt(v.nL)}`];
  if (r.frame) L.push(`${t('cFhR')}: ${fmt(v.fR)} mm`, `${t('cFhL')}: ${fmt(v.fL)} mm`, `A ${fmt(r.frame.A)} · B ${fmt(r.frame.B)} · DBL ${fmt(r.frame.DBL)} mm`);
  L.push(`${t('cHvidR')}: ${fmt(v.hR)} · ${t('cHvidL')}: ${fmt(v.hL)} mm`, `${t('cDist')}: ${fmt(r.distance / 10)} cm · ${r.grade}`, `${t('rx')}: ${rxLine()}`);
  return L.join('\n');
}
async function reportBlob() {
  const ann = document.createElement('canvas'); drawAnnot(ann);
  const W = 1200, lines = resultText().split('\n');
  const c = document.createElement('canvas'); c.width = W; c.height = ann.height + 140 + lines.length * 44;
  const x = c.getContext('2d');
  x.fillStyle = '#0b2a30'; x.fillRect(0, 0, W, c.height);
  x.fillStyle = '#fff'; x.font = '700 44px "Inter Tight", Inter, sans-serif'; x.fillText('PD Measure', 40, 70);
  const nm = $('pName').value.trim(); x.font = '500 26px Inter, sans-serif'; x.fillStyle = '#9fd9dc'; x.fillText(nm || '', 40, 110);
  x.drawImage(ann, 0, 130);
  x.font = '500 28px Inter, "Noto Sans Kannada", sans-serif'; x.fillStyle = '#e9fbfb';
  lines.slice(1).forEach((l, i) => x.fillText(l, 40, ann.height + 190 + i * 44));
  return new Promise(r => c.toBlob(r, 'image/png'));
}

/* ============================ home content ============================ */
const stepArt = [
  '<svg viewBox="0 0 160 90"><ellipse cx="80" cy="70" rx="38" ry="44" fill="#c58a62"/><rect x="50" y="10" width="60" height="38" rx="5" fill="#1f6fd1"/><rect x="58" y="22" width="12" height="9" rx="2" fill="#f4cf6b"/><path d="M60 62q10-6 20 0M84 62q10-6 20 0" stroke="#2a1a10" stroke-width="3" fill="none"/></svg>',
  '<svg viewBox="0 0 160 90"><circle cx="40" cy="45" r="22" fill="#c58a62"/><rect x="112" y="22" width="26" height="46" rx="5" fill="#0b2a30" stroke="#2fd3d8" stroke-width="2"/><path d="M66 45h42" stroke="#ffb020" stroke-width="2.5" stroke-dasharray="4 3"/><text x="87" y="38" font-size="11" text-anchor="middle" fill="#ffb020" font-family="Inter">35 cm</text></svg>',
  '<svg viewBox="0 0 160 90"><rect x="56" y="8" width="48" height="76" rx="8" fill="#0b2a30" stroke="#2fd3d8" stroke-width="2"/><circle cx="80" cy="16" r="3.5" fill="#2fd3d8"/><circle cx="80" cy="16" r="9" fill="none" stroke="#ffb020" stroke-width="2"/><path d="M80 40V24" stroke="#ffb020" stroke-width="2.5"/></svg>',
  '<svg viewBox="0 0 160 90"><rect x="20" y="16" width="120" height="58" rx="8" fill="#0b2a30"/><path d="M46 34v26M114 34v26" stroke="#ffb020" stroke-width="2.5"/><circle cx="62" cy="54" r="5" fill="none" stroke="#2fd3d8" stroke-width="2"/><circle cx="98" cy="54" r="5" fill="none" stroke="#2fd3d8" stroke-width="2"/><path d="M62 54h36" stroke="#2fd3d8" stroke-width="2" stroke-dasharray="3 3"/></svg>',
];
function renderSteps() { $('steps').innerHTML = t('steps').map(([a, b], i) => `<div class="step">${stepArt[i]}<b>${esc(a)}</b><span>${esc(b)}</span></div>`).join(''); }
function renderFacts() { $('facts').innerHTML = t('facts').map(([a, b]) => `<div class="fact"><b>${esc(a)}</b>${esc(b)}</div>`).join(''); }
function renderHist() {
  const h = store.get('pdm.history', []);
  $('hist').innerHTML = h.length ? h.map((e, i) => `<div class="hrow num"><div><b>${esc(fmt(e.pd))}</b> <span class="muted">/ ${esc(fmt(e.near))} · R ${esc(fmt(e.mR))} · L ${esc(fmt(e.mL))}${Number.isFinite(e.fhR) ? ' · FH ' + esc(fmt(e.fhR)) + '/' + esc(fmt(e.fhL)) : ''}</span><small>${esc(e.name || '—')} · ${esc(new Date(e.t).toLocaleString())} · ${esc(e.grade)}</small></div><span class="muted">±${esc(fmt(e.sigma))}</span><button data-i="${i}" aria-label="Delete">✕</button></div>`).join('')
    : `<p class="muted">${esc(t('noHist'))}</p>`;
}

/* ============================ settings dialog ============================ */
const FIELDS = ['cardW', 'cardOffset', 'hvid', 'vertex', 'readDist', 'crCornea', 'fovDiag', 'distOverride'];
function openSettings() {
  const fl = t('fld');
  $('flds').innerHTML = FIELDS.map(k => `<div class="fld"><label for="f_${k}">${esc(fl[k][0])}<small>${esc(fl[k][1])}</small></label><input id="f_${k}" type="number" inputmode="decimal" step="0.01" value="${S[k]}"></div>`).join('');
  const d = $('dlg');
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
$('dlg').addEventListener('close', () => {
  const d = $('dlg');
  if (d.returnValue === 'reset') S = { ...M.DEFAULTS };
  else for (const k of FIELDS) { const v = parseFloat($('f_' + k).value); if (Number.isFinite(v) && v >= 0) S[k] = v; }
  store.set('pdm.settings', S);
  if (view === 'mark') draw();
  if (view === 'result') { result = solveNow(); renderResult(); }
});

/* ============================ wiring ============================ */
function applyLang() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-tp]')) e.placeholder = t(e.dataset.tp);
  $('langBtn').textContent = lang === 'kn' ? 'English' : 'ಕನ್ನಡ';
  renderSteps(); renderFacts(); renderHist();
  if (view === 'mark') { renderTabs(); draw(); }
  if (view === 'result') renderResult();
}
function setMode(m) { mode = m; store.set('pdm.mode', m); $('mCard').setAttribute('aria-pressed', m === 'card'); $('mIris').setAttribute('aria-pressed', m === 'iris'); }

$('langBtn').onclick = () => { lang = lang === 'kn' ? 'en' : 'kn'; store.set('pdm.lang', lang); applyLang(); };
$('setBtn').onclick = openSettings;
$('mCard').onclick = () => setMode('card');
$('mIris').onclick = () => setMode('iris');
$('wearing').checked = wearing;
$('wearing').onchange = e => { wearing = e.target.checked; store.set('pdm.wearing', wearing); };
$('goLive').onclick = startLive;
$('goSnap').onclick = () => $('fSnap').click();
$('goFile').onclick = () => $('fFile').click();
$('fSnap').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromBlob(f, 'photo'); };
$('fFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromBlob(f, 'photo'); };
$('goSample').onclick = async () => {
  busy(t('analysing'));
  try {
    if (!wearing) { wearing = true; $('wearing').checked = true; store.set('pdm.wearing', true); }
    setMode('card');
    const b = await (await fetch('img/sample.jpg')).blob(); await fromBlob(b, 'sample');
  } catch (e) { console.error(e); busy(); toast(t('loadFail')); }
};
$('liveX').onclick = () => { stopLive(); show('home'); };
$('shut').onclick = () => { if (liveState !== 'burst') beginBurst(); };
$('mBack').onclick = () => { show('home'); };
$('mGo').onclick = goResult;
$('rEdit').onclick = () => show('mark');
$('rNew').onclick = () => { show('home'); renderHist(); };
$('rSwap').onclick = () => { sess.swapped = !sess.swapped; renderResult(); };
$('rCopy').onclick = async () => { try { await navigator.clipboard.writeText(resultText()); toast(t('copied')); } catch { toast('—'); } };
$('rSave').onclick = () => {
  const r = result, v = vals(), h = store.get('pdm.history', []);
  h.unshift({ t: Date.now(), name: $('pName').value.trim(), pd: r.pd, near: r.pdNear, mR: v.mR, mL: v.mL, fhR: v.fR, fhL: v.fL, sigma: r.sigma, grade: r.grade, mode });
  store.set('pdm.history', h.slice(0, 200)); renderHist(); toast(t('saved'));
};
$('rDl').onclick = async () => {
  const b = await reportBlob(); const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `PD-${new Date().toISOString().slice(0, 10)}.png`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
$('rShare').onclick = async () => {
  if (native && plug('Share') && plug('Filesystem')) {
    try {
      const b = await reportBlob();
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
      const f = await plug('Filesystem').writeFile({ path: `PD-report-${Date.now()}.png`, data, directory: 'CACHE' });
      await plug('Share').share({ title: 'PD Measure', text: resultText(), files: [f.uri] });
    } catch (e) { console.warn(e); }
    return;
  }
  try { const b = await reportBlob(); const f = new File([b], 'pd-report.png', { type: 'image/png' }); await navigator.share({ files: [f], text: resultText() }); }
  catch { try { await navigator.share({ text: resultText() }); } catch { /* cancelled */ } }
};
$('hist').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const h = store.get('pdm.history', []); h.splice(+b.dataset.i, 1); store.set('pdm.history', h); renderHist(); });

// 3D hero: tilt with pointer (and device motion where allowed)
{
  const rig = $('rig'), sc = $('scene'); let tx = -8, ty = 14;
  const set = () => { rig.style.transform = `rotateX(${tx}deg) rotateY(${ty}deg)`; };
  set();
  sc.addEventListener('pointermove', e => { const r = sc.getBoundingClientRect(); ty = ((e.clientX - r.left) / r.width - 0.5) * 40; tx = -((e.clientY - r.top) / r.height - 0.5) * 26; set(); });
  sc.addEventListener('pointerleave', () => { tx = -8; ty = 14; set(); });
  if (!embedded) window.addEventListener('deviceorientation', e => { if (e.gamma == null) return; ty = Math.max(-25, Math.min(25, e.gamma)); tx = Math.max(-18, Math.min(18, (e.beta || 45) - 45)) * -0.6; set(); });
  // tilt on result cards
  document.addEventListener('pointermove', e => { const c = e.target.closest && e.target.closest('.mc'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 12).toFixed(1) + 'deg'); c.style.setProperty('--rx', (-((e.clientY - r.top) / r.height - 0.5) * 12).toFixed(1) + 'deg'); });
  document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.mc'); if (c) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } });
}

setupStage();
setMode(mode);
// inside a sandboxed viewer the live camera is blocked: make the native camera photo the main action
if (embedded) { $('goLive').style.display = 'none'; $('goSnap').className = 'btn b1'; }
applyLang();
ensureModels().catch(() => {});
// Android back button: step back through the screens, exit from home
if (plug('App')) plug('App').addListener('backButton', () => {
  if ($('dlg').open) { $('dlg').close(); return; }
  if (view === 'live') { stopLive(); show('home'); }
  else if (view === 'result') show('mark');
  else if (view === 'mark') show('home');
  else plug('App').exitApp();
});
if (!embedded && !native && 'serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__pd = { M, get sess() { return sess; }, get result() { return result; }, solveNow, goResult };
