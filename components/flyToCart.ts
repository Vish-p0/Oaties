"use client";
import { lerp, reduced } from "./motion";

/** The cookie jumps from where it was drawn into the cart button, then `done` runs. */
export function flyToCart(src: string, a: DOMRect, done: () => void) {
  const to = document.getElementById("cartbtn");
  if (!to || reduced()) return done();
  const b = to.getBoundingClientRect(), s = Math.min(a.width, 260), c = new Image();
  c.src = src; c.alt = ""; c.className = "fly"; c.style.width = s + "px"; document.body.append(c);
  const x0 = a.left + a.width / 2 - s / 2, y0 = a.top + a.height / 2 - s / 2, x1 = b.left + b.width / 2 - s / 2, y1 = b.top + b.height / 2 - s / 2;
  const frames = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return { transform: `translate(${lerp(x0, x1, t)}px,${lerp(y0, y1, t * t) - Math.sin(t * Math.PI) * 90}px) rotate(${t * 300}deg) scale(${lerp(1, 0.12, t)})` }; });
  c.animate(frames, { duration: 750, easing: "cubic-bezier(.45,0,.7,1)" }).onfinish = () => { c.remove(); done(); };
}
