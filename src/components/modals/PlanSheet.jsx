// ============================================================================
// PLANS: every plan you've got (up to five), your goals, and making a new one:
// built from your goals, ready-made, or day by day. Tap a plan to look inside,
// put it on the wheel, rename it, send it or delete it.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Dices, Pencil, Plus, RefreshCw, Send, Trash2, X } from 'lucide-react';
import { Sheet } from '../Sheet.jsx';
import { Haptic } from '../Haptic.jsx';
import { AutoHeight } from '../AutoHeight.jsx';
import { StarterPlans } from '../StarterPlans.jsx';
import { DayIcon } from '../DayIcon.jsx';
import { FaceIcon } from '../FaceIcon.jsx';
import { GoalLine, GoalPicker, PlanSetup } from '../plans/Goals.jsx';
import { PlanDays } from '../plans/PlanDays.jsx';
import { PlanPics } from '../workouts/PlanRoll.jsx';
import { plantPlan } from '../../lib/starterPlans.js';
import { makePlan, plantDays, PLAN_DAYS } from '../../lib/planMaker.js';
import { MAX_PLANS, plansOf } from '../../lib/plans.js';
import { GOAL_BY_ID, goalsText, planTitle, sameGoals, tidyGoals, weightGoalOf } from '../../lib/goals.js';
import { squadTitle } from '../../lib/squads.js';
import { triggerHaptic } from '../../lib/feedback.js';
import '../../styles/plans.css';

const TITLES = { home: 'Plans', new: 'New plan', goals: 'Your goals', setup: 'A few quick ones', look: 'Your new plan', offer: 'Goals saved', ready: 'Ready-made', own: 'Build your own' };
const nearDays = (n) => PLAN_DAYS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));

