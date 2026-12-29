// 3D pictures that exist only for the first four cookies. A cookie added from the
// admin page uses its own photo everywhere and simply isn't in "Take one apart".
export type Art = { show: [img: string, label: string][]; also: string };

export const ART: Record<string, Art> = {
  simply: {
    show: [["oat0", "Rolled oats"], ["choc0", "Dark chocolate"], ["sugar", "Brown sugar"], ["butter", "Butter"]],
    also: "Also in the bowl: flour, white sugar and Astra margarine.",
  },
  homely: {
    show: [["oat0", "Rolled oats"], ["banana", "Banana"], ["choc0", "Dark chocolate"], ["cinnamon", "Cinnamon"], ["sugar", "Brown sugar"], ["butter", "Butter"]],
    also: "Also in the bowl: flour, white sugar and Astra margarine.",
  },
  granola: {
    show: [["cranberry", "Cranberries"], ["oat0", "Rolled oats"], ["seed", "Pumpkin seeds"], ["almond", "Almonds"], ["honey", "Honey"], ["date", "Ajwa dates"], ["banana", "Banana"], ["cinnamon", "Cinnamon"], ["butter", "Butter"]],
    also: "Also in the bowl: oat flour, flax seeds, peanut butter and salt.",
  },
  sweet: {
    show: [["sugar", "Brown sugar"], ["choc0", "Dark chocolate"], ["butter", "Butter"]],
    also: "Also in the bowl: flour, white sugar and Astra margarine.",
  },
};
