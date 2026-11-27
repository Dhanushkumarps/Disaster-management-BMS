import type { TriageColor } from '../../types';

export interface TriageStep {
  id: string;
  question: string;
  instruction?: string;
  yesNext: string | null;
  noNext: string | null;
}

export interface TriageResult {
  color: TriageColor;
  label: string;
  description: string;
  action: string;
}

// START Triage Decision Tree
// Reference: https://en.wikipedia.org/wiki/Simple_triage_and_rapid_treatment
export const TRIAGE_STEPS: Record<string, TriageStep> = {
  start: {
    id: 'start',
    question: 'Can the person walk?',
    instruction: 'Ask them to walk to a designated area. If they can walk on their own, they are MINOR.',
    yesNext: null, // Results in GREEN
    noNext: 'breathing',
  },
  breathing: {
    id: 'breathing',
    question: 'Is the person breathing?',
    instruction: 'Look, listen, and feel for breath. Open airway if needed by tilting head back.',
    yesNext: 'respiratory_rate',
    noNext: 'reposition',
  },
  reposition: {
    id: 'reposition',
    question: 'Did repositioning the airway restore breathing?',
    instruction: 'Tilt the head back gently and lift the chin to open the airway. Check again.',
    yesNext: null, // Results in RED (Immediate) — breathing restored
    noNext: null,  // Results in BLACK (Deceased)
  },
  respiratory_rate: {
    id: 'respiratory_rate',
    question: 'Is the breathing rate UNDER 30 breaths per minute?',
    instruction: 'Count breaths for 15 seconds and multiply by 4. Normal is 12-20/min.',
    yesNext: 'perfusion',
    noNext: null, // Results in RED (Immediate) — too fast
  },
  perfusion: {
    id: 'perfusion',
    question: 'Does the capillary refill take LESS than 2 seconds?',
    instruction: 'Press their fingernail bed firmly, release, and count how long it takes for color to return.',
    yesNext: 'mental_status',
    noNext: null, // Results in RED (Immediate) — poor circulation
  },
  mental_status: {
    id: 'mental_status',
    question: 'Can the person follow simple commands? (e.g., "squeeze my hand")',
    instruction: 'Give a simple verbal command and observe their response.',
    yesNext: null, // Results in YELLOW (Delayed)
    noNext: null,  // Results in RED (Immediate)
  },
};

// Determine the result based on which step and which answer
export function getTriageResult(stepId: string, answer: boolean): TriageResult | null {
  switch (stepId) {
    case 'start':
      if (answer) return { color: 'GREEN', label: 'Minor', description: 'Walking wounded — minor injuries', action: 'Direct to walking wounded area. Will be treated last.' };
      return null; // Continues to next step

    case 'breathing':
      return null; // Both paths continue

    case 'reposition':
      if (answer) return { color: 'RED', label: 'Immediate', description: 'Not breathing but airway restored', action: 'IMMEDIATE transport. Mark position. Maintain airway.' };
      return { color: 'BLACK', label: 'Deceased / Expectant', description: 'No breathing even after airway repositioning', action: 'Do not attempt resuscitation in mass casualty. Mark and move on.' };

    case 'respiratory_rate':
      if (!answer) return { color: 'RED', label: 'Immediate', description: 'Respiratory rate over 30/min — respiratory distress', action: 'IMMEDIATE transport needed. Monitor breathing continuously.' };
      return null;

    case 'perfusion':
      if (!answer) return { color: 'RED', label: 'Immediate', description: 'Capillary refill > 2 seconds — signs of shock', action: 'IMMEDIATE treatment. Control bleeding. Elevate legs.' };
      return null;

    case 'mental_status':
      if (answer) return { color: 'YELLOW', label: 'Delayed', description: 'Breathing normally, good circulation, responsive', action: 'Can wait for treatment. Re-assess every 30 minutes.' };
      return { color: 'RED', label: 'Immediate', description: 'Altered mental status — cannot follow commands', action: 'IMMEDIATE transport. Monitor airway and breathing.' };

    default:
      return null;
  }
}

export const TRIAGE_COLORS: Record<TriageColor, { bg: string; text: string; border: string; hex: string }> = {
  GREEN:  { bg: 'bg-green-500/20',  text: 'text-green-400',  border: 'border-green-500/50', hex: '#22c55e' },
  YELLOW: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/50', hex: '#eab308' },
  RED:    { bg: 'bg-red-500/20',    text: 'text-red-400',    border: 'border-red-500/50',    hex: '#ef4444' },
  BLACK:  { bg: 'bg-gray-800/50',   text: 'text-gray-400',   border: 'border-gray-600/50',   hex: '#4b5563' },
};
