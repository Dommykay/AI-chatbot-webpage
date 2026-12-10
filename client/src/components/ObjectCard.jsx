import '../styles/components.css';

/**
 * A museum object's picture with its name and licence credit. Full size on Welcome (with what it is and why it matters),
 * compact inside the visitor's first question when the chat started from it.
 * @param {object} props
 * @param {import('../utils/museumObjects.js').MuseumObject} props.object The object.
 * @param {boolean} [props.compact=false] Just the picture, name and credit (inside a chat bubble).
 * @returns {JSX.Element}
 */
export default function ObjectCard({ object, compact = false }) {
  const className = compact ? 'object-card object-card--compact' : 'object-card';
  return (
    <figure className={className}>
      <img
        className="object-card__image"
        src={object.image}
        alt={object.alt}
        loading="lazy"
        style={{ objectPosition: object.focus }}
      />
      <figcaption>
        <strong className="object-card__name">{object.name}</strong>
        {!compact && <span className="object-card__made">{object.made}</span>}
        {!compact && <span className="object-card__about">{object.about}</span>}
        <a className="object-card__credit" href={object.page} target="_blank" rel="noreferrer">
          {object.credit}
        </a>
      </figcaption>
    </figure>
  );
}
