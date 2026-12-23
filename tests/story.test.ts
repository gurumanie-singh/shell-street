import { beforeEach, describe, expect, it } from 'vitest';
import { Shell } from '../src/linux/shell';
import { ACCOUNTS, buildStreet } from '../src/linux/world';
import type { Now } from '../src/story/chapters';
import { fresh } from '../src/story/progress';
import { CHAPTERS, STEPS } from '../src/story/steps';
import { Story, type Said } from '../src/story/story';

let shell: Shell;
let story: Story;

/** Types a line, and a password if there's a prompt for one. */
function type(line: string, password?: string): Said {
  let out = shell.run(line);
  if (out.act.kind === 'ask') out = shell.answer(password ?? ACCOUNTS[out.act.user].password ?? '');
  return story.after(out);
}
const says = (line: string): string => type(line).lines.join(' ');

const hintedCommand = (hint: string) => /Type `([^`]+)`/.exec(hint)![1];
/** Asks for hints until one gives the command away. */
function lastHint(): string {
  story.hint();
  story.hint();
  return hintedCommand(story.hint());
}

/** Plays by the last hints until a step comes up, or until the very end. */
function playTo(id: string | null): Said {
  let said: Said = { lines: [], finale: null };
  for (let guard = 0; (story.step?.id ?? null) !== id; guard++) {
    if (guard > 80) throw new Error(`Stuck at ${story.step?.id}`);
    said = type(lastHint());
  }
  return said;
}

beforeEach(() => {
  shell = new Shell(buildStreet(new Date()), ACCOUNTS, [{ user: 'player', cwd: '/home/player', old: null, login: true }]);
  story = new Story(shell, fresh());
});

describe('the whole street', () => {
  it('can be finished by following nothing but the last hint of every step', () => {
    const finales: (string | null)[] = [];
    for (let i = 0; i < 80 && story.step; i++) {
      const { finale } = type(lastHint());
      if (finale) finales.push(finale);
    }
    expect(finales).toEqual(['player', 'alex', 'nova', 'remy', 'root']);
    expect(shell.user).toBe('root');
    expect(story.hint()).toContain('done everything');
    expect(shell.fs.at('/root/lamp/lens.txt')).toBeTruthy();
    expect(shell.fs.at('/home/nova/album/comet.txt')).toBeTruthy();
    expect(shell.fs.at('/home/remy/crumbs.txt')).toBeNull();
    const list = shell.fs.at('/home/alex/party/guest-list.txt');
    expect(list?.kind === 'file' && list.text).toContain('guest of honour');
    expect(story.map()).toContain('rooms on the street are lit');
    expect(says('ls ~player/docs/drafts /home/alex/party /home/alex/workshop /home/nova/album /home/remy/hangar /root/lamp /root/stores')).toContain('very last dark room');
    expect(story.map()).toMatch(/^All \d+ rooms/);
  });

  it('gives every step three hints, and only the last one names the command', () => {
    for (const chapter of CHAPTERS) {
      const user = chapter.house;
      const home = ACCOUNTS[user].home;
      const now: Now = { cwd: home, user, fs: buildStreet(new Date()), progress: fresh() };
      for (const step of chapter.steps) {
        for (const part of step.jobs ?? [step]) {
          const hints = part.hints(now);
          const command = /^(ls -a|\S+)/.exec(hintedCommand(hints[2]))![1];
          // Becoming someone else needs an example of what comes after the command.
          const early = [step.brief.join(' '), hints[0], command === 'su' ? '' : hints[1]].join(' ');
          const given = early.match(/`([^`]+)`/g)?.map((c) => c.slice(1, -1)) ?? [];
          expect(given.filter((c) => `${c} `.startsWith(`${command} `)), `${step.id} gives away ${command}`).toEqual([]);
          expect(step.goal).toMatch(/^[a-z]/);
        }
      }
    }
  });

  it('teaches each command only when its house comes up', () => {
    expect(says('mkdir x')).toContain("Alex's house");
    expect(says('rm notes.txt')).toContain("Remy's house");
    expect(shell.fs.at('/home/player/notes.txt')).toBeTruthy();
    expect(shell.complete('mk').matches).toEqual([]);
    playTo('build');
    expect(shell.complete('mk').matches).toEqual(['mkdir']);
    expect(says('cp plans.txt x')).toContain("Nova's tower");
  });

  it('can be left and picked up again as somebody else', () => {
    playTo('build');
    type('exit');
    expect(story.hint()).toContain('something to do as Alex');
    expect(lastHint()).toBe('su - alex');
    type('su - alex');
    playTo('guests');
  });

  it('lets old saved games carry on at the next house', () => {
    const progress = fresh();
    progress.step = 9;
    progress.lit.add('/home/alex');
    story = new Story(shell, progress);
    expect(story.step?.id).toBe('plans');
    expect(shell.locked.has('mkdir')).toBe(false);
  });
});

