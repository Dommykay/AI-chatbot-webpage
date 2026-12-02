import './components.css';

/** Media may only come from Wikimedia's file server: freely licensed, stable, and no third-party tracking. */
const ALLOWED_MEDIA = 'https://upload.wikimedia.org/';

/**
 * Audio or video player under a bot reply, with its title and licence credit.
 * Shows nothing if the media isn't from an allowed host, since the data comes from the server.
 * @param {object} props
 * @param {import('../chatApi.js').Embed} props.embed What to play.
 * @returns {JSX.Element | null}
 */
export default function ChatEmbed({ embed }) {
  const isAllowed = embed.src.startsWith(ALLOWED_MEDIA);
  const isVideo = embed.kind === 'video';
  if (!isAllowed) return null;

  return (
    <figure className="chat-embed">
      {isVideo && <video className="chat-embed__video" src={embed.src} controls preload="none" title={embed.title} />}
      {!isVideo && <audio className="chat-embed__audio" src={embed.src} controls preload="none" title={embed.title} />}
      <figcaption className="chat-embed__caption">
        {embed.title}.{' '}
        <a href={embed.page} target="_blank" rel="noreferrer">
          {embed.credit}
        </a>
      </figcaption>
    </figure>
  );
}
