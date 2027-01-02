// The little words left out when a term of two words or more is looked up:
// "the sons of God" is found as "sons god". Also read by
// scripts/build-modern-words.mjs - run it again if this list changes.
export const LITTLE_WORDS = new Set(
  "a an the of to and or in on at by for from with into unto upon as is are was were be been being am do does did has have had will shall would should may might can could not no nor he she it they them him his her hers its their theirs you your yours i me my mine we us our ours who whom whose which that this these those there then than so but if when what where while also".split(" "),
);
