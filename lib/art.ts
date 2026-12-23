// 3D pictures that exist only for the first four cookies. A cookie added from the
// admin page uses its own photo everywhere and simply isn't in "Take one apart".
export type Art = { show: [img: string, label: string][]; also: string; bits: [img: string, left: number, top: number, width: number, depth: number][] };

export const ART: Record<string, Art> = {
  simply: {
    show: [["oat0", "Rolled oats"], ["choc0", "Dark chocolate"], ["sugar", "Brown sugar"], ["butter", "Butter"]],
    also: "Also in the bowl: flour, white sugar and Astra margarine.",
    bits: [["choc1", 72, 4, 19, 2.2], ["oat1", 31, 55, 14, 1.5], ["choc2", 82, 46, 14, 2.8]],
  },
  homely: {
    show: [["oat0", "Rolled oats"], ["banana", "Banana"], ["choc0", "Dark chocolate"], ["cinnamon", "Cinnamon"], ["sugar", "Brown sugar"], ["butter", "Butter"]],
    also: "Also in the bowl: flour, white sugar and Astra margarine.",
    bits: [["banana", 73, 2, 20, 2.2], ["cinnamon", 29, 54, 22, 1.5], ["oat2", 84, 47, 12, 2.8]],
  },
  granola: {
    show: [["cranberry", "Cranberries"], ["oat0", "Rolled oats"], ["seed", "Pumpkin seeds"], ["almond", "Almonds"], ["honey", "Honey"], ["date", "Ajwa dates"], ["banana", "Banana"], ["cinnamon", "Cinnamon"], ["butter", "Butter"]],
    also: "Also in the bowl: oat flour, flax seeds, peanut butter and salt.",
    bits: [["cranberry", 74, 3, 17, 2.2], ["seed", 31, 55, 15, 1.5], ["almond", 83, 46, 15, 2.8]],
  },
  sweet: {
    show: [["sugar", "Brown sugar"], ["choc0", "Dark chocolate"], ["butter", "Butter"]],
    also: "Also in the bowl: flour, white sugar and Astra margarine.",
    bits: [["choc0", 73, 3, 18, 2.2], ["choc1", 31, 55, 16, 1.5], ["choc2", 84, 47, 12, 2.8]],
  },
};
