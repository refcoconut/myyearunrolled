// Share links for social networks: each opens the network's own "new post" screen with the
// text and link filled in (on a phone, in the network's app when it is installed). Networks
// take only text and a link this way; an image has to go through the device's share sheet,
// the clipboard or a download (see ShareSheet).

export type NetworkId = 'x' | 'whatsapp' | 'telegram' | 'facebook' | 'threads' | 'bluesky' | 'reddit' | 'email';

export const NETWORKS: NetworkId[] = ['x', 'whatsapp', 'telegram', 'facebook', 'threads', 'bluesky', 'reddit', 'email'];

/** Networks whose composer on a computer takes a pasted image (Ctrl+V). */
export const TAKES_PASTED_IMAGE = new Set<NetworkId>(['x', 'whatsapp', 'telegram', 'threads', 'bluesky']);

export interface ShareMessage {
  text: string;
  url: string;
  /** A subject line, for email and Reddit. */
  subject: string;
}

const q = encodeURIComponent;

export function shareUrl(network: NetworkId, { text, url, subject }: ShareMessage): string {
  const withLink = `${text} ${url}`;
  switch (network) {
    case 'x':
      return `https://x.com/intent/tweet?text=${q(text)}&url=${q(url)}`;
    case 'whatsapp':
      return `https://wa.me/?text=${q(withLink)}`;
    case 'telegram':
      return `https://t.me/share/url?url=${q(url)}&text=${q(text)}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${q(url)}`;
    case 'threads':
      return `https://www.threads.com/intent/post?text=${q(text)}&url=${q(url)}`;
    case 'bluesky':
      return `https://bsky.app/intent/compose?text=${q(withLink)}`;
    case 'reddit':
      return `https://www.reddit.com/submit?url=${q(url)}&title=${q(subject)}`;
    case 'email':
      return `mailto:?subject=${q(subject)}&body=${q(`${text}\n\n${url}`)}`;
  }
}