describe('the first house', () => {
  it('can be finished by someone who already knows Linux', () => {
    type('cat downloads/blueprint.txt');
    expect(story.step?.id).toBe('alex');
    expect(type('su - alex').finale).toBe('player');
  });

  it('helps people who forget the dash', () => {
    type('cat ~/downloads/blueprint.txt');
    const said = type('su alex');
    expect(said.finale).toBeNull();
    expect(said.lines.join()).toContain('`cd` on its own');
    expect(story.hint()).toContain("You're Alex now");
    expect(type('cd').finale).toBe('player');
  });

  it('only celebrates once', () => {
    type('cat ~/downloads/blueprint.txt');
    expect(type('su - alex').finale).toBe('player');
    type('exit');
    expect(type('su - alex').finale).toBeNull();
  });

  it('notices when the last light goes on', () => {
    type('ls');
    type('ls docs downloads');
    expect(story.map()).toContain('3 of 4');
    expect(type('ls docs/drafts').lines[0]).toContain('last dark room');
    expect(story.map()).toContain('All 4');
  });
});

describe('when things go differently', () => {
  it('a file with the name of the new room gets cleared away', () => {
    playTo('build');
    expect(says('touch party')).toContain('has to be a folder');
    expect(shell.fs.at('/home/alex/party')).toBeNull();
    type('mkdir party');
    expect(story.step?.id).toBe('enter-party');
  });

  it('the guest list belongs in the party room', () => {
    playTo('guests');
    type('cd');
    expect(says('touch guest-list.txt')).toContain('belongs in the party room');
    expect(story.step?.id).toBe('guests');
    expect(says('mkdir party/guest-list.txt')).toContain('has to be a file');
    type('touch party/guest-list.txt');
    expect(story.step?.id).toBe('letter');
  });

  it('the only star map survives being moved', () => {
    playTo('copy');
    expect(says('mv star-map.txt spare-map.txt')).toContain('turns the name back');
    expect(shell.fs.at('/home/nova/star-map.txt')).toBeTruthy();
    expect(shell.fs.at('/home/nova/spare-map.txt')).toBeNull();
    type('cp star-map.txt spare-map.txt');
    expect(story.step?.id).toBe('rename');
  });

  it('a copy of the photo is not a new name for it', () => {
    playTo('rename');
    expect(says('cp untitled.txt comet.txt')).toContain('two of them');
    type('mv untitled.txt comet.txt');
    expect(story.step?.id).toBe('album');
    expect(says('mv comet.txt albun')).toContain('no folder with that name');
    expect(says('cp comet.txt album')).toContain('still one on the floor');
    type('mv comet.txt album');
    expect(story.step?.id).toBe('plane');
  });

  it('both jobs can be done at once', () => {
    playTo('rename');
    type('mv untitled.txt album/comet.txt');
    expect(story.step?.id).toBe('plane');
  });

  it('a shoebox with something in it can still go', () => {
    playTo('shoebox');
    type('touch shoebox/shoe.txt');
    expect(says('rmdir shoebox')).toContain('only takes empty ones');
    expect(lastHint()).toBe('rm -r shoebox');
    type('rm -r shoebox');
    expect(story.step?.id).toBe('keeper');
  });

  it('the raccoon brings back what the story needs', () => {
    playTo('plane');
    type('mv plane.txt album');
    expect(shell.fs.at('/home/nova/plane.txt')).toBeTruthy();
    playTo('keeper');
    expect(says('rm .keeper.txt')).toContain('dropped this');
    expect(shell.fs.at('/home/remy/.keeper.txt')).toBeTruthy();
    playTo('lamp');
    expect(says('rm /bin/ls /bin/cat /etc/passwd')).toContain('`cat`, `ls` and 1 more');
    expect(shell.fs.at('/bin/ls')).toBeTruthy();
  });

  it('letters arrive without a word from the raccoon', () => {
    expect(playTo('letter').lines.join()).not.toContain('raccoon');
    expect(shell.fs.at('/home/alex/letter.txt')).toBeTruthy();
  });

  it('the lamp can be put together in any order, and every way of getting it wrong can be put right', () => {
    playTo('lamp');
    expect(says('mv lens.txt lamp')).toContain('First the folder!');
    expect(says('cp stores/oil.txt lamp')).toContain('First the folder!');
    expect(says('mkdir lamp')).toContain('4 more jobs');
    expect(says('mv stores/oil.txt lamp')).toContain('has to stay in stores');
    expect(says('cp lens.txt lamp')).toContain('two lenses');
    expect(says('touch wick.txt')).toContain('belongs in the lamp');
    expect(says('touch lamp/wick.txt')).toContain('3 more jobs');
    expect(says('mv lens.txt lamp')).toContain('2 more jobs');
    expect(says('cp stores/oil.txt lamp')).toContain('One more job');
    expect(type('rm cobweb.txt').finale).toBe('root');
  });

  it('survives root sweeping the whole street clean', () => {
    playTo('lamp');
    type('rm -r /home/* /bin /etc /root /tmp');
    expect(shell.fs.at('/home/alex')).toBeTruthy();
    expect(shell.fs.at('/bin/ls')).toBeTruthy();
    expect(playTo(null).finale).toBe('root');
  });

  it('keeps the lights with a folder that moves, and forgets one that goes', () => {
    playTo('album');
    type('ls album');
    type('mv album pictures');
    expect(story.progress.lit.has('/home/nova/pictures')).toBe(true);
    expect(story.progress.lit.has('/home/nova/album')).toBe(false);
    playTo('receipts');
    type('ls hangar');
    type('rm -r hangar');
    expect(story.progress.lit.has('/home/remy/hangar')).toBe(false);
  });

  it('says something when you take away the floor under your own feet', () => {
    playTo('receipts');
    type('mkdir a a/b');
    type('cd a/b');
    expect(says('rm -r ~/a')).toContain('standing in there');
    expect(shell.now.cwd).toBe('/home/remy');
  });
});

