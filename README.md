<p align="center">
  <img src="docs/readme/title.png" alt="Ellison's Portfolio, in oak letters: Pelari the mascot bursts through between the two words, laughing, and the letters beside it crack and splinter" width="900">
</p>

<p align="center">
  My portfolio is a house, and you're invited in.<br>
  Open the toy box, pick something up, and it tells you what I've been working on.
</p>

<p align="center">
  <a href="https://ellison-naz.vercel.app"><b>Visit the house</b></a> &nbsp;·&nbsp; <a href="https://ellison-naz.vercel.app/Ellison_Naz_Resume.pdf">Just the resume</a>
</p>

| The flat house | The 3D room |
| :---: | :---: |
| <img src="docs/readme/house-2d.webp" alt="The bedroom as a flat picture: the toy box open and its toys on the rug"> | <img src="docs/readme/house-3d.webp" alt="The same bedroom live in 3D, its toys spilled on the rug"> |
| Where everyone starts, phones too | The same room, live. Throw the toys around |

## The Blueprint

No need to search the whole house. The folder on the front door is the plan of it: pick a place and you're there.

<p align="center">
  <img src="docs/readme/blueprint.webp" alt="The Blueprint: a plan of the room from above with thirteen numbered places, and a list of what each one is" width="820">
</p>

```mermaid
%%{init: {"themeVariables": {"pie1": "#E8B27A", "pie2": "#9CBCE6", "pie3": "#B9B3F5", "pie4": "#A9C49A", "pie5": "#F2CC6B", "pieSectionTextColor": "#131C26", "pieStrokeColor": "#4A3A30", "pieOuterStrokeColor": "#4A3A30", "pieOpacity": "1"}}}%%
pie showData title Where the 13 places are
  "Toy box" : 4
  "Desk" : 3
  "Folder box" : 2
  "Walls" : 2
  "Rug" : 2
```

## What's in the room

Click an object and it comes to you.

<div align="center">

| <img src="docs/readme/object-projects.png" alt="A wooden building block" width="120"> | <img src="docs/readme/object-research.png" alt="A crocheted purple flask with a face" width="120"> | <img src="docs/readme/object-hackathons.png" alt="A game controller" width="120"> | <img src="docs/readme/object-experience.png" alt="The Runonrise folder" width="120"> |
| :---: | :---: | :---: | :---: |
| **Building blocks**<br>Projects<br><sub>One block for each project</sub> | **Flasks**<br>Research<br><sub>They wake up and tell you about it</sub> | **Controller**<br>Hackathon Projects<br><sub>Opens a game menu of every build</sub> | **Runonrise folder**<br>Experience<br><sub>Pelari runs up its sails</sub> |
| <img src="docs/readme/object-achievements.png" alt="Four trophies on a shelf" width="120"> | <img src="docs/readme/object-coursework.png" alt="A laptop covered in stickers" width="120"> | <img src="docs/readme/object-contact.png" alt="A mailbox with a smiling face" width="120"> | <img src="docs/readme/object-linkedin.png" alt="A toy train on its track" width="120"> |
| **Trophies**<br>Achievements<br><sub>Each one lifts off the shelf</sub> | **Laptop**<br>Skills<br><sub>With a little plant game to play</sub> | **Mailbox**<br>Contact<br><sub>Letty delivers your letter</sub> | **Train and bridge**<br>LinkedIn<br><sub>Asks before you ride over</sub> |

</div>

## How it was built

One Blender scene and one content file feed every view.

<p align="center">
  <img src="docs/readme/blueprint-built.webp" alt="The Blueprint's second sheet, how the house was built: modelled in Blender, the flat house, the 3D room, and what is under the floorboards" width="820">
</p>

```mermaid
flowchart LR
  B[Blender scene] -->|still pictures| H[Flat house]
  B -->|3D models| R[3D room]
  C[One content file] --> P[Plain HTML]
  P --> H
  P --> R
```

| Part | Made with |
| --- | --- |
| Art | Blender, scripted in Python |
| Site | React, TypeScript, Vite |
| 3D room | three.js, React Three Fiber, Rapier physics |
| Mailbox | A Vercel serverless function |
| Checks | Vitest, Playwright and axe on every pull request |

Every word is also plain HTML, so the site reads without JavaScript and works with a keyboard.

## Run it yourself

```bash
npm install
npm run dev
```

More detail: [design](DESIGN.md) · [architecture](ARCHITECTURE.md) · [assets](ASSETS.md) · [content](CONTENT.md)
