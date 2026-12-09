/** @file Media under a reply: only Wikimedia files and real Spotify track ids play, with the licence credit kept. */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ChatEmbed from './ChatEmbed.jsx';

const WIKIMEDIA = 'https://upload.wikimedia.org/wikipedia/commons/b/b6/song.ogg';

describe('ChatEmbed', () => {
  it('plays Wikimedia audio with its title and a credit link', () => {
    const { container } = render(
      <ChatEmbed embed={{ kind: 'audio', src: WIKIMEDIA, title: 'A song', credit: 'Someone, CC BY-SA', page: 'https://commons.wikimedia.org/wiki/File:song.ogg' }} />,
    );
    expect(container.querySelector('audio').getAttribute('src')).toBe(WIKIMEDIA);
    expect(screen.getByText(/A song/)).toBeTruthy();
    const credit = screen.getByRole('link', { name: 'Someone, CC BY-SA' });
    expect(credit.getAttribute('href')).toBe('https://commons.wikimedia.org/wiki/File:song.ogg');
    expect(credit.getAttribute('rel')).toBe('noreferrer');
  });

  it('plays Wikimedia video', () => {
    const { container } = render(<ChatEmbed embed={{ kind: 'video', src: WIKIMEDIA, title: 'A film' }} />);
    expect(container.querySelector('video')).toBeTruthy();
  });

  it('shows nothing for media from anywhere else', () => {
    const { container } = render(<ChatEmbed embed={{ kind: 'video', src: 'https://evil.example/x.mp4', title: 'x' }} />);
    expect(container.innerHTML).toBe('');
  });

  it('builds the Spotify player address from a track id only', () => {
    const { container } = render(<ChatEmbed embed={{ kind: 'spotify', id: '2mpdTbHtsUTbunJ62itq2E', title: 'A track' }} />);
    expect(container.querySelector('iframe').getAttribute('src')).toBe('https://open.spotify.com/embed/track/2mpdTbHtsUTbunJ62itq2E');
  });

  it('shows nothing for a Spotify "id" that is not one', () => {
    const { container } = render(<ChatEmbed embed={{ kind: 'spotify', id: '../../evil', title: 'x' }} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows nothing for an unknown kind', () => {
    const { container } = render(<ChatEmbed embed={{ kind: 'gif', src: WIKIMEDIA, title: 'x' }} />);
    expect(container.querySelector('audio, video, iframe')).toBeNull();
  });
});
