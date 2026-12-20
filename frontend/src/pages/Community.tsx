import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, Chip, DemoTag, EmptyState, Input, Pill, Skeleton, Tabs, useToast } from '../components/ui';
import { useCommunities, useCommunityMutations, useProjects, useThreads } from '../api/queries';
import { isDemoMode } from '../api/client';
import { actions, useStore } from '../state/store';
import { DEMO_BY_ID } from '../api/mock/fixtures';
import { Reveal } from '../lib/motion/Reveal';
import { Stagger } from '../lib/motion/Stagger';
import type { Community as C, ProjectPost, Thread } from '../api/types';

const nameOf = (id: string) => (id === 'me' ? 'You' : DEMO_BY_ID[id]?.firstName ?? 'Member');
const TINT_BG = ['bg-tint-blue', 'bg-tint-cream', 'bg-tint-mint', 'bg-tint-lilac', 'bg-tint-peach'];

export default function Community() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data: communities } = useCommunities();
  const mutations = useCommunityMutations();
  const community: C | undefined = communities?.find((c) => c.id === id);
  const [tab, setTab] = useState('threads');
  const { data: threads, isLoading } = useThreads(id);
  const { data: projects } = useProjects(id);
  const joined = useStore((s) => s.joined);
  const answered = useStore((s) => s.answeredNewHere);
  const projectIn = useStore((s) => s.projectIn);
  const projectCircleRequested = useStore((s) => s.projectCircleRequested);
  const [introDraft, setIntroDraft] = useState('');
  const [editingIntro, setEditingIntro] = useState(false);

  if (communities && !community) {
    return (
      <AppShell>
        <EmptyState
          title="This community is not here"
          body="It may have been removed or the link is out of date."
          action={<Button variant="ghost" onClick={() => nav('/communities')}>Back to communities</Button>}
        />
      </AppShell>
    );
  }

  const isMember = community ? (isDemoMode ? joined.includes(community.id) : !!community.joined) : false;
  const pinned = threads?.find((t) => t.pinnedNewHere);
  const others = (threads ?? []).filter((t) => !t.pinnedNewHere);

  const toggleMembership = () => {
    if (!community) return;
    if (isDemoMode) {
      if (isMember) {
        actions.leaveCommunity(community.id);
        toast.push({ title: `Left ${community.name}.` });
      } else {
        actions.joinCommunity(community.id);
        toast.push({ title: `Joined ${community.name}.` });
      }
      return;
    }
    const mut = isMember ? mutations.leave : mutations.join;
    mut.mutate(community.id, {
      onSuccess: () => toast.push({ title: isMember ? `Left ${community.name}.` : `Joined ${community.name}.` }),
      onError: (err) => toast.push({ title: err.message, tone: 'error' }),
    });
  };

  return (
    <AppShell>
      <Reveal>
        <Link to="/communities" className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-ink">
          ← Communities
        </Link>
        {community ? (
          <div className="mt-2 grid gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {community.category && <p className="text-xs font-semibold uppercase tracking-wide text-muted">{community.category}</p>}
                <h1 className="font-display text-display-md font-bold">{community.name}</h1>
              </div>
              <Button variant={isMember ? 'ghost' : 'ink'} onClick={toggleMembership}>
                {isMember ? 'Leave community' : 'Join community'}
              </Button>
            </div>
            <p className="max-w-2xl text-muted">{community.description}</p>
            {community.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {community.tags.map((t) => <Pill key={t}>{t}</Pill>)}
              </div>
            )}
          </div>
        ) : (
          <Skeleton className="mt-2 h-24 w-full" />
        )}
      </Reveal>

      <div className="mt-6">
        <Tabs
          label="Community sections"
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'threads', label: 'Discussions' },
            { id: 'projects', label: 'Projects & collaboration' },
          ]}
        />
      </div>

      {tab === 'threads' && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-4">
            {isLoading && <Skeleton className="h-32" />}
            {pinned && (
              <Card tint="cream" className="grid gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Newcomer prompt</p>
                  <Link to={`/threads/${pinned.id}`} className="text-xs font-semibold underline-offset-4 hover:underline">
                    View replies →
                  </Link>
                </div>
                <h2 className="text-lg font-bold">{pinned.title}</h2>
                <p className="text-sm">{pinned.body}</p>
                {answered.includes(pinned.id) ? (
                  <p role="status" className="text-sm font-semibold">Your introduction is posted.</p>
                ) : editingIntro ? (
                  <div className="grid gap-2">
                    <label htmlFor="comm-intro" className="text-xs font-semibold text-muted">Write and preview your intro</label>
                    <textarea
                      id="comm-intro"
                      rows={3}
                      value={introDraft}
                      onChange={(e) => setIntroDraft(e.target.value)}
                      placeholder="Say hi in one or two lines."
                      className="w-full rounded-2xl border border-line bg-surface p-3 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        disabled={!introDraft.trim()}
                        onClick={() => {
                          actions.answerNewHere(pinned.id);
                          actions.addReply(pinned.id, introDraft.trim());
                          setEditingIntro(false);
                          setIntroDraft('');
                          toast.push({ title: 'Your introduction was posted.' });
                        }}
                      >
                        Post introduction
                      </Button>
                      <Button variant="ghost" onClick={() => setEditingIntro(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    className="justify-self-start"
                    onClick={() => {
                      setIntroDraft('');
                      setEditingIntro(true);
                    }}
                  >
                    Write an intro
                  </Button>
                )}
              </Card>
            )}

            {!isLoading && others.length === 0 && (
              <EmptyState title="No discussions yet" body="Start the first thread. A short question works well." />
            )}
            <Stagger as="ul" selector=":scope > li" className="grid gap-4">
              {others.map((t, i) => (
                <li key={t.id}>
                  <ThreadCard t={t} tint={TINT_BG[i % TINT_BG.length]} onOpen={() => nav(`/threads/${t.id}`)} />
                </li>
              ))}
            </Stagger>
          </div>

          <ComposeThread communityId={id} onPosted={(tid) => nav(`/threads/${tid}`)} />
        </div>
      )}

      {tab === 'projects' && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-4">
            {(projects ?? []).length === 0 && (
              <EmptyState title="No open projects yet" body="Post what you are building and the skills you are looking for." />
            )}
            {(projects ?? []).map((p) => (
              <ProjectCard
                key={p.id}
                p={p}
                inIt={projectIn.includes(p.id)}
                circleRequested={p.status === 'circle_requested' || projectCircleRequested.includes(p.id)}
              />
            ))}
          </div>
          <ProjectCompose communityId={id} />
        </div>
      )}
    </AppShell>
  );
}

