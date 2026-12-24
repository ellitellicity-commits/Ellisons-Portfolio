// Photo allowlist, captions, alt text and redactions. Word for word from docs/content-notes.md (#15).
// Captions are plain text: the component sets the italics. A caption never ends with a period.
// Titles and stories: the owner's own account (2026-12-22, #94), tidied up; drafts until the owner approves them.
// The two held-back photos are never listed here; the validator blocks their names.
import type { FramedPhoto, PhotoEntry } from '../src/content/types';

// In the order the prints are stacked on the rug, the top one first (owner, 2026-12-22): keep them the same.
export const photos: PhotoEntry[] = [
  {
    file: 'Ellison_ThunderhacksII_1.JPG',
    caption: 'Sineru Mahamillage (Left), Ellison Naz (Center) and Jacob McGuire (Right) after successfully winning the sponsor awards at ThunderHacks II', // owner, 2026-12-12
    title: 'Two awards before midterms',
    story: 'This one was the most unexpected. It was right before midterms, and I was coming back to my old university with a couple of acquaintances. Through all the stress and the fun, we came away with two sponsor track awards!',
    alt: 'Three people smiling with their arms around each other in a bright hall with brick walls. One holds a paper plate of food; another wears a purple ThunderHacks II T-shirt and points at the person in the middle.',
    redact: { required: true, regions: [{ kind: 'rect', x: 0.645, y: 0.74, w: 0.04, h: 0.11 }] },
  },
  {
    file: 'Ellison_ThunderhacksII_2.jpg',
    caption: 'Demoing V.A.U.L.T at ThunderHacks II, 2026',
    title: 'Showing what we built',
    story: 'Here I am presenting a feature of our project, V.A.U.L.T. It was nerve-racking, but it felt great to share something we had built.',
    alt: 'A presenter holding a microphone points at a projected dashboard that lists flagged players, with alerts such as deposits kept just under the $10,000 reporting threshold. Two people stand to the right beside a colorful banner.',
    redact: {
      required: true,
      regions: [{ kind: 'polygon', points: [[0, 0.07], [0.47, 0.108], [0.47, 0.192], [0, 0.158]] }],
    },
  },
  {
    file: 'Ellison_OnThe_Beach.jpeg',
    caption: 'At White Beach, Boracay Island, Philippines (Summer 2026)',
    title: 'A great find in Boracay',
    story: 'Summer 2026, on the beach in Boracay with my family. My little brother and I came across a huge stick lying in the sand. We agreed it made us look cool, so we took a couple of pictures with it.',
    alt: 'Ellison smiling on a sandy beach, both hands resting on a bamboo stick, with shallow waves and a cloudy sky behind.',
    redact: { required: false, regions: [] },
  },
  {
    file: 'Ellison_ResearchAssistant_1.jpg',
    caption: 'With Dr. Ping Luo (Left), Dr. Sheng Huang (Middle, visiting Algoma) and Ellison Naz (Right)', // "Naz" added (owner, 2026-12-12)
    title: 'Meeting a visiting professor',
    story: 'Here I am with my professor, on the left, and a visiting professor, in the middle. We talked briefly about our bioinformatics work, and I had the chance to meet someone who had studied in similar fields.',
    alt: 'Three people standing together in a seminar room in front of a screen showing a research slide: Dr. Ping Luo on the left, Dr. Sheng Huang in the middle and Ellison on the right.',
    redact: { required: false, regions: [] },
  },
  {
    file: 'Ellison_Bramhacks_2025.JPG',
    caption: 'Frank Zombre (Left), Ellison Naz (Center) and Thanesh (Right), attending Bram-Hacks 2025, Day 1', // owner, 2026-12-12
    title: 'My first hackathon',
    story: 'This was my first hackathon, with my high school friends. We were new to all of it and had plenty of fun along the way. It taught me a lot about working as a team and building a project in a short amount of time.',
    alt: "A photo-booth print from Bram-Hacks 2025: three people holding takeout food containers, one giving a thumbs-up, inside a frame with the Bram-Hacks 2025 logo and the event sponsors' logos.",
    redact: { required: false, regions: [] },
  },
];

// The allowlist the photo build reads (ASSETS.md, Photo pipeline).
export const photoAllowlist = [
  'Ellison_ThunderhacksII_1.JPG',
  'Ellison_ThunderhacksII_2.jpg',
  'Ellison_OnThe_Beach.jpeg',
  'Ellison_ResearchAssistant_1.jpg',
  'Ellison_Bramhacks_2025.JPG',
] as const;

// The framed photo on the right wall (owner, 2026-12-23, #125): whole, never cropped (the owner's decision: a public
// event). The plaque is the owner's approved wording, word for word. It is not one of the five prints. Nobody in it is
// named, and the alt text describes the scene only.
export const framedPhoto: FramedPhoto = {
  file: 'thunderhacks-win.jpg',
  id: 'retainiq-win',
  alt: 'Seven people lined up in a hall with brick walls and arched windows. The ones in the middle hold up a giant cheque for 200 dollars, and the screen behind them reads Gold Challenge, Digital Move IT & Telecom, Winner. The backs of two people in the crowd are in front.',
  plaque: 'Where it all began: RetainIQ, the hackathon project that became Runonrise. We were figuring it out as we went, and it led to so many unforgettable moments!',
};
