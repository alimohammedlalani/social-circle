import type { Activity, AdminReport, ChatMessage, Community, Member, MemoryItem, ProjectPost, Reply, ThanksNote, Thread } from '../types';

/* DEMO DATA. Every seeded person is labelled "Demo member" in the UI. Colleges are fictional. */

export const DEMO_MEMBERS: Member[] = [
  { id: 'ananya', firstName: 'Ananya', college: 'Krishna Valley College', yearBand: '2nd year', language: 'English, Telugu', goal: 'friends', availability: ['Sat evening'], interests: ['film photography', 'indie music'], adjacent: ['street photography'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'rahul', firstName: 'Rahul', college: 'Coastal Institute of Technology', yearBand: '2nd year', language: 'English, Hindi', goal: 'build', availability: ['Sat evening', 'Sun morning'], interests: ['startups', 'chess'], adjacent: ['product design'], isDemo: true, shared: { interests: true, college: false, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'meera', firstName: 'Meera', college: 'Godavari Arts College', yearBand: '2nd year', language: 'English, Telugu', goal: 'study', availability: ['Sat evening'], interests: ['creative writing', 'photography'], adjacent: ['poetry'], isDemo: true, shared: { interests: true, college: true, yearBand: false, goal: true, availability: true, language: true } },
  { id: 'kiran', firstName: 'Kiran', college: 'Coastal Institute of Technology', yearBand: '3rd year', language: 'English, Telugu', goal: 'build', availability: ['Sun morning'], interests: ['coding', 'data'], adjacent: ['hackathons'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'sneha', firstName: 'Sneha', college: 'Krishna Valley College', yearBand: '1st year', language: 'English', goal: 'friends', availability: ['Sat evening'], interests: ['music', 'jam sessions'], adjacent: ['indie music'], isDemo: true, shared: { interests: true, college: false, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'arjun', firstName: 'Arjun', college: 'Hill View Engineering College', yearBand: '2nd year', language: 'English, Telugu', goal: 'friends', availability: ['Sun morning'], interests: ['chess', 'board games'], adjacent: ['strategy'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'fathima', firstName: 'Fathima', college: 'Godavari Arts College', yearBand: '3rd year', language: 'English, Urdu', goal: 'study', availability: ['Sat evening'], interests: ['film', 'writing'], adjacent: ['storytelling'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'dev', firstName: 'Dev', college: 'Hill View Engineering College', yearBand: '2nd year', language: 'English, Hindi', goal: 'build', availability: ['Sat evening'], interests: ['startups', 'design'], adjacent: ['figma'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'lakshmi', firstName: 'Lakshmi', college: 'Krishna Valley College', yearBand: '2nd year', language: 'English, Telugu', goal: 'study', availability: ['Sun morning'], interests: ['data', 'coding'], adjacent: ['sql'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'imran', firstName: 'Imran', college: 'Coastal Institute of Technology', yearBand: '1st year', language: 'English, Hindi', goal: 'friends', availability: ['Sat evening'], interests: ['music', 'production'], adjacent: ['indie music'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'tanvi', firstName: 'Tanvi', college: 'Godavari Arts College', yearBand: '1st year', language: 'English, Hindi', goal: 'friends', availability: ['Sun morning'], interests: ['poetry', 'photography'], adjacent: ['film photography'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
  { id: 'vikram', firstName: 'Vikram', college: 'Hill View Engineering College', yearBand: '3rd year', language: 'English', goal: 'build', availability: ['Sat evening'], interests: ['coding', 'startups'], adjacent: ['hackathons'], isDemo: true, shared: { interests: true, college: true, yearBand: true, goal: true, availability: true, language: true } },
];

export const DEMO_BY_ID: Record<string, Member> = Object.fromEntries(DEMO_MEMBERS.map((m) => [m.id, m]));

export const COMMUNITIES: Community[] = [
  { id: 'c-film', name: 'Film & Photography', description: 'Shoot, share and walk around with a camera. Beginners welcome.', category: 'Creative', tags: ['film photography', 'street photography', 'photo walks'], tint: 'blue', isDemo: true },
  { id: 'c-build', name: 'Startups & Building', description: 'Half-formed ideas, side projects and honest feedback.', category: 'Builders', tags: ['startups', 'product design', 'side projects'], tint: 'cream', isDemo: true },
  { id: 'c-games', name: 'Chess & Board Games', description: 'Casual games, one friendly rematch at a time.', category: 'Games', tags: ['chess', 'board games', 'strategy'], tint: 'mint', isDemo: true },
  { id: 'c-write', name: 'Creative Writing', description: 'Prompts, poems and stories you can read aloud.', category: 'Creative', tags: ['creative writing', 'poetry', 'storytelling'], tint: 'lilac', isDemo: true },
  { id: 'c-music', name: 'Music Jam', description: 'Playing, listening and making things together.', category: 'Music', tags: ['indie music', 'music production', 'jam sessions'], tint: 'peach', isDemo: true },
  { id: 'c-code', name: 'Data & Coding', description: 'Stuck on a bug? Ask here and someone will reply.', category: 'Tech', tags: ['coding', 'data', 'hackathons'], tint: 'blue', isDemo: true },
];

export const SEED_THREADS: Thread[] = [
  { id: 't-newhere-film', communityId: 'c-film', title: 'New here? Share what you shoot with', body: 'Phone, film, or borrowed DSLR—tell us one frame or light you noticed this week.', authorId: 'ananya', pinnedNewHere: true, createdAt: 1 },
  { id: 't-film-1', communityId: 'c-film', title: 'Best cheap film camera for a beginner?', body: 'Budget is around a month of canteen money. Any recommendations?', authorId: 'ananya', pinnedNewHere: false, createdAt: 2 },
  { id: 't-newhere-build', communityId: 'c-build', title: 'New here? Drop a half-formed idea', body: 'What problem around campus has been bugging you lately? One line is enough.', authorId: 'dev', pinnedNewHere: true, createdAt: 3 },
  { id: 't-build-1', communityId: 'c-build', title: 'Feedback on a campus map idea', body: 'A simple map of canteens, labs and quiet study rooms. Is it worth building?', authorId: 'dev', pinnedNewHere: false, createdAt: 4 },
  { id: 't-newhere-games', communityId: 'c-games', title: 'New here? Pick your go-to opening or game', body: 'Chess opening, Catan, Uno, or something obscure—tell us what you like playing.', authorId: 'arjun', pinnedNewHere: true, createdAt: 5 },
  { id: 't-games-1', communityId: 'c-games', title: 'Weekly blitz on Saturday?', body: 'Five-minute games, no pressure, anyone can drop in.', authorId: 'arjun', pinnedNewHere: false, createdAt: 6 },
  { id: 't-newhere-write', communityId: 'c-write', title: 'New here? Introduce yourself in six words', body: 'Six words about what you read, write, or notice. Skipping is fine too.', authorId: 'meera', pinnedNewHere: true, createdAt: 7 },
  { id: 't-write-1', communityId: 'c-write', title: 'Prompt: a train station at 6 am', body: 'Write up to 100 words. Share if you like, skip if you like.', authorId: 'meera', pinnedNewHere: false, createdAt: 8 },
  { id: 't-newhere-music', communityId: 'c-music', title: 'New here? Share one track on repeat', body: 'Tell us a song you keep playing, or an instrument you are learning.', authorId: 'sneha', pinnedNewHere: true, createdAt: 9 },
  { id: 't-music-1', communityId: 'c-music', title: 'Anyone want to jam on Sunday?', body: 'Guitar, voice or just clapping. All levels.', authorId: 'sneha', pinnedNewHere: false, createdAt: 10 },
  { id: 't-newhere-code', communityId: 'c-code', title: 'New here? Tell us what you are learning', body: 'A language, a dataset, a bug you just squashed—say hi however you like.', authorId: 'lakshmi', pinnedNewHere: true, createdAt: 11 },
  { id: 't-code-1', communityId: 'c-code', title: 'Stuck on pandas groupby', body: 'My result has duplicate rows after a merge. Any tips?', authorId: 'lakshmi', pinnedNewHere: false, createdAt: 12 },
];

export const SEED_REPLIES: Reply[] = [
  { id: 'r1', threadId: 't-film-1', authorId: 'tanvi', body: 'A used Olympus or Pentax with a 35mm lens. Check the shutter works before you buy.', helpedAsker: false, createdAt: 20 },
  { id: 'r2', threadId: 't-film-1', authorId: 'meera', body: 'Shoot one roll on your phone first to learn framing.', helpedAsker: false, createdAt: 21 },
  { id: 'r3', threadId: 't-build-1', authorId: 'vikram', body: 'Start with one college block. Test it with 20 people before you add features.', helpedAsker: false, createdAt: 22 },
  { id: 'r4', threadId: 't-code-1', authorId: 'kiran', body: 'Check for duplicate keys on the right side of the merge before grouping.', helpedAsker: false, createdAt: 23 },
];

export const SEED_PROJECTS: ProjectPost[] = [
  { id: 'p1', communityId: 'c-build', title: 'Campus map for quiet study rooms', description: 'Building a lightweight map of canteens, labs, and quiet study spots.', lookingFor: ['figma', 'ui design'], authorId: 'dev', interestedIds: ['vikram'], status: 'open', createdAt: 100 },
  { id: 'p2', communityId: 'c-code', title: 'Clean a public college timetable dataset', description: 'Normalising room codes and timings so anyone can build schedule tools.', lookingFor: ['pandas', 'sql'], authorId: 'lakshmi', interestedIds: ['kiran'], status: 'open', createdAt: 101 },
];

/* Circle room seed: default demo Circle when no matcher result exists yet. */
export const CIRCLE_ID = 'circle-demo-1';
export const CIRCLE_NAME = 'Circle 14B';
export const CIRCLE_MEMBER_IDS = ['ananya', 'rahul', 'meera'];

export const SEED_MESSAGES: ChatMessage[] = [
  { id: 'm-ai-1', senderType: 'ai', senderId: null, parentId: null, content: 'Welcome. I am an AI facilitator. I will host for a few weeks, then step back. Start with the common-ground brief above.', createdAt: 1 },
];

export const SCRIPT_MESSAGES: { id: string; from: string; text: string; parent?: string }[] = [
  { id: 's1', from: 'ananya', text: 'Hi everyone! I saw we all picked film or photography. Anyone shot on film recently?' },
  { id: 's2', from: 'rahul', text: 'Not yet. I would love to try a roll this weekend.', parent: 's1' },
  { id: 's3', from: 'meera', text: 'I have a spare camera if anyone wants to borrow it.', parent: 's1' },
];

export const ACTIVITY_TEMPLATES: Record<Activity['template'], { title: string; prompt: string }> = {
  reciprocal_intro: { title: 'Reciprocal intro round', prompt: 'Share one thing you are into this month, then ask one question about someone else\u2019s answer.' },
  shared_interest: { title: 'Shared-interest question', prompt: 'What is one small thing you could try together this month around your shared interests?' },
  paired: { title: 'Paired conversation', prompt: 'Pick one person and ask them what they are working on right now.' },
};

export const SEED_ADMIN_REPORTS: AdminReport[] = [
  { id: 'rep-1', category: 'spam', preview: 'Message with a link to an unrelated shop', circle: CIRCLE_NAME, status: 'open', triage: { category: 'spam', severity: 'low', rationale: 'Contains an unrelated promotional link.' } },
  { id: 'rep-2', category: 'harassment', preview: 'Rude comment about a reply', circle: 'Circle 09C', status: 'open', triage: null },
];

/* Default memory is empty until the student explicitly approves sharing a profile field. */
export const SEED_MEMORY: MemoryItem[] = [];

export const SEED_THANKS_INBOX: ThanksNote[] = [
  { id: 'ty-1', from: 'Ananya', fromId: 'ananya', to: 'You', toId: 'me', note: 'Thanks for the tip about your roll. It helped me start.', read: false, createdAt: 1 },
];
