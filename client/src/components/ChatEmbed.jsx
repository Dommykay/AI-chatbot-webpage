import '../styles/components.css';

/** Audio and video may only come from Wikimedia's file server: freely licensed, stable, and no third-party tracking. */
const ALLOWED_MEDIA = 'https://upload.wikimedia.org/';
/** A Spotify track id. Only the id comes from the server; the player URL is built here, so no other page can be framed. */
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
/** Hover text for the credit link: it shows only the author's name, and it leaves the page in a new tab. */
const CREDIT_HINT = 'Who made this and its licence, on Wikimedia Commons (opens in a new tab)';

/**
 * Player under a bot reply: Wikimedia audio or video with its licence credit, or a Spotify track.
 * Shows nothing if the media isn't from an allowed source, since the data comes from the server.
 * @param {object} props
 * @param {import('../services/chatApi.js').Embed} props.embed What to play.
 * @returns {JSX.Element | null}
 */
export default function ChatEmbed({ embed }) {
  const isSpotify = embed.kind === 'spotify';
  const isVideo = embed.kind === 'video';
  const isAudio = embed.kind === 'audio';
  const isAllowed = isSpotify ? SPOTIFY_ID.test(embed.id) : String(embed.src).startsWith(ALLOWED_MEDIA);
  const spotifyUrl = `https://open.spotify.com/embed/track/${embed.id}`;
  const hasCredit = Boolean(embed.credit && embed.page);
  if (!isAllowed) return null;

  return (
    <figure className="chat-embed">
      {isSpotify && (
        <iframe
          className="chat-embed__spotify"
          src={spotifyUrl}
          title={embed.title}
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        />
      )}
      {isVideo && <video className="chat-embed__video" src={embed.src} controls preload="none" title={embed.title} />}
      {isAudio && <audio className="chat-embed__audio" src={embed.src} controls preload="none" title={embed.title} />}
      <figcaption className="chat-embed__caption">
        {embed.title}.{' '}
        {hasCredit && (
          <a href={embed.page} target="_blank" rel="noreferrer" title={CREDIT_HINT}>
            {embed.credit}
          </a>
        )}
      </figcaption>
    </figure>
  );
}
