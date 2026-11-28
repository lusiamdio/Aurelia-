import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';

const JOTFORM_FORM_ID = '263316359709061';
const JOTFORM_SCRIPT_SRC = `https://form.jotform.com/jsform/${JOTFORM_FORM_ID}`;
const JOTFORM_DIRECT_URL = `https://form.jotform.com/${JOTFORM_FORM_ID}`;

const JOTFORM_ALLOWED_DOMAINS = [
  'jotform.com',
  'jotform.us',
  'jotform.me',
  'jotformeu.com',
  'jotformz.com',
  'jotform.pro',
  'jotform.co'
];

function isTrustedJotformOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return JOTFORM_ALLOWED_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

interface JotformRsvpEmbedProps {
  onSubmissionCompleted?: () => void;
}

export const JotformRsvpEmbed: React.FC<JotformRsvpEmbedProps> = ({
  onSubmissionCompleted
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSubmissionRef = useRef(onSubmissionCompleted);
  onSubmissionRef.current = onSubmissionCompleted;

  const [isLoading, setIsLoading] = useState(true);
  const [hasTimedOut, setHasTimedOut] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isDisposed = false;
    container.innerHTML = '';
    setIsLoading(true);
    setHasTimedOut(false);

    const markLoaded = () => {
      if (!isDisposed) {
        setIsLoading(false);
        setHasTimedOut(false);
      }
    };

    // Detect when Jotform jsform inserts its iframe into our container
    const observer = new MutationObserver(() => {
      const iframe = container.querySelector('iframe');
      if (iframe) {
        iframe.style.width = '100%';
        iframe.style.minHeight = '520px';
        iframe.addEventListener('load', markLoaded, { once: true });
        markLoaded();
      }
    });
    observer.observe(container, { childList: true, subtree: true });

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedJotformOrigin(event.origin)) return;

      let payload: any = event.data;
      if (typeof payload === 'string') {
        if (payload.startsWith('setHeight:')) {
          markLoaded();
          return;
        }
        if (payload.trim().startsWith('{')) {
          try {
            payload = JSON.parse(payload);
          } catch {
            return;
          }
        } else {
          return;
        }
      }

      if (payload && typeof payload === 'object' && payload.action === 'submission-completed') {
        onSubmissionRef.current?.();
      }
    };

    window.addEventListener('message', handleMessage);

    // Inject official Jotform embed script tag inside the RSVP container
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = JOTFORM_SCRIPT_SRC;
    script.async = true;
    script.onerror = () => {
      if (!isDisposed) {
        setIsLoading(false);
        setHasTimedOut(true);
      }
    };
    container.appendChild(script);

    const loadTimeout = setTimeout(() => {
      if (!isDisposed && !container.querySelector('iframe')) {
        setIsLoading(false);
        setHasTimedOut(true);
      }
    }, 9000);

    return () => {
      isDisposed = true;
      clearTimeout(loadTimeout);
      observer.disconnect();
      window.removeEventListener('message', handleMessage);
      container.innerHTML = '';
    };
  }, []);

  return (
    <div className="w-full relative">
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-[#5A554E]">
          <Loader2 className="w-5 h-5 text-[#8C6D45] animate-spin" />
          <span>Loading Wedding RSVP Form...</span>
        </div>
      )}

      {hasTimedOut && (
        <div className="p-5 bg-[#FAF7F0] rounded-xl text-center space-y-3 text-xs text-[#5A554E]">
          <p>
            If your browser privacy settings block embedded forms, open the official RSVP form directly below:
          </p>
          <a
            href={JOTFORM_DIRECT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#292722] hover:bg-[#8C6D45] text-white text-xs font-semibold uppercase tracking-wider rounded-full transition-colors min-h-[44px]"
          >
            <span>Open Wedding RSVP Form</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      <div
        ref={containerRef}
        className="w-full min-h-[540px] rounded-xl overflow-hidden bg-white"
      />
    </div>
  );
};
