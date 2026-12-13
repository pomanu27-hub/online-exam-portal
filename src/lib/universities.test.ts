import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { ENGINEERING_UNIVERSITIES } from './universities';

describe('Engineering Universities Continuous Slideshow Data', () => {
  it('includes all required engineering universities across Bangladesh, USA, UK/Europe, India, Asia, and Canada', () => {
    const required = [
      // Bangladesh
      'BUET',
      'SUST',
      'KUET',
      'CUET',
      'RUET',
      'MIST',
      // USA
      'MIT',
      'Stanford',
      'UC Berkeley',
      'Caltech',
      'Georgia Tech',
      'Carnegie Mellon',
      'University of Michigan',
      'UIUC',
      'Purdue',
      'Cornell',
      // UK & Europe
      'Cambridge',
      'Oxford',
      'Imperial College London',
      'ETH Zurich',
      'EPFL',
      'TU Delft',
      'Technical University of Munich',
      // India
      'IIT Bombay',
      'IIT Delhi',
      'IIT Madras',
      'IIT Kanpur',
      'IIT Kharagpur',
      'IIT Roorkee',
      'IIT Guwahati',
      // Asia
      'National University of Singapore',
      'Nanyang Technological University',
      'Tsinghua University',
      'University of Tokyo',
      'KAIST',
      'Seoul National University',
      'Hong Kong University of Science and Technology',
      // Canada
      'University of Toronto',
      'University of Waterloo',
      'University of British Columbia',
      'McGill University',
    ];

    const haystack = ENGINEERING_UNIVERSITIES.map((u) => `${u.shortName} | ${u.name}`).join('\n');
    for (const uniName of required) {
      expect(haystack).toContain(uniName);
    }
  });

  it('uses genuine Wikimedia Commons campus photographs stored locally with valid attributions', () => {
    const seenIds = new Set<string>();

    for (const uni of ENGINEERING_UNIVERSITIES) {
      expect(seenIds.has(uni.id)).toBe(false);
      seenIds.add(uni.id);

      expect(uni.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(uni.attribution.length).toBeGreaterThan(2);
      expect(uni.license.length).toBeGreaterThan(1);

      const filePath = path.join(process.cwd(), 'public', uni.image.replace(/^\//, ''));
      expect(fs.existsSync(filePath)).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size).toBeGreaterThan(10_000);
    }
  });
});
