# Rules as implemented

Twenty-six roles: 14 Villager, 5 Neutral, 7 Werewolf. There are always more roles than seats,
so most of the deck sits out any given game.

## Setup

- **5 to 16 players.** The host sets how many seats go to the Werewolf team and how many to
  Neutral; the rest are Villagers, and at least one seat is always kept for them.
- Default shape: `wolves = floor(players / 4)` (minimum 1), and 1 Neutral from 7 players, 2 from 11.
- **At least one Werewolf and one Royal** are always dealt. The Werewolf cannot be banned, and
  the five Royals cannot all be banned.
- Only **The Lovers**, **The Fiend** and **The Werewolf** may appear more than once. The Lovers
  are always dealt as a pair.
- **Royalty** means the King, the Queen, the Prince, the Princess and the Duke.

## The round

**Daytime** — open chat, then a vote. Plurality wins; a tie, or a winning "hang nobody", spares
everyone. Abstaining counts for nothing. No vote on the first day. The Duke's vote counts three
times.

**Afternoon** — everyone privately chooses their targets. A player who submits nothing abstains.

**Nighttime** — everything resolves at once, in the order below.

**The next morning** — delayed deaths (the Witch Doctor's) land before anyone speaks.

## Letters

Start with 3, draw 1 a round, and you can never hold more than 3 — unspent letters above the cap
are lost, so there is pressure to write. Every letter shows who sent it. Letters travel by day
and afternoon, never at night.

- **The Lovers** write to each other for free and without limit.
- **The Fraudster** starts with 6, draws 2, caps at 6, and may sign any letter with another
  player's name.
- **The Queen** compels a reply: anyone she writes to must spend a letter answering her before
  they may write to anyone else.
- **The Spy** reads every letter to and from one player, starting the round after they shadow them.
- A **blackmailed** player gets a "reveal my role" option on the letter they write.

## Deaths

Role reveal on death is a lobby switch, **on by default**. Role-specific reveals fire either way:
an Executioner who kills an innocent, a King who uses his power, an Assassin who botches a double
night.

## Win conditions

Checked after every death and at every phase boundary, in this order:

1. Every living player carries the plague → **the Plague wins**.
2. No living member of the Werewolf team → **the Villagers win**.
3. The Werewolf team equals or outnumbers everyone else alive → **the Werewolves win**.
4. **If any of those fired and a Fiend is still alive, that result is discarded and the Fiends
   win alone.** Every other player loses, including the team that would have won. Both Fiends win
   if either survives.
5. Nobody alive → a draw.

The Accomplice is treated as a Villager by anything that targets them, but wins with the wolves.
The Jester has no win condition of its own; it inherits whatever it copied.

---

## Villagers

| Role | Royal | Mechanic |
| --- | --- | --- |
| **The Executioner** | | Each night, publicly executes one player. If the victim was not on the wolves' side, the Executioner's role is revealed to everyone. |
| **The Lovers** | | Dealt in pairs; each knows the other. Free unlimited letters between them. When one dies the other dies of heartbreak — unpreventable, and it cascades. |
| **The Seer** | | Reads three different players. The card says **Woe** if any of them is on the wolves' side, else **Weal**. |
| **The Doctor** | | Protects one player. If they are murdered that night, they live. The killer is not revealed. |
| **The Magician** | | Names a player and guesses their exact role from the roles in this game. A correct guess is confirmed privately; a wrong one says only that the divination failed. |
| **The Duke** | ✦ | Vote counts three times. No night power. |
| **The Knight** | | Returns from death once, whether hanged or killed. A wolf killer is revealed to him. **Loses this the moment any Royal dies** — a Royal who dies in the same batch does not disarm him. |
| **The Princess** | ✦ | Three charges (two at five players or fewer). Names a player; if she would die that night, they die instead and she lives. The charge is spent by naming, not by triggering. |
| **The King** | ✦ | Once per game, takes a player's night ability permanently. If their apparent team is not Villager, they kill him. Using it reveals his role to everyone. |
| **The Queen** | ✦ | All Royalty is revealed to her. Her letters compel a paid reply. |
| **The Prince** | ✦ | Watches one player. If that player kills him that night, he is revived. He is not told who it was. |
| **The Spy** | | Shadows one player and reads their post from the next round on. Once per game, by day, addresses everyone anonymously. |
| **The Hunter** | | Hunts and kills one player. An innocent spends the bow for good. A wolf-side player who is not The Werewolf locks the bow until a Werewolf dies. A true Werewolf costs nothing. |
| **The Alchemist** | | Once per game, replaces a player's role with a random one from this game's deck. May target himself. |

## Neutral

| Role | Mechanic |
| --- | --- |
| **The Fiend** | Fiends know each other. If one is alive when the game ends, the Fiends win and everyone else loses. |
| **The Jester** | Once per game, becomes another player's role and team, and wins as they would. |
| **The Plague Victim** | When killed, the kill is voided and the killer becomes a Plague Victim instead. The plague wins when every living player carries it. Being hanged infects nobody. |
| **The Witch Doctor** | Believes and behaves as the Doctor, and reads as the Doctor to other abilities. Their "protection" kills the target the **following day** instead. Once that first death lands, their real role is revealed to them alone, and every later afternoon they may mark another. |
| **The Fraudster** | Six letters, two a round, and may sign another player's name. Once per game, sets a player's **apparent** role to a random role on the opposing team — which changes only how other abilities read them. |

## Werewolves

| Role | Mechanic |
| --- | --- |
| **The Werewolf** | Knows the whole wolf team, not their roles. Devours one player a night. |
| **The Accomplice** | Knows nobody, and every ability reads them as a Villager. Names as many players as there are living Werewolves; name them all correctly and they become a Werewolf. |
| **The Assassin** | Kills one. A commoner costs them the next night. Royal blood earns two targets the next night; if neither of those two is Royal they are publicly exposed and drop back to one, but if either is Royal the double night continues. |
| **The Witch** | Knows the wolf team. Curses one player: their abilities fail that night. They are never told. Witches resolve against the pre-night board, so two Witches can curse each other and both curses land. |
| **The Conjurer** | Knows the wolf team. One chance in three the target dies, one in three nothing happens, one in three they become a Fiend. |
| **The Blackmailer** | Knows the wolf team. Marks a player every **other** round. Unless the mark sends a role-revealing letter to someone on the wolf team, they die the next night — an ordinary kill, so a Doctor or Princess can still intervene. A reveal sent to a non-wolf wastes the letter. The mark knows they are marked but not who to write to. A satisfied reveal broadcasts their role to the whole wolf team. |
| **The Maniac** | Knows nobody, and can butcher his own pack. Once per game, names a player and guesses their role; a correct guess earns another name, and so on until he is wrong or nobody is left. Only the correctly guessed players die. The missed one survives. |

---

## Night resolution order

Everything is deterministic. All randomness comes from a seed fixed when the game is dealt, so a
night cannot be replayed for a different result.

```
0  Delayed deaths   Witch Doctor marks due this round. Expired blackmail becomes a pending kill.
1  Blocking         The Witch's curse, resolved against the pre-night board.
2  Identity         Fraudster forgery → Alchemist → Jester → King's claim → Conjurer's Fiend.
                    Skipped for anyone cursed in step 1.
2.5 Snapshot        Identity is frozen here, so information abilities read correctly even for
                    players who die tonight, and a plague conversion cannot rewrite what the
                    Seer saw.
3  Protection       Doctor; Princess arms her substitute; Prince registers his watch;
                    the Witch Doctor's counterfeit protection schedules tomorrow's death.
4  Kills collected  Werewolf, Assassin, Hunter, Executioner, Conjurer, the King's suicide,
                    expired blackmail, and each correct Maniac guess.
5  Mitigation       Per kill: plague → Princess → Doctor → Prince → Knight.
                    Redirects re-enter the queue, so cascades settle here.
6  Heartbreak       Lover chains, which nothing prevents.
7  Information      Seer, Magician, Accomplice promotion, Spy's tap, and the Executioner's,
                    Knight's, Assassin's and King's reveals.
8  Win check
```

### Apparent versus true identity

Condition checks read **apparent** identity, so the Fraudster's forgery and the Witch Doctor's
disguise work everywhere: the Seer's draw, the Magician's and Maniac's guesses, the Executioner's
innocence test, the Hunter's and Assassin's bookkeeping, the Accomplice's check, the King's team
test and the Blackmailer's "is the receiver a wolf".

Transformations copy the **true** role: the Jester becomes what its target actually is.

Two consequences worth knowing. The Accomplice always reads as a Villager, so the Seer draws
Weal on them. And because forgeries resolve at night while the Maniac guesses during the
afternoon, a forgery can only spoil his chain in a *later* round.
