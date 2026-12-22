import { useEffect, useState } from 'react';
import { Settings, CircleHelp } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { usePane } from '../app/pane.jsx';
import { OnWall } from '../app/Wall.jsx';

// ============================================================================
// TAB HEADER: no flat bar. At the top of a tab the title is painted on the wall,
// with its little moving glyph; scroll down and it collapses into a pill
// of the same glass as the tab bar, over a soft blur that fades out.
// ============================================================================
function HeaderAction({ action, small, hidden = false }) {
  const Icon = action.icon;
  return (
    <button
      onClick={(e) => {
        triggerHaptic(6);
        action.onClick(e);
      }}
      aria-label={action.label}
      tabIndex={hidden ? -1 : 0}
      className={`forge-head-btn ${action.primary ? 'primary glass tint' : 'glass'} ${small ? 'small' : ''} ${action.text && !small ? 'with-text' : ''} forge-tap`}
    >
      {Icon && <Icon className={small ? 'w-[18px] h-[18px]' : 'w-5 h-5'} strokeWidth={action.primary ? 2.6 : 2.1} />}
      {action.text && !small && <span>{action.text}</span>}
      {action.fresh && <i className="head-dot" aria-label="Something new" />}
      {action.badge ? <span className="forge-head-badge">{action.badge}</span> : null}
    </button>
  );
}

export function TabHeader({ title, icon: Icon, fx = 'none', eyebrow, actions = [], synced = null, compactExtra = null, onSettings = null, onHelp = null, aside = null }) {
  // Settings lives in the same spot on every tab (and in the collapsed bar); a tab can add "how it works" next to it
  const gear = onSettings ? { icon: Settings, label: 'Settings', onClick: onSettings } : null;
  const help = onHelp ? { icon: CircleHelp, label: 'How it works', onClick: onHelp } : null;
  const compactActions = [...actions, ...(help ? [help] : []), ...(gear ? [gear] : [])];
  const [compact, setCompact] = useState(false);
  const pane = usePane();

  useEffect(() => {
    const el = pane.scroller();
    if (!el) return undefined;
    const onScroll = () => setCompact(el.scrollTop > 74);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [pane]);

  // The paint goes inside what moves. The other way round, the browser redraws the page for every frame of it.
  const glyph = (painted) => {
    const pic = Icon ? <Icon className="w-full h-full" strokeWidth={2.3} /> : null;
    return (
      <span className={`forge-head-glyph-icon forge-glyph-${fx}`} aria-hidden="true">
        {painted ? <OnWall className="block w-full h-full">{pic}</OnWall> : pic}
      </span>
    );
  };

  return (
    <>
      {/* Collapsed state: floating pill + fading blur, only once you've scrolled */}
      <div className={`forge-topbar ${compact ? 'on' : ''}`} aria-hidden={!compact}>
        <div className="forge-topbar-fade" style={{ height: 'calc(env(safe-area-inset-top, 0px) + 74px)' }} />
        <div className="forge-topbar-row" style={{ top: 'max(calc(env(safe-area-inset-top, 0px) + 6px), 10px)' }}>
          <button
            className="forge-topbar-pill glass forge-tap"
            tabIndex={compact ? 0 : -1}
            onClick={() => {
              triggerHaptic(6);
              pane.scroller()?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={`${title}, back to top`}
          >
            <span className="forge-topbar-glyph">{glyph(false)}</span>
            <span className="text-[16px] font-extrabold tracking-tight">{title}</span>
            {compactExtra && <span className="forge-topbar-extra">{compactExtra}</span>}
          </button>
          {compactActions.length > 0 && (
            <div className="forge-topbar-actions">
              {compactActions.map((a) => (
                <HeaderAction key={a.label} action={a} small hidden={!compact} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Big title */}
      <header className="forge-head px-4" style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 14px), 20px)' }}>
        {(eyebrow || gear || help) && (
          <div className="forge-head-top">
            <OnWall as="p" className="forge-head-eyebrow">{eyebrow}</OnWall>
            {(help || gear) && (
              <div className="forge-head-tools">
                {help && (
                  <button
                    onClick={(e) => {
                      triggerHaptic(6);
                      help.onClick(e);
                    }}
                    aria-label={help.label}
                    className="forge-head-gear glass forge-tap"
                  >
                    <CircleHelp className="w-[18px] h-[18px]" strokeWidth={2.1} />
                  </button>
                )}
                {gear && (
                  <button
                    onClick={() => {
                      triggerHaptic(6);
                      gear.onClick();
                    }}
                    aria-label="Settings"
                    className="forge-head-gear glass forge-tap"
                  >
                    <Settings className="w-[18px] h-[18px]" strokeWidth={2.1} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="forge-head-title">
              <span className="forge-head-glyph">
                {glyph(true)}
              </span>
              <OnWall className="forge-head-word" aria-label={title}>
                {title.split('').map((ch, i) => (
                  <span key={i} aria-hidden="true" style={{ animationDelay: `${60 + i * 34}ms` }}>
                    {ch === ' ' ? ' ' : ch}
                  </span>
                ))}
              </OnWall>
            {synced !== null && (
              <span
                className={`forge-head-sync ${synced ? 'on' : ''}`}
                title={synced ? 'Synced live' : 'Saved on this phone'}
                aria-label={synced ? 'Synced live' : 'Saved on this phone'}
              />
            )}
            </h1>
          </div>
          {(actions.length > 0 || aside) && (
            <div className="flex items-center gap-2 flex-shrink-0">
              {aside}
              {actions.map((a) => (
                <HeaderAction key={a.label} action={a} />
              ))}
            </div>
          )}
        </div>
      </header>
    </>
  );
}
