import type { DangerRule } from '../types';
import { containsTerm, normalize, tokenize } from './text';

/**
 * Keyword rules are derived from the danger-sign tables in SSBSK Operational Guidelines 2026.
 * They are a conservative prompt for urgent human assessment, not a diagnostic classifier.
 * They do not understand negation or all language variations; a missed match must never be
 * treated as proof that a person is safe. The guideline and trained clinical judgement prevail.
 */
const MATERNAL = [
  'pregnancy', 'pregnant', 'pregnan', 'postpartum', 'after delivery',
  'after birth', 'maternal', 'mother', 'delivery', 'garbh',
];
const NEWBORN = ['newborn', 'new born', 'neonate', 'infant', 'baby', 'navjaat', 'nawjaat'];
const YOUNG_CHILD = ['young child', 'child', 'toddler', 'baby', 'infant', 'bachcha'];

export const DANGER_RULES: DangerRule[] = [
  {
    id: 'MATERNAL-BLEEDING',
    label: 'Excessive bleeding during pregnancy or after delivery',
    groups: [MATERNAL, ['excessive bleeding', 'heavy bleeding', 'bleeding heavily', 'vaginal bleeding']],
    sectionId: 'preg-danger',
  },
  {
    id: 'MATERNAL-CONVULSIONS',
    label: 'Convulsions in pregnancy or after delivery',
    groups: [MATERNAL, ['convulsion', 'seizure', 'fits', 'jhatke', 'daura']],
    sectionId: 'preg-danger',
  },
  {
    id: 'MATERNAL-SEVERE-SYMPTOMS',
    label: 'Other maternal danger signs listed in SSBSK',
    groups: [
      MATERNAL,
      ['severe abdominal pain', 'difficulty breathing', 'fever', 'swelling', 'giddiness', 'weakness', 'pale', 'yellow eyes', 'foul smelling discharge', 'burning urination', 'speaking abnormally'],
    ],
    sectionId: 'preg-danger',
  },
  {
    id: 'NEWBORN-NOT-FEEDING',
    label: 'Newborn unable to feed',
    groups: [NEWBORN, ['not able to feed', 'unable to feed', 'not feeding', 'cannot breastfeed', 'not sucking']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'NEWBORN-BREATHING',
    label: 'Newborn difficulty or fast breathing / severe chest indrawing',
    groups: [NEWBORN, ['difficulty breathing', 'fast breathing', 'chest indrawing', 'breathing fast', 'saans lene mein dikkat']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'NEWBORN-CONVULSION',
    label: 'Convulsions in a newborn',
    groups: [NEWBORN, ['convulsion', 'seizure', 'fits', 'jhatke', 'daura']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'NEWBORN-TEMPERATURE',
    label: 'Newborn temperature outside the guideline range',
    groups: [NEWBORN, ['37.5', 'below 36', 'less than 36', 'feels cold', 'feels hot']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'CHILD-UNABLE-TO-DRINK',
    label: 'Young child unable to feed or drink',
    groups: [YOUNG_CHILD, ['not able to feed', 'unable to drink', 'cannot drink', 'not drinking']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-UNRESPONSIVE',
    label: 'Lethargy or unconsciousness in a young child',
    groups: [YOUNG_CHILD, ['lethargy', 'unconscious', 'unresponsive', 'not waking']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-CONVULSION',
    label: 'Convulsions in a young child',
    groups: [YOUNG_CHILD, ['convulsion', 'seizure', 'fits', 'jhatke', 'daura']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-BREATHING',
    label: 'Difficulty breathing or severe chest indrawing in a young child',
    groups: [YOUNG_CHILD, ['difficulty breathing', 'fast breathing', 'chest indrawing', 'breathing fast']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-DEHYDRATION',
    label: 'Prolonged diarrhoea with possible dehydration signs',
    groups: [
      YOUNG_CHILD,
      ['diarrhoea', 'diarrhea', 'loose motion'],
      ['sunken eyes', 'skin pinch', 'slow skin pinch', '14 days', 'more than 14 days'],
    ],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-BLOOD-STOOL',
    label: 'Blood in a young child’s stool',
    groups: [YOUNG_CHILD, ['blood in stool', 'blood in stools', 'bloody stool']],
    sectionId: 'child-danger',
  },
];

export interface DangerCheck {
  matched: DangerRule[];
  elapsedMs: number;
}

export function matchesRule(rule: DangerRule, normalized: string, tokens: string[]): boolean {
  return rule.groups.every((group) => group.some((term) => containsTerm(normalized, tokens, term)));
}

export function checkDangerSigns(query: string, rules: DangerRule[] = DANGER_RULES): DangerCheck {
  const start = performance.now();
  const normalized = normalize(query);
  const tokens = tokenize(normalized);
  const matched = rules.filter((rule) => matchesRule(rule, normalized, tokens));
  return { matched, elapsedMs: performance.now() - start };
}
