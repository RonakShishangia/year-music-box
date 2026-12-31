---
title: I was active on 16 days in 2026. I turned the year into a music box, silence included
published: false
tags: devchallenge, newyearchallenge, webdev, solana
cover_image: https://ronakshishangia.github.io/year-music-box/cover.png
---

*This is a submission for the [DEV New Year Challenge: Build Your 2026 Archive](https://dev.to/challenges/new-year-2026-12-30)*

## What I Built

My public GitHub graph for 2026 has activity on 16 days. The other 349 are empty, and 196 of those are in a row.

A normal year in review would hide that. It would show the total, 118 things done, and skip the part where nothing happened from March to October. I wanted an archive that kept the gap.

So I built a music box. The year is a strip of punched paper, one ruled column per day and one row per hour. Every public commit, pull request, release and fork is a hole. You turn the crank, the paper runs under a steel comb, and each hole plucks a note. Where there are no holes, you hear nothing, for as long as the nothing lasted.

Once I could hear it, the year had three parts:

- **Borrowed, January to March.** Nine forks of other people's projects, a shell script for clearing out `node_modules`, and one docs pull request that I managed to open twice.
- **Rest, 24 March to 5 October.** 196 blank days. At playing speed that is 33 seconds of silence.
- **Mine, October to December.** A new profile page, then [NotchDeck](https://github.com/RonakShishangia/NotchDeck), a Mac app that lives in the MacBook notch, and [TV Mirror](https://github.com/RonakShishangia/tv-mirror), which puts an iPhone or Mac screen on an Android TV. 29 December alone has 27 holes. The last three holes of the year, on 31 December, are the first commits of this music box.

I started the year collecting other people's work and ended it releasing my own. I hadn't noticed that until I saw it on paper.

## Demo

**[Play the music box](https://ronakshishangia.github.io/year-music-box/)** (sound on, about 80 seconds for the whole year)

You can press play, drag the paper, turn the crank, or step a day at a time with the arrow keys.

TV Mirror's first release, starting on [17 December](https://ronakshishangia.github.io/year-music-box/#2026-12-17). The second half drops to the bottom of the paper because it was past midnight:

![A paper strip under a steel comb, with rows of holes for 17 and 18 December](https://raw.githubusercontent.com/RonakShishangia/year-music-box/main/post/december.png)

And [30 June](https://ronakshishangia.github.io/year-music-box/#2026-06-30), day 99 of blank paper:

![The same strip in late June, with no holes at all](https://raw.githubusercontent.com/RonakShishangia/year-music-box/main/post/rest.png)

## Code

{% github RonakShishangia/year-music-box %}

You can punch your own year with `npm run collect -- <your-github-name>`.

## How I Built It

**The data.** A Node script reads GitHub's public API and writes one JSON file: date, time, kind, repository, title and link for each event. Only public activity goes in, so the strip shows what anyone could already look up. GitHub reports UTC, so the script converts times to my time zone. Without that, my late nights would play as early evenings.

**The paper.** My first idea was to make every day the same width. That fails on 29 December, where 27 holes would sit on top of each other. Real strips have a fixed smallest gap between notes, so mine does too: every day gets 40 units of paper, and every hole adds 36 more. The motor runs at a constant speed, so busy days take longer to play, and quiet days pass at six a second.

**The notes.** The hour picks the note, on a pentatonic scale so that no two hours clash. Midnight is the lowest and 11 pm the highest. A day's work climbs, and working past midnight drops you back to the bottom.

**The sound.** There are no samples. Each note is three sine waves in Web Audio. The upper two sit at 2.76 and 5.4 times the base pitch, because a struck steel bar doesn't ring in whole-number overtones, and that slight wrongness is what makes it sound like metal. Releases also sound an octave below and ring longer. Forks are quiet.

**The trigger.** Playing, dragging and cranking all go through one function that moves the paper from A to B and plucks every hole in between. A test plays the full year in steps of three different sizes and checks that all of the holes sound exactly once.

It's plain HTML, canvas and JavaScript modules, with no framework and no build step. The strip works from the keyboard as a slider, and every hole is also in a normal list with links.

<!-- SEAL-START -->
**The seal, on Solana.** You can't un-punch a hole in paper, but anyone can edit a JSON file, me included. So the strip's SHA-256 fingerprint is in a memo transaction on Solana devnet. The "Check the seal" button hashes the exact file your browser just played, reads the transaction straight from a public Solana node, and compares them. If I quietly added a commit to the blank months, the check would fail.

It has limits. It proves the file hasn't changed since I sealed it, not that every commit was a good one. And devnet can be reset, so if the transaction disappears, the page says it can't check instead of showing a green tick.

## Prize Categories

Best Use of Solana
<!-- SEAL-END -->

I used AI coding tools while building this and drafting this post. The year is my own.