describe('friendly explanations', () => {
  it.each([
    ['sl', 'Did you mean `ls`?'],
    ['pdw', 'Did you mean `pwd`?'],
    ['LS', 'lowercase: `ls`'],
    ['cd..', '`cd ..`'],
    ['cddocs', '`cd docs`'],
    ['ls-a', '`ls -a`'],
    ['cd dosc', 'Did you mean `cd docs`?'],
    ['cat notes', 'Did you mean `cat notes.txt`?'],
    ['cat docs/loan.txt', 'Did you mean `cat docs/loans.txt`?'],
    ['cd notes.txt', "can't walk into a file"],
    ['cat docs', 'is a folder'],
    ['cat', 'Give it a file to read, like `cat notes.txt`'],
    ['where am i', "doesn't speak English"],
    ['open notes.txt', "doesn't speak English"],
    ['dir', 'On Linux it\'s `ls`'],
    ['mkdir', 'need it soon'],
    ['grep x', 'nobody on this street'],
    ['ls | sort', 'one command at a time'],
    ['cat "notes.txt', 'quote mark'],
    ['cd /home/alex', 'belongs to alex'],
    ['cd /root', 'lighthouse'],
    ['exit', "already yourself"],
    ['flibbertigibbet', "doesn't know a command"],
  ])('%s', (line, expected) => {
    expect(says(line)).toContain(expected);
  });

  it.each([
    ['mkdir', 'what to call the new folder'],
    ['mkdir hangar', 'can only be used once'],
    ['mkdir a/b', 'add `-p`'],
    ['mkdri a', 'Did you mean `mkdir a`?'],
    ['touch', 'what to call the file'],
    ['touch a/b', 'no folder called `a`'],
    ['touch clear-out.txt', 'only its time has changed'],
    ['cp hangar x', 'add `-r`'],
    ['cp crumbs.txt crumbs.txt', 'another name'],
    ['cp crumbs.txt', 'two names'],
    ['cp crumb.txt x', 'Did you mean `cp crumbs.txt`?'],
    ['mv crumbs.txt clear-out.txt/x', 'nothing can go inside a file'],
    ['mv crumbs.txt nope/', 'no folder called `nope`'],
    ['mv crumbs.txt nope/x', 'no folder called `nope`'],
    ['mv hangar hangar', 'inside itself'],
    ['mv crumbs.txt receipt-1.txt nope', 'no folder called `nope`'],
    ['mv crumbs.txt receipt-1.txt', 'taken its place'],
    ['copy crumbs.txt x', "it's `cp`"],
    ['rm', 'what to remove'],
    ['rm hangar', 'job for `rmdir`'],
    ['rm -r hangar', "everything in it"],
    ['rm /etc/passwd', 'need permission'],
    ['rm -i crumbs.txt', 'knows that trick'],
    ['rm ..', 'takes files'],
    ['rmdir hangar', 'only takes empty ones'],
    ['rmdir crumbs.txt', 'For files there\'s `rm`'],
    ['rmdir .', 'floor'],
    ['rmdir', 'which folder'],
  ])('at Remy\'s: %s', (line, expected) => {
    playTo('crumbs');
    expect(says(line)).toContain(expected);
  });

  it('points at the folder above when the name is right but the room is wrong', () => {
    type('cd docs');
    expect(says('cd downloads')).toContain('one level up');
  });

  it('says nothing that a phone has to scroll for', () => {
    for (const step of STEPS) for (const line of [...step.brief, ...(step.after ?? [])]) expect(line.length, step.id).toBeLessThan(300);
  });
});
