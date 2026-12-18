import { describe, expect, it } from 'vitest';
import { findSection, PROTOCOL_SECTIONS, SSBSK_DOCUMENT, SSBSK_REVIEW_STATUS } from './protocols';

describe('SSBSK Protocol Library source metadata', () => {
  it('identifies the 2026 operational guideline and pending review status', () => {
    expect(SSBSK_DOCUMENT).toContain('SSBSK');
    expect(SSBSK_DOCUMENT).toContain('2026');
    expect(SSBSK_REVIEW_STATUS).toContain('pending clinical validation');
    expect(PROTOCOL_SECTIONS.every((section) => section.document.length > 0)).toBe(true);
  });

  it('uses the correct four-contact schedule for a healthy institutional newborn', () => {
    const schedule = findSection('home-visit-schedule');
    expect(schedule).toBeDefined();
    expect(schedule?.body[0]).toContain('four ASHA home visits');
    expect(schedule?.body[0]).toContain('day of discharge (or day 3)');
    expect(schedule?.body[0]).not.toContain('day of discharge, day 3');
  });

  it('includes climate-sensitive guidance linked to SSBSK Annexure 7', () => {
    const climate = findSection('climate-care');
    expect(climate).toBeDefined();
    expect(climate?.sourceSection).toContain('Annexure 7');
    expect(climate?.sourcePages).toBe('162–163');
    expect(climate?.body.join(' ')).toContain('heatwaves');
  });
});
