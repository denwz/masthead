import bell from "../../assets/drawings/bell.svg";
import book from "../../assets/drawings/book.svg";
import calendar from "../../assets/drawings/calendar.svg";
import cup from "../../assets/drawings/cup.svg";
import drawers from "../../assets/drawings/drawers.svg";
import flask from "../../assets/drawings/flask.svg";
import football from "../../assets/drawings/football.svg";
import globe from "../../assets/drawings/globe.svg";
import masks from "../../assets/drawings/masks.svg";
import microscope from "../../assets/drawings/microscope.svg";
import moon from "../../assets/drawings/moon.svg";
import ornament from "../../assets/drawings/ornament.svg";
import padlock from "../../assets/drawings/padlock.svg";
import parliament from "../../assets/drawings/parliament.svg";
import sailingBoat from "../../assets/drawings/sailing-boat.svg";
import sun from "../../assets/drawings/sun.svg";
import telescope from "../../assets/drawings/telescope.svg";

export const drawings = {
  bell,
  book,
  calendar,
  cup,
  drawers,
  flask,
  football,
  globe,
  masks,
  microscope,
  moon,
  ornament,
  padlock,
  parliament,
  sailingBoat,
  sun,
  telescope,
};

export type DrawingName = keyof typeof drawings;

/** The drawing of each Section of the Starter Papers (packages/core/src/StarterPapers.ts). */
const sectionDrawings = new Map<string, DrawingName>([
  ["news", "bell"],
  ["world", "globe"],
  ["technology", "microscope"],
  ["sport", "football"],
  ["culture", "masks"],
  ["governments", "parliament"],
  ["around-the-world", "sailingBoat"],
  ["space", "telescope"],
  ["science", "flask"],
  ["digital", "padlock"],
  ["arts", "book"],
  ["archives", "drawers"],
]);

/** A Section without a drawing of its own gets the plain ornament (spec 016, item 9). */
export function sectionDrawing(sectionId: string): DrawingName {
  return sectionDrawings.get(sectionId) ?? "ornament";
}