function ThreadCard({ t, tint, onOpen }: { t: Thread; tint: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`grid w-full gap-2 rounded-card border border-line/60 p-5 text-left shadow-soft transition-transform hover:-translate-y-0.5 ${tint}`}
    >
      <span className="flex items-center gap-2 text-xs text-muted">
        {nameOf(t.authorId)}
        {DEMO_BY_ID[t.authorId] && <DemoTag />}
      </span>
      <span className="text-lg font-bold">{t.title}</span>
      <span className="line-clamp-2 text-sm text-ink/80">{t.body}</span>
    </button>
  );
}

function ComposeThread({ communityId, onPosted }: { communityId: string; onPosted: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kinds, setKinds] = useState<string[]>(['text']);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();
  const mutations = useCommunityMutations();

  const toggleKind = (k: string) => {
    setKinds((ks) => {
      if (ks.includes(k)) {
        // Never allow removing the last active content type.
        if (ks.length === 1) return ks;
        return ks.filter((x) => x !== k);
      }
      return [...ks, k];
    });
  };

  const submit = () => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const cleanLink = link.trim();
    if (!cleanTitle) {
      setError('Add a title for your thread.');
      return;
    }
    if (cleanTitle.length > 120) {
      setError('Keep the title under 120 characters.');
      return;
    }
    if (kinds.includes('text') && !cleanBody) {
      setError('Write a message before posting.');
      return;
    }
    if (kinds.includes('link')) {
      if (!cleanLink) {
        setError('Add a link URL or turn off the link option.');
        return;
      }
      try {
        const parsed = new URL(cleanLink);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
      } catch {
        setError('Enter a valid http:// or https:// link.');
        return;
      }
    }
    setError('');
    const tbody = [cleanBody, kinds.includes('link') && cleanLink ? `Link: ${cleanLink}` : ''].filter(Boolean).join('\n');
    if (isDemoMode) {
      const tid = actions.createThread(communityId, cleanTitle, tbody, kinds.includes('link') ? cleanLink : undefined);
      setTitle('');
      setBody('');
      setLink('');
      toast.push({ title: 'Thread posted.' });
      onPosted(tid);
      return;
    }
    mutations.createThread.mutate(
      { communityId, title: cleanTitle, body: tbody },
      {
        onSuccess: (thread) => {
          toast.push({ title: 'Thread posted.' });
          onPosted(thread.id);
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <Card className="grid content-start gap-4">
      <h2 className="text-lg font-bold">Start a discussion</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Content type">
        {['text', 'link'].map((k) => (
          <Chip key={k} selected={kinds.includes(k)} onClick={() => toggleKind(k)}>
            {k === 'text' ? 'Message' : 'Link'}
          </Chip>
        ))}
      </div>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <label htmlFor="ttitle" className="text-sm font-semibold">Title</label>
          <Input id="ttitle" value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} maxLength={120} />
        </div>
        {kinds.includes('text') && (
          <div>
            <label htmlFor="tbody" className="text-sm font-semibold">Message</label>
            <textarea
              id="tbody"
              data-lenis-prevent
              rows={4}
              value={body}
              onChange={(e) => { setBody(e.target.value); setError(''); }}
              maxLength={2000}
              className="mt-1 w-full rounded-2xl border border-line bg-surface p-3"
            />
          </div>
        )}
        {kinds.includes('link') && (
          <div>
            <label htmlFor="tlink" className="text-sm font-semibold">Link URL</label>
            <Input id="tlink" type="url" value={link} onChange={(e) => { setLink(e.target.value); setError(''); }} placeholder="https://" />
          </div>
        )}
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        <Button type="submit" disabled={mutations.createThread.isPending}>
          {mutations.createThread.isPending ? 'Posting…' : 'Post thread'}
        </Button>
      </form>
    </Card>
  );
}

function ProjectCard({ p, inIt, circleRequested }: { p: ProjectPost; inIt: boolean; circleRequested: boolean }) {
  const toast = useToast();
  return (
    <Card className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Collaboration request</p>
        {circleRequested && <Pill className="bg-tint-cream">Circle requested</Pill>}
      </div>
      <h2 className="text-lg font-bold">{p.title}</h2>
      {p.description && <p className="text-sm text-ink/80">{p.description}</p>}
      <ul className="flex flex-wrap gap-2">
        {p.lookingFor.map((s) => (
          <li key={s} className="rounded-pill bg-tint-mint px-3 py-1 text-xs font-medium">{s}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          variant={inIt ? 'ghost' : 'ink'}
          onClick={() => {
            actions.toggleProjectIn(p.id);
            toast.push({ title: inIt ? 'Interest withdrawn.' : 'You expressed interest.' });
          }}
        >
          {inIt ? 'Withdraw interest' : "I'm interested"}
        </Button>
        {inIt && !circleRequested && (
          <Button
            variant="ghost"
            onClick={() => {
              actions.requestProjectCircle(p.id);
              toast.push({ title: 'Project Circle request saved.' });
            }}
          >
            Request project Circle
          </Button>
        )}
      </div>
    </Card>
  );
}

function ProjectCompose({ communityId }: { communityId: string }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();
  const mutations = useCommunityMutations();

  const submit = () => {
    const cleanTitle = title.trim();
    const lookingFor = Array.from(new Set(skills.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)));
    if (!cleanTitle) {
      setError('Add a title for your project.');
      return;
    }
    if (!lookingFor.length) {
      setError('Add at least one skill you are looking for.');
      return;
    }
    setError('');
    if (isDemoMode) {
      actions.createProject(communityId, cleanTitle, lookingFor, description.trim());
      setTitle('');
      setDescription('');
      setSkills('');
      toast.push({ title: 'Project request posted.' });
      return;
    }
    mutations.createProject.mutate(
      { communityId, title: cleanTitle, lookingFor },
      {
        onSuccess: () => {
          setTitle('');
          setDescription('');
          setSkills('');
          toast.push({ title: 'Project request posted.' });
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <Card className="grid content-start gap-3">
      <h2 className="text-lg font-bold">Post a project request</h2>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <label htmlFor="ptitle" className="text-sm font-semibold">Project title</label>
          <Input id="ptitle" value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder="Campus study room finder" />
        </div>
        <div>
          <label htmlFor="pdesc" className="text-sm font-semibold">Short description <span className="font-normal text-muted">(optional)</span></label>
          <textarea
            id="pdesc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What are you making and how can someone help?"
            className="mt-1 w-full rounded-2xl border border-line bg-surface p-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="pskills" className="text-sm font-semibold">Skills needed (comma separated)</label>
          <Input id="pskills" value={skills} onChange={(e) => { setSkills(e.target.value); setError(''); }} placeholder="figma, react, sql" />
        </div>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        <Button type="submit" disabled={mutations.createProject.isPending}>
          {mutations.createProject.isPending ? 'Posting…' : 'Post request'}
        </Button>
      </form>
    </Card>
  );
}
