import type { ProtocolSection } from '../types';

/**
 * Protocol text is paraphrased from the user-provided SSBSK Operational Guidelines 2026 PDF.
 * Source references use the printed page numbers shown in that document.
 *
 * IMPORTANT: Government-document-derived does not mean this app has been clinically
 * validated. These summaries are for source navigation and worker education; they do not
 * replace the complete guideline, clinical training, local protocols, or a qualified clinician.
 */
export const SSBSK_DOCUMENT =
  'Samagra Shishu Bal Swasthya Karyakram (SSBSK) — Operational Guidelines 2026';
export const SSBSK_REVIEW_STATUS =
  'Government guideline-derived · pending clinical validation';

const SOURCE_ORGANIZATION = 'Ministry of Health and Family Welfare, Government of India';
const SOURCE_YEAR = '2026';

function ssbsk(
  section: Omit<ProtocolSection, 'document' | 'sourceOrganization' | 'sourceYear' | 'reviewStatus'>,
): ProtocolSection {
  return {
    ...section,
    document: SSBSK_DOCUMENT,
    sourceOrganization: SOURCE_ORGANIZATION,
    sourceYear: SOURCE_YEAR,
    reviewStatus: SSBSK_REVIEW_STATUS,
  };
}

export const PROTOCOL_SECTIONS: ProtocolSection[] = [
  ssbsk({
    id: 'preg-danger',
    category: 'Maternal & Postnatal Care',
    title: 'Maternal danger signs during pregnancy and after delivery',
    sourceSection: 'Figure 3.5 — Maternal Danger Signs',
    sourcePages: '28',
    body: [
      'The guideline lists these maternal danger signs: excessive bleeding; yellow discolouration of urine, skin or eyes; pale skin or eyes; convulsions; fever; giddiness or weakness; swelling of the face, hands or legs; severe abdominal pain; difficulty breathing; foul-smelling white discharge; speaking abnormally; burning urination; dribbling or leakage of urine; and incontinence of stool.',
      'A suspected maternal danger sign needs prompt assessment by a qualified health professional and referral through the local maternal-health pathway. This library is not a substitute for clinical assessment.',
    ],
    keywords: [
      ['maternal', 2], ['pregnancy', 2], ['pregnant', 2], ['postpartum', 2],
      ['after delivery', 2], ['excessive bleeding', 3], ['bleeding', 2],
      ['convulsions', 3], ['fever', 1], ['giddiness', 1], ['weakness', 1],
      ['swelling', 1], ['severe abdominal pain', 2], ['difficulty breathing', 2],
      ['foul smelling discharge', 2], ['burning urination', 1], ['urine leakage', 1],
    ],
  }),
  ssbsk({
    id: 'postnatal-mental-health',
    category: 'Maternal & Postnatal Care',
    title: 'Postnatal maternal care and mental-health support',
    sourceSection: 'Section 3.2.4 — Post-natal maternal care & maternal mental health screening and support',
    sourcePages: '28–29',
    body: [
      'The guideline includes postnatal follow-up for complications such as postpartum haemorrhage and infections. ASHAs provide counselling on nutrition, hygiene, birth spacing, Kangaroo Mother Care (KMC) and breastfeeding during scheduled home visits.',
      'ASHAs and ANMs screen mothers for postpartum mental-health concerns using the Community-Based Assessment Checklist (CBAC) and brief enquiry tools such as PHQ-2.',
      'The guideline describes first-line psychosocial counselling, encouragement of rest, family support and positive interaction with the baby. Women needing further support are linked to Tele-MANAS or an Ayushman Arogya Mandir for evaluation by the CHO or Medical Officer.',
      'This is a summary of the programme pathway, not a mental-health diagnosis or a substitute for assessment by a qualified professional.',
    ],
    keywords: [
      ['postnatal', 2], ['postpartum', 2], ['maternal mental health', 3],
      ['mental health', 2], ['cbac', 2], ['phq 2', 2], ['tele manas', 2],
      ['mother wellbeing', 1], ['maternal care', 2], ['birth spacing', 1],
    ],
  }),
  ssbsk({
    id: 'newborn-care',
    category: 'Newborn Care (0–6 weeks)',
    title: 'Essential newborn care and immediate care practices',
    sourceSection: 'Figure 1.1 — Package of services on Continuum of Maternal & Newborn Care',
    sourcePages: '03',
    body: [
      'The guideline lists essential newborn-care components including newborn resuscitation when required, immediate skin-to-skin contact, Kangaroo Mother Care for low-birth-weight infants, and early initiation of breastfeeding within the first hour.',
      'Other listed components include infection prevention with clean and dry cord care, delayed cord clamping, temperature maintenance and prevention of hypothermia, Vitamin K administration, and newborn weighing and recording.',
      'Clinical procedures and interventions must be performed by appropriately trained health personnel according to the full government guideline and facility protocol.',
    ],
    keywords: [
      ['newborn care', 3], ['skin to skin', 2], ['kangaroo mother care', 3],
      ['kmc', 2], ['low birth weight', 2], ['breastfeeding within first hour', 2],
      ['cord care', 2], ['hypothermia', 2], ['vitamin k', 1], ['newborn weighing', 1],
    ],
  }),
  ssbsk({
    id: 'newborn-danger',
    category: 'Danger Signs & Referral',
    title: 'Danger signs in a newborn',
    sourceSection: 'Table 3.3 — Criteria for Danger Signs in newborn',
    sourcePages: '22',
    body: [
      'The guideline lists these newborn danger signs: movement only when stimulated or no movement at all; inability to feed; convulsions; difficulty breathing; fast breathing (more than 60 breaths per minute); severe chest indrawing; yellow discolouration of the palms and feet; blood in stool; axillary temperature of 37.5°C or above; or axillary temperature below 36°C.',
      'The guideline states that danger signs require prompt clinical assessment, pre-referral stabilization and immediate referral. Arrange urgent assessment by a qualified health professional; do not delay referral to continue searching this library.',
    ],
    keywords: [
      ['newborn', 2], ['neonate', 2], ['not able to feed', 3], ['unable to feed', 3],
      ['convulsion', 3], ['difficulty breathing', 3], ['fast breathing', 2],
      ['more than 60 breaths', 3], ['chest indrawing', 3], ['yellow palms', 2],
      ['yellow feet', 2], ['blood in stool', 2], ['37.5', 2], ['below 36', 2],
      ['feels cold', 1], ['lethargy', 2],
    ],
  }),
  ssbsk({
    id: 'newborn-at-risk',
    category: 'At-risk Newborn Follow-up',
    title: 'Identification of an at-risk newborn',
    sourceSection: 'Table 3.2 — Criteria for identification of newborns at-risk',
    sourcePages: '22',
    body: [
      'The guideline identifies a newborn as at-risk when birth weight is below 2,500 grams or the baby is preterm (born before 37 weeks of gestation).',
      'Other listed criteria include not being initiated on breastmilk or being unable to breastfeed; requiring hospitalisation or being discharged from a Special Newborn Care Unit (SNCU); visible congenital malformations that are life-threatening or hamper feeding; and low weight for age.',
      'The guideline also notes additional criteria that CHO/Medical Officer may use: birth weight not regained by day 14, or no weight gain across two consecutive visits after day 14.',
      'At-risk status is distinct from a danger sign. The guideline describes scheduled, risk-differentiated follow-up; if a danger sign is present, prompt clinical assessment and referral take priority.',
    ],
    keywords: [
      ['at risk newborn', 3], ['low birth weight', 2], ['2500 grams', 3],
      ['preterm', 2], ['premature', 2], ['37 weeks', 2], ['sncu', 2],
      ['unable to breastfeed', 2], ['not gaining weight', 2], ['birth weight', 1],
      ['congenital malformation', 2],
    ],
  }),
  ssbsk({
    id: 'child-danger',
    category: 'Danger Signs & Referral',
    title: 'Danger signs in a young child',
    sourceSection: 'Table 3.5 — Criteria for Danger Signs in Young Child',
    sourcePages: '23',
    body: [
      'The guideline lists these young-child danger signs: inability to feed or drink; vomiting everything often; lethargy or unconsciousness; convulsions or convulsing now; difficulty breathing; severe chest indrawing; fever above 37.5°C (99.5°F) for more than seven days without a doctor consultation; diarrhoea for more than 14 days with signs of dehydration such as sunken eyes and slow skin-pinch return; blood in stools; and fast breathing.',
      'The listed fast-breathing thresholds are more than 50 breaths per minute for children aged 2–12 months and more than 40 breaths per minute for children aged 12 months–5 years.',
      'The guideline distinguishes danger signs from at-risk status. Danger signs need prompt clinical assessment, pre-referral stabilization and immediate referral. Do not delay referral to continue searching this library.',
    ],
    keywords: [
      ['young child', 2], ['child danger signs', 3], ['not able to feed', 2],
      ['unable to drink', 2], ['vomits everything', 3], ['vomiting everything', 3],
      ['lethargy', 2], ['unconsciousness', 3], ['convulsions', 3],
      ['difficulty breathing', 3], ['severe chest indrawing', 3],
      ['fever more than 7 days', 3], ['diarrhoea more than 14 days', 3],
      ['diarrhea more than 14 days', 3], ['sunken eyes', 2],
      ['slow skin pinch', 2], ['blood in stools', 2], ['fast breathing', 2],
      ['50 breaths', 2], ['40 breaths', 2],
    ],
  }),
  ssbsk({
    id: 'child-at-risk',
    category: 'At-risk Young Child Follow-up',
    title: 'Identification of an at-risk young child',
    sourceSection: 'Table 3.4 — Criteria for at-risk Young Child',
    sourcePages: '23',
    body: [
      'The guideline lists moderate underweight (weight-for-age below −2 SD to −3 SD) or moderate acute malnutrition (weight-for-length/height at or below the −2 SD to −3 SD range) as at-risk criteria.',
      'Severe underweight (weight-for-age below −3 SD) or severe acute malnutrition (weight-for-length/height below −3 SD) are also listed.',
      'Other criteria include discharge from a Nutritional Rehabilitation Centre (NRC), delayed developmental milestones as per the Mother and Child Protection (MCP) Card, and recurrent illness (at least two episodes within up to one year requiring hospitalisation or doctor consultation).',
      'The guideline describes additional home-based care, scheduled reassessment and team follow-up for at-risk children. A clinician determines assessment and management.',
    ],
    keywords: [
      ['at risk child', 3], ['at risk young child', 3], ['underweight', 2],
      ['moderate acute malnutrition', 2], ['mam', 1], ['severe acute malnutrition', 2],
      ['sam', 1], ['nrc', 1], ['growth faltering', 2],
      ['developmental delay', 2], ['delayed milestones', 2], ['recurrent illness', 2],
    ],
  }),
  ssbsk({
    id: 'home-visit-schedule',
    category: 'ASHA Home-visit Schedules',
    title: 'SSBSK home-visit schedule from birth to 36 months',
    sourceSection: 'Figure 4.1 and Section 4.2.1 — Home visit schedule and joint visits',
    sourcePages: '37–39',
    body: [
      'Healthy newborn after institutional delivery: four ASHA home visits — on the day of discharge (or day 3, as specified in the guideline), then day 7, day 14 and day 42. The discharge/day-3 contact is one visit, not two.',
      'Healthy newborn after home delivery: five visits — one within 24 hours of delivery, followed by day 3, day 7, day 14 and day 42.',
      'At-risk newborn: nine visits on days 1, 3, 5, 7, 10, 14, 21, 28 and 42. Day 3 and day 7 are joint visits: ASHA with ANM and CHO in rural areas, or ASHA with ANM and Medical Officer in urban areas. For a newborn discharged from an SNCU/MNCU, the discharge day is treated as day 1.',
      'Young child: eight home visits at 3, 6, 9, 12, 18, 24, 30 and 36 months. The guideline also describes bridging VHSND/UHSND contacts at 1.5 and 2.5 months. Joint visits for at-risk young children are scheduled at months 3 and 6.',
      'Additional visits may be conducted as needed. Sick newborns and children require immediate care and follow-up. Follow the full guideline and local programme instructions for scheduling.',
    ],
    keywords: [
      ['home visit', 2], ['visit schedule', 3], ['asha', 1], ['day 1', 1],
      ['day 3', 1], ['day 7', 1], ['day 14', 1], ['day 21', 1],
      ['day 28', 1], ['day 42', 1], ['1.5 months', 2], ['2.5 months', 2],
      ['3 months', 2], ['6 months', 2], ['9 months', 1], ['12 months', 1],
      ['18 months', 1], ['24 months', 1], ['30 months', 1], ['36 months', 2],
      ['joint visit', 2], ['at risk follow up', 2],
    ],
  }),
  ssbsk({
    id: 'nutrition-breastfeeding',
    category: 'Nutrition & Breastfeeding',
    title: 'Breastfeeding, complementary feeding and nutrition',
    sourceSection: 'Table 4.2 — Domain specific actions under SSBSK',
    sourcePages: '41',
    body: [
      'The guideline promotes exclusive breastfeeding for the first six months and appropriate complementary feeding after completion of six months, with continued breastfeeding up to two years of age.',
      'Caregivers are encouraged to feed with affection, observe hunger and fullness cues, and avoid force-feeding. The guideline also includes identifying and supporting breastfeeding problems.',
      'Nutrition actions listed include hygienic food preparation, diverse diets, fortified foods, local low-cost foods and millets. Iron-folic acid and Vitamin A supplementation are programme components; use the current national schedule and advice of qualified health staff rather than deriving doses from this summary.',
      'For low-birth-weight babies, the guideline describes home-setting KMC for at least eight hours a day or more, with counselling and family support. KMC positioning and suitability should be guided by trained health personnel.',
    ],
    keywords: [
      ['breastfeeding', 3], ['exclusive breastfeeding', 3], ['complementary feeding', 3],
      ['six months', 2], ['two years', 1], ['nutrition', 2], ['feeding', 1],
      ['hunger cues', 1], ['force feeding', 1], ['iron folic acid', 1],
      ['vitamin a', 1], ['kmc', 2], ['kangaroo mother care', 2],
      ['low birth weight', 1], ['millets', 1],
    ],
  }),
  ssbsk({
    id: 'nurturing-care',
    category: 'Growth & Development',
    title: 'Nurturing care and early childhood development',
    sourceSection: 'Section 3.2.2 — Nurturing care for Early Child Development',
    sourcePages: '24',
    body: [
      'The guideline describes five nurturing-care domains: good health, adequate nutrition, responsive caregiving, early stimulation and learning, and safety and security.',
      'During the newborn period, counselling includes exclusive breastfeeding and responsive feeding, skin-to-skin contact and KMC where applicable, gentle talking and interaction, and a calm, clean and safe home environment.',
      'For children from 6 weeks to 36 months, home visits promote age-appropriate play and communication, monitoring and recording developmental milestones, responsive caregiving, safe surroundings, adequate nutrition and positive interaction.',
      'Use the Mother and Child Protection Card and the relevant national tools for age-specific milestones. Suspected developmental delay should be linked to the health system for assessment.',
    ],
    keywords: [
      ['nurturing care', 3], ['early childhood development', 3], ['ecd', 2],
      ['developmental milestones', 2], ['responsive caregiving', 2],
      ['early stimulation', 2], ['age appropriate play', 2], ['communication', 1],
      ['mother child protection card', 2], ['mcp card', 2], ['child development', 2],
    ],
  }),
  ssbsk({
    id: 'wash-safety',
    category: 'Hygiene & Child Safety',
    title: 'WASH, safe sleep and child safety',
    sourceSection: 'Table 4.2 — WASH and Safety & Security domains',
    sourcePages: '42',
    body: [
      'The guideline lists appropriate handwashing, safe drinking water, safe disposal of faeces and use of toilets as WASH actions.',
      'For a safe sleeping space, the guideline describes a clean, flat surface free from loose bedding or pillows, with bednets to keep mosquitoes away.',
      'Keep children away from fire, smoke, mesh wires and electrical gadgets. The guideline also recommends minimal screen exposure for children under three years, particularly during mealtimes.',
      'This summary does not replace local sanitation, safe-sleep or child-protection guidance.',
    ],
    keywords: [
      ['wash', 2], ['handwashing', 2], ['hand washing', 2], ['safe drinking water', 2],
      ['sanitation', 1], ['faeces', 1], ['toilet', 1], ['safe sleep', 2],
      ['sleeping space', 2], ['loose bedding', 1], ['bednet', 1],
      ['child safety', 2], ['fire', 1], ['smoke', 1], ['screen exposure', 1],
    ],
  }),
  ssbsk({
    id: 'child-health',
    category: 'Child Health & Referral',
    title: 'Child health, immunization and referral linkages',
    sourceSection: 'Table 4.2 — Health and Early Child Development domains',
    sourcePages: '41',
    body: [
      'The guideline lists full immunization in the first year and booster doses in the second year as child-health actions. Follow the current Universal Immunization Programme schedule and ANM advice.',
      'Appropriate use of Oral Rehydration Solution (ORS) and zinc during diarrhoea episodes is included as a programme action. This summary does not provide preparation instructions or medicine doses.',
      'The guideline promotes early identification and prompt care-seeking for a sick child, growth monitoring, and referral to the Medical Officer for assessment of severe acute malnutrition with medical complications, with referral to an NRC when needed.',
      'Children with delayed milestones may be linked to the health facility, RBSK-MHT, DEIC or Ayushman Arogya Mandir, as appropriate under programme pathways.',
    ],
    keywords: [
      ['immunization', 2], ['vaccination', 2], ['booster', 1],
      ['ors', 2], ['oral rehydration solution', 2], ['zinc', 1],
      ['diarrhoea', 2], ['diarrhea', 2], ['sick child', 2],
      ['growth monitoring', 2], ['malnutrition', 2], ['nrc', 1],
      ['rbsk', 1], ['deic', 1], ['referral', 2],
    ],
  }),
  ssbsk({
    id: 'climate-care',
    category: 'Climate-sensitive Care',
    title: 'Care for mothers and babies during heatwaves and high temperatures',
    sourceSection: 'Annexure 7 — Care of Newborns and Children during High Temperatures with Changing Climate',
    sourcePages: '162–163',
    body: [
      'The guideline identifies pregnant women, newborns and young children as vulnerable to high temperatures and heatwaves. Caregiver counselling includes avoiding direct sunlight and closed vehicles, keeping rooms cool and ventilated, dressing babies lightly, continuing frequent breastfeeding, and monitoring the baby’s urine output. The annexure notes that babies should pass urine at least 6–8 times per day.',
      'For pregnant women, the guideline recommends adequate fluids, shade or cooler areas, light clothing, balanced meals, regular antenatal check-ups, and discussing medication changes with a doctor. Do not start over-the-counter medicines or change prescribed medicines without clinical advice.',
      'The annexure advises immediate medical care for serious heat-related warning signs such as confusion, fainting or unresponsiveness, seizures, rapid heartbeat or heavy breathing, or rising body temperature above 38°C. In babies, urgent warning signs include refusal to feed, lethargy or floppy limbs, difficulty waking, seizures, fast breathing, repeated vomiting or diarrhoea, and markedly reduced urine output.',
      'This is caregiver-counselling information, not a tool to diagnose or treat heat illness. Contact the ASHA, ANM or doctor and follow the local emergency referral pathway.',
    ],
    keywords: [
      ['heatwave', 3], ['heat wave', 3], ['hot weather', 2], ['high temperature', 2],
      ['climate change', 2], ['air pollution', 1], ['heat stress', 2], ['dehydration', 2],
      ['baby hydration', 1], ['baby urine', 1], ['refusal to feed', 2], ['sunlight', 1],
    ],
  }),
  {
    id: 'scope-limits',
    category: 'ArogyaMitra Safety',
    document: 'ArogyaMitra safety policy',
    title: 'Limits of the ArogyaMitra assistant',
    reviewStatus: 'Application safety boundary',
    body: [
      'This assistant provides source-linked educational summaries only. It does not diagnose, prescribe, calculate medicine doses, or replace a qualified health professional.',
      'For a danger sign, emergency or rapidly worsening condition, arrange prompt assessment and referral through the local health system. Do not delay care while using the app.',
      'Use the full SSBSK guideline, current national and state instructions, facility protocols, and clinical judgement for decisions and procedures.',
    ],
    keywords: [],
  },
];

export function findSection(id: string): ProtocolSection | undefined {
  return PROTOCOL_SECTIONS.find((section) => section.id === id);
}