export function PlanSheet({ profile, metaOf, plans, shares, goal, weighNow = null, onGoals, onNewDay, onClose, startOn = null, sendTo = null }) {
  const mine = useMemo(() => plansOf(profile), [profile.plans, profile.planId, profile.routines]); // eslint-disable-line react-hooks/exhaustive-deps
  const asking = startOn === 'ask'; // (somebody who's had Vexel since before there were goals: asked once)
  const [stack, setStack] = useState(() => asking ? ['goals'] : (startOn && startOn !== 'home' ? (startOn === 'new' && !mine.length ? ['new'] : startOn === 'shared' ? ['home'] : startOn === 'pick' ? ['pick'] : ['home', startOn]) : ['home']));
  const { look } = shares;
  useEffect(() => look(), [look]);
  // a lift only the sender has is known by what they called it
  const theirs = (g) => (x) => g.customs.find((e) => e.id === x) || metaOf(x);
  const write = (what) => {
    setLetter(what);
    setTo(sendTo && shares.people.some((p) => p.uid === sendTo) ? [sendTo] : shares.people.length === 1 ? [shares.people[0].uid] : []);
    go('send');
  };
  const [dir, setDir] = useState(1);
  const page = stack[stack.length - 1];
  const [id, setId] = useState(null); // the plan that's open
  const [draft, setDraft] = useState(() => profile.goals || { list: [], gear: ['gym'], level: 1 });
  const [days, setDays] = useState(() => nearDays(goal));
  const [target, setTarget] = useState(() => Number(profile.goalWeight) || 0);
  const [turn, setTurn] = useState(0);
  const [name, setName] = useState('');
  const [naming, setNaming] = useState(false);
  const [sure, setSure] = useState(false);
  const [letter, setLetter] = useState(null); // what's being sent: { kind, name, days, made }
  const [to, setTo] = useState([]); // ...and who to
  const [gift, setGift] = useState(null); // one that was sent to you, open
  const [into, setInto] = useState(null); // the plan a day somebody sent is going in
  const making = useRef(false); // the goals page is on the way to a plan (or just changing your goals)

  const open = mine.find((p) => p.id === id);
  const full = mine.length >= MAX_PLANS;
  const made = useMemo(() => (page === 'look' ? plantDays(makePlan({ goals: draft, days, turn }), 1) : null), [page, draft, days, turn]);

  const go = (to) => {
    triggerHaptic(6);
    setDir(1);
    setSure(false);
    setNaming(false);
    setStack((s) => [...s, to]);
  };
  const back = () => {
    triggerHaptic(6);
    setDir(-1);
    setSure(false);
    setNaming(false);
    setStack((s) => s.slice(0, -1));
  };
  const saveGoals = () => onGoals(tidyGoals(draft), weightGoalOf(draft) && target ? target : null);

  return (
    <Sheet onClose={onClose} label="Plans" z={sendTo ? 58 : 50} className="flex flex-col pt-6 overflow-hidden">
      {(close) => {
        const use = (plan) => {
          if (plans.add(plan)) close();
        };
        return (
          <>
            <div className="px-5 flex items-center gap-1">
              {stack.length > 1 && (
                <button onClick={back} className="min-w-[44px] min-h-[44px] -ml-3 flex items-center justify-center text-zinc-300 vexel-tap vexel-pop-in" aria-label="Back">
                  <ChevronLeft className="w-6 h-6" strokeWidth={2.4} />
                </button>
              )}
              <h3 key={page} className="flex-1 min-w-0 truncate font-extrabold text-[21px] tracking-tight vexel-fade">
                {page === 'one' ? open?.title : page === 'send' ? `Send ${letter?.name}` : page === 'gift' ? gift?.name : page === 'pick' ? `Send ${String(shares.people.find((p) => p.uid === sendTo)?.name || 'them').split(' ')[0]} a plan` : asking && page === 'goals' ? 'What are you going for?' : TITLES[page]}
              </h3>
              <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <AutoHeight on={page} max="calc(92dvh - 170px)">
              <div key={page} className={`px-5 pt-1.5 pb-1 ${dir > 0 ? 'step-in-r' : 'step-in-l'}`}>
                {page === 'home' && (
                  <div className="space-y-5">
                    <section>
                      <p className="gp-ask">Your goals</p>
                      <button
                        className="way vexel-tap"
                        onClick={() => {
                          making.current = false;
                          go('goals');
                        }}
                      >
                        {profile.goals ? <GoalLine list={profile.goals.list} className="flex-1" /> : <b className="flex-1 pl-1.5">Pick your goals</b>}
                        <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                      </button>
                    </section>
                    {shares.inbox.length > 0 && (
                      <section>
                        <p className="gp-ask">Shared to you</p>
                        <div className="space-y-2">
                          {shares.inbox.map((s) => (
                            <button
                              key={s.id}
                              className="way vexel-tap"
                              onClick={() => {
                                setGift(s);
                                setInto(profile.planId || null);
                                go('gift');
                              }}
                            >
                              <FaceIcon uid={s.fromUid} name={s.from} color={s.avatarColor || 'bg-blue-500 text-white'} className="w-11 h-11 text-[14px] flex-shrink-0" />
                              <span className="flex-1 min-w-0">
                                <b className="truncate">{s.name}</b>
                                <span>{s.kind === 'plan' ? `A plan from ${s.from}${/-day split$/.test(s.name) ? '' : `, ${s.days.length} day${s.days.length === 1 ? '' : 's'}`}` : `A day from ${s.from}`}</span>
                              </span>
                              <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                    {mine.length > 0 && (
                      <section>
                        <p className="gp-ask">
                          Your plans <i>{mine.length} of {MAX_PLANS}</i>
                        </p>
                        <div className="space-y-2">
                          {mine.map((p) => (
                            <button
                              key={p.id}
                              className={`way vexel-tap ${p.on ? 'on' : ''}`}
                              onClick={() => {
                                setId(p.id);
                                go('one');
                              }}
                            >
                              <span className="flex-1 min-w-0 pl-1.5">
                                <b className="truncate">{p.title}</b>
                                {p.days.length ? <PlanPics days={p.days} metaOf={metaOf} /> : <span>No days yet</span>}
                              </span>
                              <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )}

                {/* (from somebody's page: which one do they get?) */}
                {page === 'pick' && (
                  <div className="space-y-2">
                    {mine.filter((p) => p.days.length).map((p) => (
                      <button key={p.id} className="way vexel-tap" onClick={() => write({ kind: 'plan', name: p.title, days: p.days, made: p.made || null })}>
                        <span className="flex-1 min-w-0 pl-1.5">
                          <b className="truncate">{p.title}</b>
                          <PlanPics days={p.days} metaOf={metaOf} />
                        </span>
                        <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                      </button>
                    ))}
                    {!mine.some((p) => p.days.length) && (
                      <button className="way vexel-tap" onClick={() => go('new')}>
                        <b className="flex-1 pl-1.5">Make a plan first</b>
                        <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                      </button>
                    )}
                  </div>
                )}

                {page === 'new' && (
                  <div className="space-y-2.5">
                    <button
                      className="pl-main vexel-tap"
                      onClick={() => {
                        making.current = true;
                        go(profile.goals ? 'setup' : 'goals');
                      }}
                    >
                      <span className="pl-pics" aria-hidden="true">
                        {(profile.goals?.list.map((g) => g.id) || ['muscle', 'fast', 'calis']).map((g) => (
                          <DayIcon key={g} emoji={GOAL_BY_ID[g].emoji} size={36} />
                        ))}
                      </span>
                      <b>Made for your goals</b>
                      <span>{profile.goals ? goalsText(profile.goals) : 'Say what you’re after and get a week built for it.'}</span>
                      <em>Recommended</em>
                    </button>
                    {[
                      ['ready', '🗓️', 'Ready-made', 'Three to choose from'],
                      ['own', '✏️', 'Build your own', 'Day by day, your way'],
                    ].map(([to, pic, title, line]) => (
                      <button key={to} onClick={() => go(to)} className="way vexel-tap">
                        <span className="way-ic">
                          <DayIcon emoji={pic} size={30} />
                        </span>
                        <span className="flex-1 min-w-0">
                          <b>{title}</b>
                          <span>{line}</span>
                        </span>
                        <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {page === 'goals' && <GoalPicker list={draft.list} onChange={(list) => setDraft((d) => ({ ...d, list }))} />}

                {page === 'setup' && (
                  <>
                    {making.current && profile.goals && (
                      <button className="way vexel-tap mb-5" onClick={() => go('goals')}>
                        <GoalLine list={draft.list} className="flex-1" />
                        <span className="gp-change">Change</span>
                      </button>
                    )}
                    <PlanSetup
                      goals={draft}
                      onChange={setDraft}
                      days={days}
                      onDays={making.current ? setDays : null}
                      weight={{ value: target, now: weighNow, unit: profile.unit, onChange: setTarget }}
                    />
                  </>
                )}

                {page === 'offer' && (
                  <div className="space-y-4">
                    <GoalLine list={draft.list} />
                    <p className="text-[15.5px] leading-snug text-zinc-400">Want a week built for them? Your days stay right where they are, as a plan of their own.</p>
                  </div>
                )}

                {page === 'look' && made && <PlanDays days={made} metaOf={metaOf} turn={turn} />}

                {page === 'ready' && <StarterPlans goal={goal} onPick={(p) => use({ name: p.name, kind: 'ready', days: plantPlan(p) })} />}

                {page === 'own' && (
                  <div>
                    <p className="gp-ask">What’s it called?</p>
                    <input value={name} onChange={(e) => setName(e.target.value.slice(0, 28))} placeholder="Summer plan" aria-label="Name of the plan" enterKeyHint="done" className="w-full field px-4 py-3.5 text-lg font-semibold outline-none accent-focus" />
                  </div>
                )}

                {page === 'send' && letter && (
                  <div className="space-y-2">
                    {shares.people.map((p) => {
                      const on = to.includes(p.uid);
                      return (
                        <button
                          key={p.uid}
                          aria-pressed={on}
                          className={`way pl-who vexel-tap ${on ? 'on' : ''}`}
                          onClick={() => {
                            triggerHaptic(6);
                            setTo(on ? to.filter((x) => x !== p.uid) : [...to, p.uid]);
                          }}
                        >
                          <FaceIcon uid={p.uid} name={p.name} color={p.avatarColor || 'bg-blue-500 text-white'} className="w-10 h-10 text-[13px] flex-shrink-0" />
                          <span className="flex-1 min-w-0">
                            <b className="truncate">{p.name}</b>
                            {profile.squads.length > 1 && <span>{squadTitle(profile.squads.find((s) => s.code === p.squad))}</span>}
                          </span>
                          <i className={`goal-check ${on ? 'on' : ''}`} aria-hidden="true">{on && <Check className="w-4 h-4" strokeWidth={3} />}</i>
                        </button>
                      );
                    })}
                  </div>
                )}

                {page === 'gift' && gift && (
                  <div className="space-y-4">
                    <p className="pl-about">From {gift.from}</p>
                    <PlanDays days={gift.days} metaOf={theirs(gift)} />
                    {gift.kind === 'day' && mine.length > 0 && (
                      <div>
                        <p className="gp-ask">Which plan does it go in?</p>
                        <div className="gp-chips">
                          {mine.map((p) => (
                            <button key={p.id} aria-pressed={into === p.id} onClick={() => { triggerHaptic(6); setInto(p.id); }} className={`gp-chip ${into === p.id ? 'on' : ''}`}>
                              {p.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {gift.kind === 'plan' && full && <p className="gp-note !mt-0">You have five plans, and that’s the most. Delete one to make room.</p>}
                  </div>
                )}

                {page === 'one' && open && (
                  <div className="space-y-4">
                    {naming && (
                      <input
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value.slice(0, 28))}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        onBlur={() => {
                          plans.rename(open.id, name);
                          setNaming(false);
                        }}
                        placeholder={open.title}
                        aria-label="Name of the plan"
                        enterKeyHint="done"
                        className="w-full field px-4 py-3 text-lg font-semibold outline-none accent-focus"
                      />
                    )}
                    {(open.made || open.from) && !naming && (
                      <p className="pl-about">{open.from ? `From ${open.from}` : <GoalLine list={open.made.goals} size={20} />}</p>
                    )}
                    {open.made && profile.goals && !sameGoals({ list: open.made.goals }, profile.goals) && (
                      <button
                        className="way vexel-tap"
                        onClick={() => {
                          plans.remake(open.id, profile.goals);
                          back();
                        }}
                      >
                        <span className="way-ic">
                          <RefreshCw strokeWidth={2.2} />
                        </span>
                        <span className="flex-1 min-w-0">
                          <b>Make it over</b>
                          <span>Your goals changed since this was made</span>
                        </span>
                      </button>
                    )}
                    {open.days.length ? (
                      <PlanDays
                        days={open.days}
                        metaOf={metaOf}
                        side={
                          shares.people.length
                            ? (d) => (
                                <button className="pl-send" onClick={() => write({ kind: 'day', name: d.name, days: [d] })} aria-label={`Send ${d.name} to somebody`}>
                                  <Send />
                                </button>
                              )
                            : null
                        }
                      />
                    ) : <p className="gp-note !mt-0">Nothing in it yet. Put it on the wheel and add a day.</p>}
                    <div className="pl-tools">
                      {shares.people.length > 0 && open.days.length > 0 && (
                        <button onClick={() => write({ kind: 'plan', name: open.title, days: open.days, made: open.made || null })}>
                          <Send /> Send
                        </button>
                      )}
                      <button
                        onClick={() => {
                          triggerHaptic(6);
                          setName(open.name);
                          setNaming(true);
                        }}
                      >
                        <Pencil /> Rename
                      </button>
                      <button
                        className={sure ? 'bad' : ''}
                        onClick={() => {
                          triggerHaptic(10);
                          if (!sure) {
                            setSure(true);
                            return;
                          }
                          plans.remove(open.id);
                          back();
                        }}
                      >
                        <Trash2 /> {sure ? 'Sure?' : 'Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </AutoHeight>

            <div key={`f-${page}`} className="px-5 pt-3 vexel-fade">
              {page === 'home' && (
                <button onClick={() => go('new')} disabled={full} className="press w-full min-h-[54px] font-extrabold text-[16.5px] flex items-center justify-center gap-2">
                  <Plus className="w-5 h-5" strokeWidth={2.8} /> {full ? 'Five is the most. Delete one first' : 'New plan'}
                </button>
              )}
              {page === 'goals' && (
                <button
                  disabled={!draft.list.length}
                  onClick={() => {
                    if (stack[stack.length - 2] === 'setup') return back();
                    return go('setup');
                  }}
                  className="press w-full min-h-[54px] font-extrabold text-[16.5px]"
                >
                  Next
                </button>
              )}
              {page === 'setup' && (
                <button
                  onClick={() => {
                    saveGoals();
                    if (making.current) {
                      setTurn(0);
                      go('look');
                    } else if (asking && !full) go('offer');
                    else {
                      triggerHaptic([10, 30, 10]);
                      setDir(-1);
                      // (the plan on the wheel was made for other ones: that's the first thing you'd want to know)
                      const stale = mine.find((p) => p.on && p.made && !sameGoals({ list: p.made.goals }, draft));
                      if (stale) setId(stale.id);
                      setStack(stale ? ['home', 'one'] : ['home']);
                    }
                  }}
                  className="press relative w-full min-h-[54px] font-extrabold text-[16.5px]"
                >
                  {making.current ? 'Make my plan' : 'Save goals'}
                  <Haptic />
                </button>
              )}
              {page === 'offer' && (
                <div className="flex gap-2.5">
                  <button onClick={close} className="press steel flex-1 min-h-[54px] font-bold text-[15.5px]">
                    Keep mine
                  </button>
                  <button
                    onClick={() => {
                      making.current = true;
                      setTurn(0);
                      go('look');
                    }}
                    className="press relative flex-[1.25] min-h-[54px] font-extrabold text-[16.5px]"
                  >
                    Show me
                    <Haptic />
                  </button>
                </div>
              )}
              {page === 'look' && (
                <div className="flex gap-2.5">
                  <button
                    onClick={() => {
                      triggerHaptic([8, 30, 8]);
                      setTurn((t) => t + 1);
                    }}
                    className="press steel flex-1 min-h-[54px] font-bold text-[15.5px] flex items-center justify-center gap-2"
                  >
                    <Dices className="w-5 h-5" /> Other lifts
                  </button>
                  <button
                    onClick={() =>
                      use({
                        name: planTitle(draft),
                        kind: 'goals',
                        made: { goals: draft.list, gear: draft.gear, level: draft.level, days, turn },
                        days: plantDays(makePlan({ goals: draft, days, turn })),
                      })
                    }
                    className="press relative flex-[1.25] min-h-[54px] font-extrabold text-[16.5px] flex items-center justify-center gap-2"
                  >
                    <Check className="w-5 h-5" strokeWidth={2.8} /> Use this plan
                    <Haptic />
                  </button>
                </div>
              )}
              {page === 'own' && (
                <button
                  onClick={() => {
                    if (!plans.add({ name, kind: 'own', days: [] }, { say: false })) return;
                    close();
                    setTimeout(onNewDay, 240);
                  }}
                  className="press relative w-full min-h-[54px] font-extrabold text-[16.5px]"
                >
                  Add the first day
                  <Haptic />
                </button>
              )}
              {page === 'send' && (
                <button
                  disabled={!to.length}
                  onClick={() => {
                    shares.send(letter, shares.people.filter((p) => to.includes(p.uid)));
                    back();
                  }}
                  className="press relative w-full min-h-[54px] font-extrabold text-[16.5px] flex items-center justify-center gap-2"
                >
                  <Send className="w-5 h-5" /> {to.length > 1 ? `Send to ${to.length} people` : 'Send'}
                  <Haptic />
                </button>
              )}
              {page === 'gift' && gift && (
                <div className="flex gap-2.5">
                  <button
                    onClick={() => {
                      shares.drop(gift.id);
                      back();
                    }}
                    className="press steel flex-1 min-h-[54px] font-bold text-[15.5px]"
                  >
                    No thanks
                  </button>
                  <button
                    disabled={gift.kind === 'plan' ? full : !into}
                    onClick={() => shares.take(gift, into) && back()}
                    className="press relative flex-[1.25] min-h-[54px] font-extrabold text-[16.5px]"
                  >
                    {gift.kind === 'plan' ? 'Add to my plans' : 'Add it'}
                    <Haptic />
                  </button>
                </div>
              )}
              {page === 'one' && open && !open.on && (
                <button
                  onClick={() => {
                    plans.pick(open.id);
                    close();
                  }}
                  className="press relative w-full min-h-[54px] font-extrabold text-[16.5px]"
                >
                  Put it on the wheel
                  <Haptic />
                </button>
              )}
            </div>
          </>
        );
      }}
    </Sheet>
  );
}
