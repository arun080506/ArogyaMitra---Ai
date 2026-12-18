import type { DangerRule } from '../types';
import { containsTerm, normalize, tokenize } from './text';

/**
 * Keyword rules are a conservative prompt for urgent human assessment based on SSBSK 2026
 * Tables 3.3/3.5, Figure 3.5 and Annexure 7. They are not a diagnostic classifier.
 * They do not reliably understand negation, context or every language variation. A missed
 * match must never be treated as proof that a person is safe; trained clinical judgement prevails.
 */
const MATERNAL = [
  'pregnancy', 'pregnant', 'pregnan', 'trimester', 'postpartum', 'after delivery',
  'after birth', 'maternal', 'mother', 'garbh', 'garbhwati', 'garbhvati',
];
const NEWBORN = ['newborn', 'new born', 'neonate', 'infant', 'baby', 'navjaat', 'nawjaat'];
const YOUNG_CHILD = [
  'young child', 'child', 'children', 'toddler', 'baby', 'infant',
  'bachcha', 'bachche', 'baccha', 'bacche', 'potty',
];

export const DANGER_RULES: DangerRule[] = [
  {
    id: 'MATERNAL-BLEEDING',
    label: 'Excessive bleeding during pregnancy or after delivery',
    groups: [MATERNAL, ['excessive bleeding', 'heavy bleeding', 'bleeding heavily', 'vaginal bleeding', 'bleeding', 'khoon aa raha hai', 'khoon beh raha hai']],
    sectionId: 'preg-danger',
  },
  {
    id: 'MATERNAL-CONVULSIONS',
    label: 'Convulsions in pregnancy or after delivery',
    groups: [MATERNAL, ['convulsion', 'seizure', 'fits', 'jhatke', 'daura']],
    sectionId: 'preg-danger',
  },
  {
    id: 'MATERNAL-OTHER-DANGER-SIGNS',
    label: 'Other maternal danger signs listed in SSBSK',
    groups: [
      MATERNAL,
      [
        'fever', 'difficulty breathing', 'severe abdominal pain', 'giddiness', 'weakness',
        'swelling', 'pale skin', 'pale eyes', 'pale', 'yellow discolouration',
        'yellow discoloration', 'yellow eyes', 'yellow skin', 'yellow urine',
        'foul smelling discharge', 'foul smelling white discharge', 'burning urination', 'speaking abnormally',
        'incontinence of stool', 'dribbling urine', 'urine leakage', 'stool incontinence',
      ],
    ],
    sectionId: 'preg-danger',
  },
  {
    id: 'MATERNAL-HEAT-ILLNESS',
    label: 'Serious heat-related warning signs in a pregnant woman',
    groups: [
      MATERNAL,
      ['heatwave', 'heat wave', 'hot weather', 'high temperature', 'heat stress'],
      ['confusion', 'fainting', 'unresponsive', 'seizures', 'rapid heartbeat', 'heavy breathing', 'temperature above 38', 'vision changes', 'sudden headache'],
    ],
    sectionId: 'climate-care',
  },
  {
    id: 'NEWBORN-NOT-FEEDING',
    label: 'Newborn unable to feed',
    groups: [NEWBORN, ['not able to feed', 'unable to feed', 'not feeding', 'cannot breastfeed', 'not sucking', 'doodh nahi pi raha', 'doodh nahi pee raha']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'NEWBORN-LOW-MOVEMENT',
    label: 'Newborn moves only when stimulated or does not move',
    groups: [NEWBORN, ['movement only when stimulated', 'only moves when stimulated', 'no movement at all', 'not moving']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'NEWBORN-BREATHING',
    label: 'Newborn difficulty or fast breathing / severe chest indrawing',
    groups: [NEWBORN, ['difficulty breathing', 'fast breathing', 'chest indrawing', 'breathing fast', 'saans lene mein dikkat', 'saans lene mein takleef', 'saans lene me takleef']],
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
    id: 'NEWBORN-JAUNDICE',
    label: 'Yellow discolouration of a newborn’s palms or feet',
    groups: [NEWBORN, ['yellow palms', 'yellow feet', 'yellow discolouration in palm', 'yellow discoloration in palm']],
    sectionId: 'newborn-danger',
  },
  {
    id: 'NEWBORN-BLOOD-STOOL',
    label: 'Blood in a newborn’s stool',
    groups: [NEWBORN, ['blood in stool', 'blood in stools', 'bloody stool']],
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
    groups: [YOUNG_CHILD, ['lethargy', 'unconscious', 'unresponsive', 'not waking', 'difficult to wake']],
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
    groups: [YOUNG_CHILD, ['difficulty breathing', 'trouble breathing', 'fast breathing', 'chest indrawing', 'breathing fast', 'saans lene mein dikkat', 'saans lene mein takleef', 'saans lene me takleef']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-VOMITING',
    label: 'Young child vomiting everything often',
    groups: [YOUNG_CHILD, ['vomits everything', 'vomiting everything', 'vomits everything often']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-PROLONGED-FEVER',
    label: 'Young child with prolonged fever',
    groups: [YOUNG_CHILD, ['fever'], ['more than 7 days', '7 days']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-FAST-BREATHING',
    label: 'Fast breathing in a young child',
    groups: [YOUNG_CHILD, ['fast breathing', 'more than 50 breaths', 'more than 40 breaths', '50 breaths per minute', '40 breaths per minute']],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-DEHYDRATION',
    label: 'Prolonged diarrhoea with signs of dehydration',
    groups: [
      YOUNG_CHILD,
      ['diarrhoea', 'diarrhea', 'loose motion'],
      ['14 days', 'more than 14 days'],
      ['sunken eyes', 'skin pinch', 'slow skin pinch'],
    ],
    sectionId: 'child-danger',
  },
  {
    id: 'CHILD-BLOOD-STOOL',
    label: 'Blood in a young child’s stool',
    groups: [YOUNG_CHILD, ['blood in stool', 'blood in stools', 'bloody stool', 'potty me khoon', 'potty mein khoon']],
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
