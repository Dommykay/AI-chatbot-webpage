/**
 * Whether animations are switched off. JS animations (el.animate, smooth scrolling) must check this;
 * CSS ones are switched off by the `reduce-motion` class that App puts on <html>.
 * @returns {boolean}
 */
export const reduceMotion = () => document.documentElement.classList.contains('reduce-motion');
