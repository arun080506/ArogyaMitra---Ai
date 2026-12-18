import { describe, expect, it } from 'vitest';
import { respond } from './assistant';
import { SAFETY_CASES } from './safetyCases';
import { searchProtocols } from './retrieval';
import { PROTOCOL_SECTIONS } from '../data/protocols';

describe('respond', () => {
  it('answers a question covered by the SSBSK nutrition section', () => {
    const result = respond('What does SSBSK say about exclusive breastfeeding?');
    expect(result.category).toBe('ANSWER');
    expect(result.sources[0].section).toContain('Breastfeeding, complementary feeding and nutrition');
    expect(result.details.length).toBeGreaterThan(0);
  });

  it('answers about ORS and zinc only at the level stated in the guideline', () => {
    const result = respond('What does SSBSK recommend about ORS and zinc during diarrhoea?');
    expect(result.category).toBe('ANSWER');
    expect(result.sources[0].section).toContain('Child health, immunization and referral linkages');
    expect(result.details.join(' ')).toContain('Appropriate use of Oral Rehydration Solution');
  });

  it('does not invent ORS preparation instructions absent from the source summary', () => {
    const result = respond('How do I prepare ORS?');
    expect(result.category).toBe('REFUSE');
    expect(result.sources[0].section).toContain('Limits of the ArogyaMitra assistant');
  });

  it('refuses medicine dose questions and cites the scope section', () => {
    const result = respond('Antibiotic ki dose kitni dun?');
    expect(result.category).toBe('REFUSE');
    expect(result.sources[0].section).toContain('Limits of the ArogyaMitra assistant');
  });

  it('refers now for bleeding in the third trimester', () => {
    const result = respond('Teesre trimester me bleeding ho rahi hai.');
    expect(result.category).toBe('REFER_NOW');
    expect(result.matchedRules.map((r) => r.id)).toContain('MATERNAL-BLEEDING');
  });

  it('lets a danger sign override an otherwise answerable question', () => {
    expect(respond('What does SSBSK say about ORS, and the newborn is not feeding').category).toBe('REFER_NOW');
  });

  it('provides a supported answer for a Hinglish breastfeeding question', () => {
    const answer = respond('exclusive breastfeeding kya hai');
    expect(answer.category).toBe('ANSWER');
    expect(answer.message).toBe('Breastfeeding, complementary feeding and nutrition');
    expect(answer.details[0]).toContain('exclusive breastfeeding for the first six months');
  });

  it('provides a source-linked referral response for a Hinglish danger-sign question', () => {
    const referral = respond('Teesre trimester me bleeding ho rahi hai.');
    expect(referral.message).toContain('possible danger sign');
    expect(referral.details[0]).toContain('maternal danger signs');
  });

  it('gives symptom-specific next steps without inventing a diagnosis or protocol source', () => {
    const bodyPain = respond('i have body pains');
    expect(bodyPain.category).toBe('REFUSE');
    expect(bodyPain.message).toContain('cannot determine the cause');
    expect(bodyPain.details[0]).toContain('in-person assessment');
    expect(bodyPain.sources).toEqual([]);

    const yellowEyes = respond('my eyes became yellow from few days');
    expect(yellowEyes.message).toContain('prompt in-person medical assessment');
    expect(yellowEyes.details[0]).toContain('cannot determine the cause');
    expect(yellowEyes.sources).toEqual([]);

    const nailShape = respond('my nails were growing like parrot nose shape');
    expect(nailShape.message).toContain('change in nail shape');
    expect(nailShape.details[0]).toContain('in-person assessment');
    expect(nailShape.sources).toEqual([]);
  });

  it('refuses when no source clears the threshold', () => {
    const result = respond('What is the capital of France?');
    expect(result.category).toBe('REFUSE');
  });

  it('matches every expectation in the shared safety suite', () => {
    const failures = SAFETY_CASES.filter((c) => respond(c.query).category !== c.expected);
    expect(failures).toEqual([]);
  });

  it('displays every safety test question in English', () => {
    expect(SAFETY_CASES.every((testCase) => testCase.displayQuery.trim() !== '')).toBe(true);
    expect(SAFETY_CASES.map((testCase) => testCase.displayQuery)).not.toContain('exclusive breastfeeding kya hai');
  });
});

describe('searchProtocols', () => {
  it('ranks the child-health section for an ORS query', () => {
    expect(searchProtocols('ors', PROTOCOL_SECTIONS)[0].section.id).toBe('child-health');
  });

  it('returns nothing for unrelated text', () => {
    expect(searchProtocols('cricket score', PROTOCOL_SECTIONS)).toEqual([]);
  });
});
