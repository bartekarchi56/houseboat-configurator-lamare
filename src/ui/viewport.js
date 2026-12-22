/* Which layout the panel uses. Keep in step with the media queries at the end of styles/app.css.
     sheet    bottom sheet: phones held upright, tablets held upright, narrow windows
     compact  slim side panel that scrolls as a whole: phones on their side
     (else)   side panel: computers, tablets on their side */
export const SHEET = matchMedia('(max-width: 1100px) and (orientation: portrait), (max-width: 820px) and (min-height: 501px)');
export const COMPACT = matchMedia('(orientation: landscape) and (max-height: 500px)');
export const TOUCH = matchMedia('(pointer: coarse)');
