import { lines } from './lines.ts';

// Chaos cards hit the whole group.
export const CHAOS = lines(`
  Everyone points at the player most likely to go to jail. The one with the most fingers tells their best alibi.
  Last person to touch their nose does ten jumping jacks.
  Everyone swaps names with the player on their left for one round.
  Nobody may say "yes" or "no" until the next chaos card. Call each other out.
  Everyone says their most useless skill. Vote for the winner.
  Group stare-down. The first to laugh tells an embarrassing story.
  Everyone does their best evil laugh at the same time. Hold it.
  Go around: one word each, build a story. Whoever kills it does a silly walk.
  Everyone names a song. The group votes on the worst and its owner sings it.
  Everybody freezes. The first to move answers a question from the group.
  Count to ten as a group, one number each, without planning. Two voices at once means start over.
  Everyone shares the last photo they took. Veto allowed.
  Everyone rates their week out of ten at the same time. Lowest score gets three compliments.
  The youngest player invents a rule that lasts two rounds.
  The oldest player invents a rule that lasts two rounds.
  Everyone does an impression of the same animal. Vote for the most convincing.
  Everyone confesses one tiny crime. Vote for the worst offender.
  Two volunteers have a 30-second debate: is cereal a soup?
  Everyone names the player they'd want on their team in an apocalypse. On three, say it.
  Rhyme time: go around rhyming with "dare". The first to fail does five push-ups.
  Everyone speaks in whispers until the next turn is over.
  Category: things you find in a fridge. Go around. No repeats, no pauses.
  Everyone finishes the sentence "I would never..." The group decides who is lying.
  Everybody applauds the current reader for ten seconds. No reason. Mean it.
  Everyone holds their breath. The last one breathing out gets to pick who goes next in a staring contest.
  Everyone makes the sound of their alarm clock at once. Vote for the most annoying.
  Go around naming countries. First repeat or pause does ten squats.
  Everyone writes or says a fake fact about themselves. The group picks the most believable.
  Group photo, or screenshot. Everyone pulls their worst face.
  Everyone names their worst purchase this year. The winner gets sympathy and nothing else.
  Thumbs up or down, all at once: pineapple on pizza. The minority defends itself.
  The reader hums a song. First to name it hands out five jumping jacks to anyone.
  Everyone has ten seconds to find something red. Last one back does a silly dance.
  One by one, say a word that sounds rude but isn't. First to repeat or freeze loses.
  Everyone stands on one leg. Last one standing is exempt from the next forfeit, by honour.
  Each player says the title of their autobiography. Vote for the one you'd read.
  Everyone closes their eyes and raises a hand after exactly 20 seconds. Closest is crowned.
  The group invents a team name and a chant, and performs it together.
  Everyone talks like a pirate until the next turn is over.
  Two truths and a lie, reader only. Everyone votes at the same time.
  Everyone says what they'd do with a million, in three words or fewer.
  Go around counting up, but say "buzz" for every multiple of three. First mistake sings a line.
  Everyone names a food they hate. Anyone who loves it makes a case for it.
  Silent round: nobody talks until the next card. First to slip tells a joke.
  Everyone does their best sports commentator voice and describes the player on their right.
  The reader points at someone. That player says something nice about the next, and so on round the group.
  Everybody does their happiest dance for ten seconds. No spectators.
  Would you rather fly or be invisible? Everyone votes at once, then the losing side does five sit-ups.
  Everyone says the last thing they ate. The best meal wins bragging rights for a round.
  Play one round of charades. The reader goes first and the topic is jobs.
  Everyone stares at the reader, who has to keep a straight face for 20 seconds.
  The group agrees on a secret hand signal. Last to copy it, whenever it's used in the next two rounds, moos.
  Everyone describes the reader in one word, at the same time.
  Name one thing everyone in this group has in common. You have 60 seconds.
  Everyone says a movie quote. If nobody can name the film, do three push-ups.
  Each player finishes: "The real reason I was late was..." Best excuse wins.
  Everyone draws a cat in 20 seconds, on anything. Vote for the most cursed.
  Group karaoke: one line each of a song everybody knows.
  Everyone claps in rhythm. The reader changes it until somebody breaks.
  Everyone names a word they always misspell. Spell it now, out loud.
`);

// Dealt when a player is out of skips.
export const FORFEITS = lines(`
  Do ten push-ups, or fifteen if you complain.
  Speak in rhyme until your next turn.
  You are the group's drinks and snacks waiter for two rounds.
  Sing "Happy Birthday" to yourself, all the way through.
  Hold both arms in the air until the next player finishes.
  Call everyone "your majesty" until your next turn.
  Apologise to an object of the group's choice.
  Do a one-minute stand-up set.
  Hop on one foot while the group counts to thirty.
  Tell the group your most embarrassing nickname.
  End every sentence with "and I loved it" for two rounds.
  Do your worst dance for 20 seconds.
  Admit out loud, loudly: "I was scared of a card."
  Keep a straight face while the group tries to break you for 30 seconds.
  Bark when the next player picks truth or dare.
  Do twenty jumping jacks and count them in another language.
  Do ten sit-ups while explaining why you skipped.
  Compliment the card you just refused. Three good qualities.
  Talk with your tongue sticking out until the next player finishes.
  Recite the days of the week backwards. Every mistake costs a squat.
  Be the group's applause machine for two rounds.
  Say "I have made a terrible mistake" before everything you say for one round.
  Stand up every time someone laughs, for two rounds.
  Do your best impression of a disappointed parent, aimed at yourself.
  Spell your full name backwards out loud.
  Wall sit, or chair sit without the chair, for 30 seconds.
  Narrate the next player's turn like a nature documentary.
  Ask permission from the group before you speak, for one round.
  Sing a full apology to the card you just refused. Two verses.
  Keep one eye closed for two rounds.
  Do an interpretive dance called "Regret". Fifteen seconds.
  Give a formal apology to the group, as if you run a large company.
  March on the spot until the next card is read.
  Say a tongue twister three times. Fail and do it with a hand over your mouth.
  Hold a smile for a full minute. A big one.
  Tell the group a fact. If someone already knew it, do five push-ups.
  Pat your head and rub your stomach for 30 seconds.
  Meow instead of saying "I" for two rounds.
  Act out your skipped card as a silent film instead.
  Let the group choose your facial expression until your next turn.
`);
