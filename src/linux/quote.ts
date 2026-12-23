// How GNU tools write a name down, so an odd one can be told apart from the words around it.

/** Characters that mean something to the shell. */
const SPECIAL = /[\s!"$&'()*;<=>?[\\^`|]|^[#~]|^[{}]$/;
/** A name with an apostrophe goes in double quotes, unless something else in it would still be special there. */
const TAME = /^[^!"#$&()*;<=>?[\\^`{|}~]*$/;

/** Always in quotes: 'notes.txt' */
export function quoted(name: string): string {
  if (name.includes("'") && TAME.test(name)) return `"${name}"`;
  return `'${name.replaceAll("'", "'\\''")}'`;
}

/** In quotes only when it has to be: notes.txt, but 'my notes.txt' */
export const asNeeded = (name: string): string => (name === '' || SPECIAL.test(name) ? quoted(name) : name);

/** ‘notes.txt’, which mkdir still likes. */
export const curly = (name: string): string => `‘${name}’`;

/** The way Tab would type it: my\ notes.txt */
export const escaped = (name: string): string => name.replace(/[\s!"$&'()*;<=>?[\\^`|]|^[#~]/g, '\\$&');
