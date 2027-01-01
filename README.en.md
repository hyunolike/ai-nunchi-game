<div align="center">

[한국어](README.md) | **English** | [日本語](README.ja.md)

[![AI Nunchi Game: five robots crowd onto BTS for 1 point each, while the cat takes TWICE alone for 10 points](public/og-en.jpg)](https://ai-nunchi-game.hyunolike.dev/en/)

# AI Nunchi Game

**A two-minute game about guessing what AIs said**

### [▶ Play now](https://ai-nunchi-game.hyunolike.dev/en/)

Passed the preliminary round of the GenRank.com Development and Video Contest 2027, development track (entry 0604)

</div>

## What is it?

> "Who are the most popular K-pop artists?"

Ask six AIs the same question and most of them say BTS first. In this game, that makes BTS a poor pick: the robots rush to it too, and everyone there splits the points.

Find **a name the AIs did mention but nobody else is picking**, and you score double.

_Nunchi_ (noon-chee) is Korean for reading the room. That is the skill you need here.

The six robots do not pick at random. Each one follows **the order in which a real AI actually answered**, using answers published by [GenRank.com](https://www.genrank.com/en-us).

## How to play

<div align="center">

<img src="docs/images/screens-en.jpg" width="860" alt="Left: five robots share BTS for 1 point each while the cat takes Stray Kids alone for 12. Middle: the round review showing what each AI said first. Right: third place on the podium, where the cat evolves and earns four new stickers.">

</div>

1. **Pick a country.** Korea, Japan, USA or Latin America.
2. **Choose a card at the same time as the robots.** You are the cat. On the left, five robots crowd onto BTS and get 1 point each.
3. **Go alone for double.** Six AIs mentioned Stray Kids and only the cat picked it, so it scores 12.
4. **See what the AIs really said.** After each round you see every AI's first answer and the pick that would have been best.

### Four rules to remember

| What happens | Points |
|---|---|
| You pick a card alone | **Double** the number of AIs that said the name |
| You share a card with robots | The number of AIs that said it, **split** between you |
| No AI said the name (a dud) | **0** for the round |
| You are not sure about another card | Pick up to three per round, or **stop any time** and keep your points |

A game has three rounds, and the last one counts double.

## After the game

The result puts one name first: **"How about this one?"** It is the name you alone guessed. From there you can look it up on YouTube, a map or the web, or ask a friend about it.

## Ask in another language, get another classic

We compared the same three AIs, in the same week, on seven "best of all time" questions asked in English, Japanese and Korean. **In 12 of 21 cases the first title changed with the language.** Asked in English for the best Korean drama, all three started with _Reply 1988_. Asked in Korean, all three differed.

Each AI answered once, so some of the difference may be chance. The [full tables and method](https://ai-nunchi-game.hyunolike.dev/tongues/) are in Korean, and the counting code is [`scripts/tongues.mjs`](scripts/tongues.mjs).

## Why play again?

- **Your cat grows up.** Collect 18 stickers and it evolves through five stages. Only its looks change, so every match stays fair.
- **You can ask "What if?"** Replay the round that cost you most and see where you would have finished.
- **You can challenge a friend.** They get the same questions, and you compare picks side by side.

## Questions people ask

<details>
<summary><b>Are the robots' answers real?</b></summary>

Yes. The names and their order come from answers that GenRank.com collected from six AIs and published. Every question links to its source. The English game uses answers measured in the week of November 29, 2026.

</details>

<details>
<summary><b>Is a name better because more AIs said it?</b></summary>

No. It only means the AIs mentioned it. A dud is not a bad choice in real life either; it just did not appear in the answers to that question.

</details>

<details>
<summary><b>Is this a translation of the Korean game?</b></summary>

No. The rules are the same, but the English game has its own 70 questions, based on what AIs said when asked in English. The Korean game covers food, dramas, travel and more, and is updated when GenRank.com publishes a new week.

</details>

<details>
<summary><b>Where is my progress saved?</b></summary>

Only on your device. Nothing is stored on a server, and a challenge link carries everything it needs.

</details>

<details>
<summary><b>Can I play with a keyboard, or if colors are hard to tell apart?</b></summary>

Yes. Each color also has its own shape (♥ ▲ ● ■), and the game works with a keyboard and a screen reader. If your device is set to reduce motion, jumps and shaking are turned off.

</details>

---

## For developers

```mermaid
flowchart LR
  A[GenRank.com<br/>AI answers] --> B{Any answers<br/>missing?}
  B -->|No| C[Build the questions]
  B -->|Yes| D[Keep the last good data]
  C --> E[Game]
  C --> F[Analysis pages]
```

Built with TypeScript, Phaser and Vite, tested with Vitest and Playwright, and hosted on GitHub Pages.

You need Node.js 22 and pnpm. The data is in the repository, so no API key is required to run the game.

```bash
pnpm install
pnpm dev      # http://localhost:5180/en/
```

More detail is available in Korean: [rules, data and design](docs/how-it-works.md) and the [development guide](docs/development.md).

### GenRank.com API

All paths start with `https://www.genrank.com/api/v2`. The key is used only when data is collected. Visitors' browsers never call the API.

| Path | Used for |
|---|---|
| `GET /runs` | Checking whether a new measurement is finished |
| `GET /questions/results?slugs=…` | Each AI's answers. The order of names drives the robots, and the number of AIs is the star count |
| `GET /questions/{slug}/results?language=…&week=…` | The same question in an earlier week or another language |

### When something goes wrong

- **The API is slow, fails or returns nothing:** it is tried again, and nothing is saved if it still fails. The game keeps using the last good data.
- **The game does not load:** it reloads once by itself, then shows "The game didn't load." with a "Try again" button.
- **A friend's questions do not arrive within 5 seconds:** the game says so and lets you start fresh.
- **Graphics do not appear:** you can finish the game with the buttons alone.

If you enjoyed the game, a star on this repository would mean a lot.

## Credits

- AI answers: [GenRank.com](https://www.genrank.com/en-us). Scores are calculated by this game and are not GenRank.com rankings.
- Game engine: [Phaser](https://phaser.io) (MIT)
- Fonts: [Galmuri](https://github.com/quiple/galmuri) and [Pretendard](https://github.com/orioncactus/pretendard) (OFL 1.1)
- Share images: [resvg-js](https://github.com/yisibl/resvg-js) (MPL 2.0)
