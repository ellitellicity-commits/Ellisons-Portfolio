// The blueprint in the Portfolio Forge folder on the front door (owner, 2026-12-23, #125): "an animated and interactive
// README that almost acts as a room guide". Facts: this repo (ARCHITECTURE.md). The wording is new, for the owner's OK.
import type { Blueprint } from '../src/content/types';

export const blueprint: Blueprint = {
  intro: "No need to search the whole house. This is the plan of it: pick a place and you're there.",
  // the order a visitor in a hurry would want them in
  guide: [
    { to: 'experience', where: 'The Runonrise folder, first in the folder box' },
    { to: 'projects', where: 'The building blocks, in the toy box' },
    { to: 'research', where: 'The purple flask, in the toy box' },
    { to: 'hackathons', where: 'The controller, in the toy box' },
    { to: 'achievements', where: 'The trophies, on the shelf above the desk' },
    { to: 'skills', where: 'The laptop, on the desk' },
    { to: 'education', where: 'The papers on the left of the desk' },
    { to: 'github', where: 'The folder box, by the desk' },
    { to: 'beginning', where: 'The framed photo, above the bookcase' },
    { to: 'photos', where: 'The photo prints, in the toy box' },
    { to: 'interests', where: 'The sheets in the middle of the desk' },
    { to: 'contact', where: 'The mailbox, on the corner of the rug' },
    { to: 'linkedin', where: 'The toy bridge and its train, on the rug' },
  ],
  sheet: [
    { label: 'Project', value: "Ellison's House" },
    { label: 'Type', value: 'Interactive portfolio' },
    { label: 'Drawn by', value: 'Ellison Naz' },
    { label: 'Scale', value: 'Cozy' },
    { label: 'Code', value: 'Portfolio-Forge', url: 'https://github.com/ellitellicity-commits/Portfolio-Forge' }, // (no longer in the folder box)
  ],
  built: [
    { title: 'Modelled in Blender', text: 'Everything in the room was made from scratch for this site, from the bed down to the smallest toy on the rug.' },
    { title: 'The flat house', text: 'The first room you see is made of pictures rendered in Blender, stacked in layers, with real buttons and real text laid over them.' },
    { title: 'The 3D room', text: 'The same models again, drawn live with three.js and React Three Fiber. Rapier works out the physics, so the toys can be thrown.' },
    { title: 'Under the floorboards', text: 'React, TypeScript and Vite. Every word is also plain HTML, so the site can be read without any JavaScript.' },
  ],
  pictures: [
    { id: 'lamplit', caption: 'The house by lamplight', alt: 'The room in the evening: a bed under a plaid wall, a toy box on a checked rug, a bookcase with a small TV on it, and two red lamps glowing.' },
    { id: 'daylight', caption: 'The same room in daylight', alt: 'The same room by day: blue walls, pale wood and the sun coming in at the window beside the front door.' },
    { id: 'island', caption: 'The island outside', alt: 'A path between blossoming cherry trees leads over a green hill to a small dark house with a red door.' },
  ],
};
