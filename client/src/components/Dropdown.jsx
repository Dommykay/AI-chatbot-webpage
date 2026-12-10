import { useEffect, useId, useRef, useState } from 'react';
import chevron from '../assets/chevron-down.svg';
import { reduceMotion } from '../utils/motion.js';
import '../styles/components.css';

/**
 * Temple-themed dropdown (a button that opens a list of choices), styled like the rest of Settings, which a native
 * <select> can't be. Controlled: the value lives with the caller. Works with the keyboard like a <select>:
 * arrows, Home/End, Enter or Space to choose, Escape to close.
 * @param {object} props
 * @param {string} props.label Text shown beside the dropdown.
 * @param {string} props.value The chosen option's value.
 * @param {{ value: string, label: string }[]} props.options The choices, in order.
 * @param {(value: string) => void} props.onChange Called with the chosen value.
 * @returns {JSX.Element}
 */
export default function Dropdown({ label, value, options, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  // Whether the list is still on screen, folding away, after closing.
  const [isClosing, setIsClosing] = useState(false);
  // The option the keyboard is on while the list is open (highlighted).
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const id = useId();

  const chosenIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const chosen = options[chosenIndex];
  const labelId = `${id}-label`;
  const optionId = (index) => `${id}-option-${index}`;
  const dropdownClass = `dropdown${isOpen ? ' dropdown--open' : ''}`;
  const listClass = isOpen ? 'dropdown__list' : 'dropdown__list dropdown__list--closing';

  // While open: the list takes the keyboard, and a click anywhere else closes it.
  useEffect(() => {
    if (!isOpen) return undefined;
    listRef.current.focus();
    /** Closes the list when the click lands outside the dropdown. */
    function closeOnOutsideClick(event) {
      if (!wrapperRef.current.contains(event.target)) shut();
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [isOpen]);

  /** Opens the list with the current choice highlighted. */
  function open() {
    setActiveIndex(chosenIndex);
    setIsClosing(false);
    setIsOpen(true);
  }

  /** Closes the list, letting it fold away first unless animations are off (then there'd be no animation to end). */
  function shut() {
    setIsOpen(false);
    if (!reduceMotion()) setIsClosing(true);
  }

  /** Removes the list once its closing animation has finished (the opening one ends here too, and is ignored). */
  function handleListAnimationEnd() {
    if (!isOpen) setIsClosing(false);
  }

  /** Closes the list and puts the keyboard back on the button. */
  function close() {
    shut();
    buttonRef.current.focus();
  }

  /**
   * Reports a choice and closes the list.
   * @param {number} index Which option.
   */
  function choose(index) {
    onChange(options[index].value);
    close();
  }

  /** Opens or closes the list from a click on the button. */
  function toggle() {
    if (isOpen) close();
    else open();
  }

  /**
   * Opens the list from the keyboard, like a <select>.
   * @param {KeyboardEvent} event
   */
  function handleButtonKeyDown(event) {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      open();
    }
  }

  /**
   * Moves through the open list, chooses, or closes it.
   * @param {KeyboardEvent} event
   */
  function handleListKeyDown(event) {
    const last = options.length - 1;
    const moves = {
      ArrowDown: Math.min(activeIndex + 1, last),
      ArrowUp: Math.max(activeIndex - 1, 0),
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActiveIndex(moves[event.key]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(activeIndex);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      shut();
    }
  }

  const optionItems = options.map((option, index) => {
    const optionClass = `dropdown__option${index === activeIndex ? ' dropdown__option--active' : ''}`;
    return (
      <li
        key={option.value}
        id={optionId(index)}
        role="option"
        aria-selected={index === chosenIndex}
        className={optionClass}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => choose(index)}
      >
        {option.label}
      </li>
    );
  });

  return (
    <div className={dropdownClass} ref={wrapperRef}>
      <span className="dropdown__label" id={labelId}>{label}</span>
      <div className="dropdown__control">
        <button
          type="button"
          ref={buttonRef}
          className="dropdown__button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-labelledby={`${labelId} ${id}-value`}
          onClick={toggle}
          onKeyDown={handleButtonKeyDown}
        >
          <span id={`${id}-value`}>{chosen.label}</span>
          <img className="dropdown__arrow" src={chevron} alt="" />
        </button>
        {(isOpen || isClosing) && (
          <ul
            ref={listRef}
            className={listClass}
            aria-hidden={!isOpen}
            onAnimationEnd={handleListAnimationEnd}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-activedescendant={optionId(activeIndex)}
            onKeyDown={handleListKeyDown}
          >
            {optionItems}
          </ul>
        )}
      </div>
    </div>
  );
}
