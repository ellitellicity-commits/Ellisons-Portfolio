# Content notes (owner-approved copy)

Copy the owner has written or approved during Stage 1. It is used **word for word**. In Stage 2, CONTENT.md takes this over as the content file all three views read (2D house, plain view, 3D room); until then this file is the source.

Rules: nothing here is rewritten, shortened, extended or "improved". Anything not on this page, in the resume or on public GitHub is not site content.

## About intro

Approved 2026-12-02 ([#5](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/5)). Use exactly:

> Hi, I'm Ellison, and welcome to my cozy little home. Come on in, take a look around, and make yourself comfortable. I love good food, meeting new people, and a great laugh, so if you've got a story or a joke, I'm all ears. I hope you enjoy your stay!

Where it appears:
- **Wall sign** in the 2D house and the 3D room: on the linen welcome note pinned under the sign (name and role are on the sign itself).
- **Plain view:** under the name, at the top of the first viewport.
- **Nameplate index** (toy box lid): at the top of the index panel, above the list of sections.

## Interests

Approved 2026-12-02 ([#4](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/4)). Exactly these five, in this order, one per sheet in the Interests paper stack on the desk. Nothing else is added: no descriptions, no extra items.

1. Soccer
2. Volleyball
3. HCI
4. UI/UX Engineering
5. Hanging out with friends

## Event photos

Selection approved 2026-12-02 ([#15](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/15)). **Captions and alt text are drafts until the owner approves them in #15**, except the Research Assistant 1 caption, which the owner wrote.

Source folder: `~/Desktop/Portfolio Pictures/` (never committed). None of these files is in the repo yet. When they are prepared, each one is stripped of all EXIF and location data, kept **uncropped** (the whole frame, including the Bram-Hacks photo-booth border), resized without upscaling, and converted to AVIF + JPEG.

| # | Source file | Orientation (as displayed) | Caption | Alt text (draft) |
|---|---|---|---|---|
| 1 | `Ellison_ThunderhacksII_1.JPG` | landscape 4:3 (2000 × 1500) | **Draft:** "ThunderHacks II, 2026." | Three people smiling with their arms around each other in a bright hall with brick walls. One holds a paper plate of food; another wears a purple ThunderHacks II T-shirt and points at the person in the middle. |
| 2 | `Ellison_ThunderhacksII_2.jpg` | landscape (1284 × 945) | **Draft:** "Demoing V.A.U.L.T at ThunderHacks II, 2026." | A presenter holding a microphone points at a projected dashboard that lists flagged players, with alerts such as deposits kept just under the $10,000 reporting threshold. Two people stand to the right beside a colorful banner. |
| 3 | `Ellison_OnThe_Beach.jpeg` | portrait 3:4 (3024 × 4032) | **Draft:** "At the beach." | Ellison smiling on a sandy beach, both hands resting on a bamboo stick, with shallow waves and a cloudy sky behind. |
| 4 | `Ellison_Bramhacks_2025.JPG` | portrait 2:3 (1200 × 1800) | **Draft:** "Bram-Hacks 2025." | A photo-booth print from Bram-Hacks 2025: three people holding takeout food containers, one giving a thumbs-up, inside a frame with the Bram-Hacks 2025 logo and the event sponsors' logos. |
| 5 | `Ellison_ResearchAssistant_1.jpg` | landscape 4:3 (4096 × 3072) | **Owner's wording:** "With Dr. Ping Luo (left), Dr. Sheng Huang (middle, visiting Algoma) and Ellison (right)." | Three people standing together in a seminar room in front of a screen showing a research slide: Dr. Ping Luo on the left, Dr. Sheng Huang in the middle and Ellison on the right. |

Where each draft comes from:
- **1 and 2:** "ThunderHacks II" from the filename and the T-shirt in photo 1; the year 2026 from the resume ("ThunderHacks II 2026"), since the filenames carry no year. In photo 2, "V.A.U.L.T" comes from the browser tab on the projected screen ("VAULT") and the dashboard content, which matches the resume's V.A.U.L.T. project (ThunderHacks II 2026). No team name is used.
- **3:** the filename only. No place or date is given, because neither is verifiable without the location data, which is stripped and never used.
- **4:** the filename and the "Bram Hacks 2025" frame. The resume spells it "Bram-Hacks 2025".
- **5:** the caption is the owner's. "GenTensor Lab" is **not** added: nothing in the photo shows it (a small "Algoma" sign is visible, and the slide carries another institution's logo).
- People are never identified from their faces. Ellison is named in the alt text only where the owner said where Ellison is (photo 5), or where Ellison is the only person in the frame and the filename names them (photo 3). For photos 1, 2 and 4, the owner can say where they are and the alt text will name them.

### Held back (never online, never in the repo or build)

- `Ellison_ThunderhacksII_Win.JPEG`
- `Ellison_ResearchAssistant_2.HEIC`

These two are listed in `.gitignore` by name pattern, and the photo build step works from an allowlist (the five files above) that fails the build if a held-back name appears. Only the owner can move a photo off this list.
