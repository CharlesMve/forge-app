import { useEffect, useState } from 'react';
import { Settings, CircleHelp } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { usePane } from '../app/pane.jsx';
import { OnWall } from '../app/Wall.jsx';
import { Bend } from '../lib/glass/bend.jsx';
import { Pics } from './DayIcon.jsx';

// ============================================================================
// TAB HEADER: no flat bar. At the top of a tab the title is painted on the wall,
// with its little moving glyph; scroll down and it collapses into a pill of the
// same glass as the tab bar. Buttons that belong together share one piece of glass,
// and the main one gets a tinted piece of its own.
// ============================================================================
function HeaderAction({ action, small, hidden = false, bare = false, tool = false }) {
  const Icon = action.icon;
  return (
    <button
      onClick={(e) => {
        triggerHaptic(6);
        action.onClick(e);
      }}
      aria-label={action.label}
      tabIndex={hidden ? -1 : 0}
      className={bare ? `g-item ${tool ? 'vexel-head-gear' : ''}` : `vexel-head-btn glass cap ${action.primary ? 'primary tint' : ''} ${small ? 'small' : ''} ${action.text && !small ? 'with-text' : ''} vexel-tap`}
    >
      {!bare && !action.primary && <Bend />}
      {Icon && (
        <span className="g-mark" data-ink={bare ? '' : undefined}>
          <Icon className={small || bare ? 'w-[19px] h-[19px]' : 'w-5 h-5'} strokeWidth={action.primary ? 2.6 : 2.1} />
        </span>
      )}
      {action.text && !small && !bare && <span>{action.text}</span>}
      {action.fresh && <i className="head-dot" aria-label="Something new" />}
      {action.badge ? <span className="vexel-head-badge">{action.badge}</span> : null}
    </button>
  );
}

// a few buttons on one piece of glass
function Group({ items, hidden = false, tool = false }) {
  if (!items.length) return null;
  return (
    <div className="g-group glass cap" data-gel="">
      <Bend />
      {items.map((a) => (
        <HeaderAction key={a.label} action={a} hidden={hidden} bare tool={tool} />
      ))}
    </div>
  );
}

export function TabHeader({ title, icon: Icon, fx = 'none', eyebrow, actions = [], synced = null, compactExtra = null, onSettings = null, onHelp = null, aside = null }) {
  // Settings lives in the same spot on every tab (and in the collapsed bar); a tab can add "how it works" next to it
  const gear = onSettings ? { icon: Settings, label: 'Settings', onClick: onSettings } : null;
  const help = onHelp ? { icon: CircleHelp, label: 'How it works', onClick: onHelp } : null;
  const tools = [help, gear].filter(Boolean);
  const main = actions.filter((a) => a.primary);
  const rest = [...actions.filter((a) => !a.primary), ...tools];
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
      <span className={`vexel-head-glyph-icon vexel-glyph-${fx}`} aria-hidden="true">
        {painted ? <OnWall className="block w-full h-full">{pic}</OnWall> : pic}
      </span>
    );
  };

  return (
    <>
      {/* Collapsed state: floating pill + fading blur, only once you've scrolled */}
      <div className={`vexel-topbar ${compact ? 'on' : ''}`} aria-hidden={!compact}>
        <div className="vexel-topbar-fade" style={{ height: 'calc(env(safe-area-inset-top, 0px) * 1.3)' }} />
        <div className="vexel-topbar-row" style={{ top: 'max(calc(env(safe-area-inset-top, 0px) + 6px), 10px)' }}>
          <button
            className="vexel-topbar-pill glass cap vexel-tap"
            tabIndex={compact ? 0 : -1}
            onClick={() => {
              triggerHaptic(6);
              pane.scroller()?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={`${title}, back to top`}
          >
            <Bend />
            <span className="g-words" data-ink="">
              <span className="vexel-topbar-glyph">{glyph(false)}</span>
              <span className="text-[16px] font-extrabold tracking-tight">{title}</span>
              {compactExtra && <span className="vexel-topbar-extra"><Pics>{compactExtra}</Pics></span>}
            </span>
          </button>
          {main.length + rest.length > 0 && (
            <div className="vexel-topbar-actions">
              {main.map((a) => (
                <HeaderAction key={a.label} action={a} small hidden={!compact} />
              ))}
              <Group items={rest} hidden={!compact} />
            </div>
          )}
        </div>
      </div>

      {/* Big title */}
      <header className="vexel-head px-4" style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 14px), 20px)' }}>
        {(eyebrow || gear || help) && (
          <div className="vexel-head-top">
            <OnWall as="p" className="vexel-head-eyebrow">{eyebrow}</OnWall>
            {tools.length > 0 && (
              <div className="vexel-head-tools">
                <Group items={tools} tool />
              </div>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="vexel-head-title">
              <span className="vexel-head-glyph">
                {glyph(true)}
              </span>
              <OnWall className="vexel-head-word" aria-label={title}>
                {title.split('').map((ch, i) => (
                  <span key={i} aria-hidden="true" style={{ animationDelay: `${60 + i * 34}ms` }}>
                    {ch === ' ' ? ' ' : ch}
                  </span>
                ))}
              </OnWall>
            {synced !== null && (
              <span
                className={`vexel-head-sync ${synced ? 'on' : ''}`}
                title={synced ? 'Up to date' : 'Saved on this phone'}
                aria-label={synced ? 'Up to date' : 'Saved on this phone'}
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
