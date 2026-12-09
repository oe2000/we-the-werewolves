import type { RoleDef, RoleId, Team } from './types'

export const ROYAL_ROLES: RoleId[] = ['king', 'queen', 'prince', 'princess', 'duke']

const def = (d: RoleDef): RoleDef => d

export const ROLES: Record<RoleId, RoleDef> = {
  // ─────────────────────────── Villagers ───────────────────────────
  executioner: def({
    id: 'executioner',
    name: 'The Executioner',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, verb: 'Execute' },
    summary:
      'Each night you may publicly execute one player. If they were not a Werewolf, your role is revealed to everyone.',
  }),
  lovers: def({
    id: 'lovers',
    name: 'The Lovers',
    team: 'village',
    isRoyal: false,
    allowDuplicates: true,
    groupOf: 2,
    knows: ['lover'],
    summary:
      'You and your lover know each other and may write to each other without spending letters. If one of you dies, so does the other.',
  }),
  seer: def({
    id: 'seer',
    name: 'The Seer',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 3, selfTarget: false, verb: 'Read' },
    summary:
      'Each night you read three different players and draw a card. If any of them stands with the Werewolves the card reads Woe. Otherwise, Weal.',
  }),
  doctor: def({
    id: 'doctor',
    name: 'The Doctor',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: true, verb: 'Protect' },
    summary:
      'Each night you protect one player. If they are murdered tonight you revive them. The killer is not revealed.',
  }),
  magician: def({
    id: 'magician',
    name: 'The Magician',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, guessesRole: true, verb: 'Divine' },
    summary:
      'Each night you name a player and guess their exact role. A correct guess is confirmed to you alone.',
  }),
  duke: def({
    id: 'duke',
    name: 'The Duke',
    team: 'village',
    isRoyal: true,
    allowDuplicates: false,
    summary: 'Your vote counts three times.',
  }),
  knight: def({
    id: 'knight',
    name: 'The Knight',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    summary:
      'The first time you are voted out or killed, you return to life. If a Werewolf kills you, their identity is revealed to you. You lose this the moment any royalty dies.',
  }),
  princess: def({
    id: 'princess',
    name: 'The Princess',
    team: 'village',
    isRoyal: true,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, uses: 3, verb: 'Shield yourself with' },
    summary:
      'Three times per game (twice in a small game) you name a player. If you would die that night, they die in your place and you live. The killer is not revealed.',
  }),
  king: def({
    id: 'king',
    name: 'The King',
    team: 'village',
    isRoyal: true,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, uses: 1, verb: 'Claim the power of' },
    summary:
      'Once per game you take a player’s ability for the rest of the game. If they are Neutral or a Werewolf, they kill you. Using this reveals your role to everyone.',
  }),
  queen: def({
    id: 'queen',
    name: 'The Queen',
    team: 'village',
    isRoyal: true,
    allowDuplicates: false,
    knows: ['royalty'],
    summary:
      'All royalty is revealed to you. Anyone who receives a letter from you must spend a letter to write back.',
  }),
  prince: def({
    id: 'prince',
    name: 'The Prince',
    team: 'village',
    isRoyal: true,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, verb: 'Watch' },
    summary:
      'Each night you name a player. If that player kills you tonight, you are revived. The killer is not revealed to you.',
  }),
  spy: def({
    id: 'spy',
    name: 'The Spy',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, verb: 'Shadow' },
    day: { uses: 1, verb: 'Anonymous announcement' },
    summary:
      'Each night you shadow one player and read every letter they send or receive. Once per game, during the day, you may address everyone anonymously.',
  }),
  hunter: def({
    id: 'hunter',
    name: 'The Hunter',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, verb: 'Hunt' },
    summary:
      'Each night you may hunt and kill one player. Kill an innocent and your bow is spent for good. Kill a servant of the wolves who is not a Werewolf and you must wait until a Werewolf dies.',
  }),
  alchemist: def({
    id: 'alchemist',
    name: 'The Alchemist',
    team: 'village',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: true, uses: 1, verb: 'Transmute' },
    summary:
      'Once per game you transmute a player — yourself included — into a different random role.',
  }),

  // ─────────────────────────── Neutral ───────────────────────────
  fiend: def({
    id: 'fiend',
    name: 'The Fiend',
    team: 'neutral',
    isRoyal: false,
    allowDuplicates: true,
    knows: ['fiends'],
    summary:
      'If any Fiend is alive when the game ends, the Fiends win and every other player loses. Other Fiends are known to you.',
  }),
  jester: def({
    id: 'jester',
    name: 'The Jester',
    team: 'neutral',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, uses: 1, verb: 'Become' },
    summary:
      'Once per game you take on another player’s role and their team, and win as they would.',
  }),
  plagueVictim: def({
    id: 'plagueVictim',
    name: 'The Plague Victim',
    team: 'neutral',
    isRoyal: false,
    allowDuplicates: false,
    summary:
      'When someone kills you, you live and they become a Plague Victim instead. The plague wins when every living player carries it. Being voted out infects no one.',
  }),
  witchDoctor: def({
    id: 'witchDoctor',
    name: 'The Witch Doctor',
    team: 'neutral',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: true, verb: 'Protect' },
    summary:
      'Each night you protect one player. They die the following day instead, and the death is yours.',
  }),
  fraudster: def({
    id: 'fraudster',
    name: 'The Fraudster',
    team: 'neutral',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, uses: 1, verb: 'Forge the identity of' },
    summary:
      'You hold six letters and draw two a round, and you may sign any letter with another player’s name. Once per game you forge a player’s apparent role into a random role of the opposing team.',
  }),

  // ─────────────────────────── Werewolves ───────────────────────────
  werewolf: def({
    id: 'werewolf',
    name: 'The Werewolf',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: true,
    knows: ['wolfTeam'],
    night: { targets: 1, selfTarget: false, verb: 'Devour' },
    summary:
      'Every servant of the wolves is known to you, though not their roles. Each night you devour one player.',
  }),
  accomplice: def({
    id: 'accomplice',
    name: 'The Accomplice',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: false,
    night: {
      targets: (ctx) => Math.max(1, ctx.livingWerewolfCount),
      selfTarget: false,
      verb: 'Suspect',
    },
    summary:
      'You do not know your allies, and every ability reads you as a Villager. Each night you name as many players as there are Werewolves. Name them all correctly and you become a Werewolf.',
  }),
  assassin: def({
    id: 'assassin',
    name: 'The Assassin',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, verb: 'Assassinate' },
    summary:
      'Each night you kill one player. Kill a commoner and you must rest the next night. Kill royalty and you may take two the next night — but if neither of those two is royal, you are exposed.',
  }),
  witch: def({
    id: 'witch',
    name: 'The Witch',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: false,
    knows: ['wolfTeam'],
    night: { targets: 1, selfTarget: false, verb: 'Curse' },
    summary:
      'Every servant of the wolves is known to you, though not their roles. Each night you curse one player and their abilities fail until the next day.',
  }),
  conjurer: def({
    id: 'conjurer',
    name: 'The Conjurer',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: false,
    knows: ['wolfTeam'],
    night: { targets: 1, selfTarget: false, verb: 'Conjure upon' },
    summary:
      'Every servant of the wolves is known to you, though not their roles. Each night you conjure upon one player: one chance in three they die, one in three nothing happens, one in three they become a Fiend.',
  }),
  blackmailer: def({
    id: 'blackmailer',
    name: 'The Blackmailer',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: false,
    knows: ['wolfTeam'],
    night: { targets: 1, selfTarget: false, everyOtherRound: true, verb: 'Blackmail' },
    summary:
      'Every servant of the wolves is known to you, though not their roles. Every other night you mark a player. Unless they send a letter revealing their role to one of the wolves, they die the next night. They know they are marked, but not whom to write to.',
  }),
  maniac: def({
    id: 'maniac',
    name: 'The Maniac',
    team: 'wolf',
    isRoyal: false,
    allowDuplicates: false,
    night: { targets: 1, selfTarget: false, uses: 1, guessesRole: true, chained: true, verb: 'Name' },
    summary:
      'You do not know your allies. Once per game you name a player and guess their role. Guess right and you may name another, and another, until you are wrong. Everyone you named correctly dies by your hand.',
  }),
}

export const ALL_ROLE_IDS = Object.keys(ROLES) as RoleId[]

export const rolesOfTeam = (team: Team): RoleId[] =>
  ALL_ROLE_IDS.filter((id) => ROLES[id].team === team)

export const isRoyalRole = (id: RoleId): boolean => ROLES[id].isRoyal

/** Ability slots that get a charge counter at game start. */
export const INITIAL_CHARGES: Partial<Record<RoleId, number>> = {
  princess: 3,
  king: 1,
  alchemist: 1,
  jester: 1,
  fraudster: 1,
  maniac: 1,
  spy: 1, // the Day announcement
}

export const TEAM_LABEL: Record<Team, string> = {
  village: 'Villagers',
  wolf: 'Werewolves',
  neutral: 'Neutral',
}
