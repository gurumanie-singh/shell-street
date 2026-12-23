import { beforeEach, describe, expect, it } from 'vitest';
import { Shell } from '../src/linux/shell';
import { ACCOUNTS, buildStreet } from '../src/linux/world';
import { fresh } from '../src/story/progress';
import { STEPS } from '../src/story/steps';
import { Story } from '../src/story/story';

let shell: Shell;
let story: Story;

/** Types a line, and a password if there's a prompt for one. */
function type(line: string, password?: string): { lines: string[]; finale: boolean } {
  let out = shell.run(line);
  if (out.act.kind === 'ask') out = shell.answer(password ?? '');
  return story.after(out);
}

beforeEach(() => {
  shell = new Shell(buildStreet(new Date()), ACCOUNTS, [{ user: 'player', cwd: '/home/player', old: null, login: true }]);
  story = new Story(shell, fresh());
});

const hintedCommand = (hint: string) => /Type `([^`]+)`/.exec(hint)![1];

describe('the first house', () => {
  it('can be finished by following nothing but the last hint of every step', () => {
    let guard = 0;
    let finale = false;
    while (!finale && guard++ < 30) {
      story.hint();
      story.hint();
      const command = hintedCommand(story.hint());
      ({ finale } = type(command, 'lantern'));
    }
    expect(finale).toBe(true);
    expect(shell.user).toBe('alex');
    expect(guard).toBeLessThan(STEPS.length + 5);
  });

  it('can be finished by someone who already knows Linux', () => {
    type('cat downloads/blueprint.txt');
    expect(story.step?.id).toBe('alex');
    expect(type('su - alex', 'lantern').finale).toBe(true);
  });

  it('helps people who forget the dash', () => {
    type('cat ~/downloads/blueprint.txt');
    const said = type('su alex', 'lantern');
    expect(said.finale).toBe(false);
    expect(said.lines.join()).toContain('`cd` on its own');
    expect(story.hint()).toContain("You're Alex now");
    expect(type('cd').finale).toBe(true);
  });

  it('only celebrates once', () => {
    type('cat ~/downloads/blueprint.txt');
    expect(type('su - alex', 'lantern').finale).toBe(true);
    type('exit');
    expect(type('su - alex', 'lantern').finale).toBe(false);
    expect(story.hint()).toContain('Look around');
  });

  it('never gives a command away before the last hint', () => {
    for (const step of STEPS) {
      const hints = step.hints({ cwd: '/home/player', user: 'player', progress: fresh() });
      const command = hintedCommand(hints[2]).split(' ')[0];
      const early = [step.brief.join(' '), hints[0], step.id === 'alex' ? '' : hints[1]].join(' ');
      expect(early.match(/`([^`]+)`/g)?.map((c) => c.slice(1, -1).split(' ')[0]) ?? []).not.toContain(command);
    }
  });

  it('notices when the last light goes on', () => {
    type('ls');
    type('ls docs downloads');
    expect(story.map()).toContain('3 of 4');
    expect(type('ls docs/drafts').lines[0]).toContain('last dark room');
    expect(story.map()).toContain('All 4');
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
    ['mkdir', 'coming soon'],
    ['grep x', 'nobody on this street'],
    ['ls | sort', 'one command at a time'],
    ['cat "notes.txt', 'quote mark'],
    ['cd /home/alex', 'belongs to alex'],
    ['cd /root', 'lighthouse'],
    ['exit', "already yourself"],
    ['flibbertigibbet', "doesn't know a command"],
  ])('%s', (line, expected) => {
    expect(type(line).lines.join(' ')).toContain(expected);
  });

  it('points at the folder above when the name is right but the room is wrong', () => {
    type('cd docs');
    expect(type('cd downloads').lines.join(' ')).toContain('one level up');
  });
});
