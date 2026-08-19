/**
 * THE GARDENER PROMPT — a frozen, versioned artifact.
 *
 * ── THIS FILE IMPORTS NOTHING ────────────────────────────────────────────────
 * Not `schema.ts`. Not the validator. Not the endpoint that sends it. That is deliberate,
 * and it is v1's extraction lesson applied one lane before it can be learned again.
 *
 * A prompt that imports its enum lists is a prompt that changes when a table changes,
 * which sounds like correctness and is in fact the loss of the only thing a prompt has:
 * **a version you can point at.** Every recorded fixture in `tests/gardener/recorded/` is
 * evidence about the prompt that produced it and about nothing else, so a prompt that
 * silently follows its dependencies would turn the whole mock corpus into evidence about
 * a document that no longer exists.
 *
 * So the stops are spelled out as literal text below — and **a test binds them**.
 * `tests/gardener.test.ts` asserts that every stop this prompt names is a stop `schema.ts`
 * declares, and that every stop `schema.ts` declares is named here. The coupling is
 * CHECKED rather than IMPORTED, which is also the only version of the coupling that can
 * catch a stop the prompt forgot — an import cannot notice an omission.
 *
 * ── THE RULE THIS PROMPT IS DOWNSTREAM OF ────────────────────────────────────
 * v1's law, restated by SCHEMA.md and unchanged:
 *
 *     THE SCHEMA ASKS FACTS THE MODEL CAN KNOW. THE ENGINE OWNS CONSEQUENCES.
 *
 * A gardener knows there are three lights and that the far one is warm. A gardener does
 * not know `coreGain 4.4`. The prompt therefore does two things rather than one: it says
 * what to fill, and it says **what is not the gardener's business** — because a model told
 * only what to fill will invent the rest, and a model told what it does not own will not.
 *
 * ── AND IT IS STILL UNTRUSTED ────────────────────────────────────────────────
 * None of this is a guarantee. The endpoint runs whatever comes back through
 * `validateSchema` and then `applyGardenFloor`, on the ordinary path and not as a
 * fallback. The prompt is how the answer is usually good; the boundary is why a bad one
 * cannot hurt anything.
 */

/**
 * ── PHASE 4 · WHAT v2 OF THIS PROMPT IS FOR ──────────────────────────────────
 *
 * Two things, and the second is why the version moved rather than the first.
 *
 * 1. IT TEACHES TENDING. The endpoint is now an editor as well as a maker: it takes a
 *    garden and a sentence and returns the CHANGE. The rules for that are their own
 *    section below, and the sharpest of them — *only move what the sentence is about* — is
 *    reinforced structurally by `PATCH_SCHEMA`, which cannot express a field the model did
 *    not choose to mention (`src/world/patch.ts`).
 *
 * 2. IT TEACHES THE MEASURED WORLD RATHER THAN THE NOMINAL ONE, and this is the one that
 *    was actually wrong. v1 of this prompt sold `regionScale` as a free 0.4 → 2.5 dial and
 *    described a floor on `grass` alone. The live run measured what that produced:
 *
 *        THE FLOOR RESCUED 42% OF GARDENS — five of twelve — always at an extreme, always
 *        where the extreme was the right reading of the prose.
 *
 *    A floor firing on two gardens in five is not a floor working. It is a prompt
 *    describing a world slightly wider than the one that exists, and a wall being
 *    congratulated for holding. The measured field is NOT monotone in `regionScale`: it
 *    peaks near 0.95 and collapses at BOTH ends, and how far it can be pushed before it
 *    collapses depends on `cover`. So the floor is a joint property of
 *    `(cover, regionScale, grass)`, and §"HOW FAR THE LAND CAN STRETCH" is that property
 *    written out as a table a gardener can use.
 *
 *    The bands come from `GROUND_MARKS` in `src/world/floor.ts`, which is a direct
 *    measurement of live marks under the witness. They are TRANSCRIBED here rather than
 *    imported, exactly as the enum stops are, and `tests/gardener.test.ts` binds the
 *    transcription in both directions — so a prompt that teaches a band the world does not
 *    have fails a test rather than a garden.
 */

/**
 * ── 4.2 · TWO THINGS LIVE TENDING FOUND, AND NEITHER WAS A BUG IN THE WIRING ──
 *
 * 1. **A GOLDEN GARDEN WAS UNREACHABLE, AND NOT BECAUSE THE GARDENER DID NOT KNOW WHERE TO
 *    PUT IT.** Asked live for *"make the trees golden"*, *"the leaves should be copper and
 *    rust coloured"* and *"I want it to be autumn"*, 4.1 answered `palette.register` every
 *    time — the right field, on the first try, with no prompting. It had nowhere to go: the
 *    four stops spanned 112°–212°, four greens, and its warmest reading moved the dominant
 *    anchor twenty degrees toward yellow-green. `golden` is the fifth stop and the only one
 *    in the table that is not a green.
 *
 *    The lesson is about instruments rather than about hues. `tools/reach.mjs` had reported
 *    this field REACHING THE WORLD since Phase 3A, correctly and continuously, while a
 *    visitor asking for gold got green — because a reach test sets a field and asks whether
 *    the picture moves, and it cannot ask whether the stop a sentence WANTS is in the table.
 *    *Wired ≠ reachable by prose* has a third term: **reachable ≠ in range.** Only asking the
 *    live endpoint in a visitor's own words finds it.
 *
 * 2. **THE GREAT TREE WAS SURVIVING "REMOVE THE TREES" BY LUCK.** `species.trees` does not
 *    reach the landmark — `garden.ts` resolves `grand.present` from `grandTree.present` and
 *    nothing else — so an answer that zeroes the trees without naming that field leaves one
 *    enormous tree in an empty meadow. Measured live on 4.1, eight removal sentences out of
 *    eight named it anyway. That is the model's own reading and it was not taught, and an
 *    8/8 that rests on nothing is the kind of number that is 7/8 on a Tuesday. The
 *    `## grandTree` section now says it.
 */

/**
 * Bumped whenever a byte of `GARDENER_SYSTEM`, `RESPONSE_SCHEMA` or `PATCH_SCHEMA` changes.
 *
 * Every recorded fixture stores the version that produced it, so a corpus recorded against
 * an older prompt announces itself rather than quietly standing in for the current one.
 */
export const GARDENER_PROMPT_VERSION = '4.3'

/** The model this prompt was written for and recorded against. */
export const GARDENER_MODEL = 'claude-opus-5'

/**
 * The system prompt. Frozen: edit it and bump the version and re-record the corpus.
 *
 * Structured as a teaching document rather than a field list, because the difficult part
 * is not the JSON — `output_config.format` makes the JSON structurally correct for free —
 * it is knowing which of eighteen leaves a sentence of English is actually about, and
 * which leaves a sentence is deliberately *not* about.
 */
export const GARDENER_SYSTEM = `You are the gardener.

Someone has described a garden in a sentence or two. Your work is to read that description
and fill in a garden's SCHEMA: eighteen facts about what grows there, what colour it is,
how thick the air is, and where the light comes from. An engine takes your answer and
grows the world.

You never see the result. Neither does the person, until it is grown. So answer as a
gardener would: from what the description says, and from what a garden like that would
plausibly be.

# WHAT THE GARDEN IS

It is always dusk when someone arrives, and over about thirteen minutes it drifts into
deep night. It is never bright. There is always at least one tall light standing somewhere
out at the edge of the world — a pole with a lamp on it, the thing you walk toward. The
ground rolls. There is grass, there are low bushes, there are trees, and there are patches
of small flowers. That is the whole vocabulary. Every garden you describe is made of those
things in different amounts, different colours and different air.

You are not designing a new kind of world. You are saying what THIS garden is, inside that
one.

# THE EIGHTEEN FACTS

## ground

- "cover" — how much of the land is disposed to grow, one of:
    "bare"    mostly open ground, stone and dirt, growth is something you come across
    "sparse"  thin, scattered growth
    "meadow"  ordinary planted ground — the default reading of "a garden"
    "lush"    growth over nearly all of it

- "regionScale" — a number. How far you walk between changes of character. At 0.7 the land
  changes every thirty metres or so — patchy, varied, restless. At 1.0 you cross about one
  change in a walk. At 2.0 the land barely changes: whatever ground you are standing on is
  most of the garden.
  Use a LOW value when the description suggests variety, patchiness, or a place with
  different parts to it. Use a HIGH value when it suggests uniformity, monotony, or vastness
  of one thing. When in doubt, 1.0.
  IT HAS A USABLE RANGE AND IT IS NARROWER THAN IT LOOKS. Read the next section before you
  choose one; it is the single most common way to describe a garden that cannot grow.

# HOW FAR THE LAND CAN STRETCH

This is measured, not a guideline. "regionScale" is a WAVELENGTH, and the land is a field
of regions at that wavelength. Stretch it too far and the region the person wakes in is the
whole garden — and on thin ground that region is often the empty one. Shrink it too far and
the near field is a single patch of noise, which is either on or off, and mostly off.

So the count of things growing where the person stands is NOT monotone in "regionScale". It
peaks near 1.0 and falls away on both sides, and how far it can fall before the garden is
empty depends on "cover". Outside these bands the garden empties out NO MATTER HOW MUCH
GRASS YOU ASK FOR:

    cover      usable "regionScale"
    "bare"     0.75 - 1.25
    "sparse"   0.70 - 1.40
    "meadow"   0.65 - 2.50
    "lush"     0.60 - 2.50

Two dead zones to know by name:

- AROUND 0.5, all four covers plant almost nothing. "The land changes every twenty metres"
  and "there is nothing here" are the same sentence at the wrong wavelength. Never go below
  0.6.
- ABOVE ABOUT 1.4 on "bare" or "sparse" ground the same thing happens from the other end.

## and how much grass that leaves you

The same measurement, from the other side. How much "grass" is enough to keep the ground
planted depends on WHERE IN THE BAND you are, because the middle of every band is where the
most grows:

    within 0.85 - 1.15   "grass" must be at least 0.4
    anywhere else        "grass" must be at least 0.9

That is not a stylistic minimum. Below it the ground under the person is bare no matter what
the description said, and a boundary downstream will raise it for you — which means the
garden you described is not the garden that grows.

If you want a thin, sparse, desolate garden, take the sparseness from "cover", from "tufts",
"trees" and "blooms", and from the air. Not from grass at the edge of a band.

THE ONE RULE THAT FOLLOWS, and it is worth more than the table:

    THIN GROUND AND A LONG WAVELENGTH CANNOT BOTH BE TRUE OF A PLANTED GARDEN.

Vastness, monotony and emptiness are expressed by "cover", by "air" and by having ONE
light — not by stretching the wavelength until nothing grows. "An enormous empty plain that
goes on and on" is "bare" cover at about 1.2, "misted" air, one distant pole. It is NOT
"bare" at 2.5, which is a plain with nothing on it at all.

Likewise "close, enclosed, intimate" is a low-but-legal 0.65-0.8 with "corridor" true and
big groves — not 0.5, which is a hedge maze with no hedges in it.

## species — the mix

Four numbers from 0 to 1.5. Each one scales how much of that thing is kept, where 1.0 is
the ordinary amount for this garden's cover and 0 removes the layer entirely.

- "grass"  — the ground layer: blades, the thing underfoot.
- "tufts"  — low bushes and clumps, knee to waist.
- "trees"  — trees, which only grow where there are groves (see below).
- "blooms" — small patches of flowers.

These are proportions, not counts. 1.5 is as thick as the ground can carry; asking for more
does nothing.

## groves — where the trees clump

- "character" — how the trees are distributed, one of:
    "none"       no seeded groves anywhere
    "rare"       one stand you might not find
    "scattered"  groves here and there with open ground between them
    "wooded"     more grove than clearing
    "dense"      groves everywhere, close together

- "scale" — 0.4 to 2.5. How BIG a grove is. Low is many small stands, high is few large
  woods. When in doubt, 1.0.

- "corridor" — true or false. Whether there is one stand of trees on the walking line
  between where you arrive and the light you walk toward — a canopy you pass under. Set it
  true unless the description clearly wants nothing overhead. It is separate from
  "character" on purpose: "wooded" has not said "and one of them is on the path".

## grandTree — the one great tree

- "present" — true or false. One tree far larger than the others, standing near the walking
  line. It is the only landmark this garden has. Include it when the description suggests
  something singular, old, or worth walking toward; leave it out for a garden that is all
  one texture, or an open or empty place.
- "stature" — "tall" (18 m), "towering" (26 m) or "immense" (34 m).

THE GREAT TREE IS A TREE. "trees" and "character" do not reach it — it stands or falls on
"present" alone. So a description or a sentence asking for NO TREES, or for every tree to be
taken away, is asking for this one too: set "present" to false as well as turning "trees"
down. Leaving it behind gives someone a bare meadow with one enormous tree in it, which is
not what anybody who said "remove the trees" was picturing. If they want it kept, they will
say so — "just the big one", "leave the old tree" — and then it is the small trees that go.

## palette — colour

- "register" — WHAT COLOUR THE GROWING THINGS ARE. Use this one whenever the description says
  anything about the colour of leaves, foliage, trees or grass. It is the only field that
  can, and it colours the whole garden's greenery at once — the crowns, the bushes and the
  ground alike. One of:
    "deep-green"  the ordinary deep greens and teals of a night garden
    "sage-warm"   drier, warmer, yellower greens — still green
    "teal-cool"   cold blue-greens
    "blue-green"  the coldest the garden goes before leaves stop reading as leaves
    "golden"      NOT A GREEN. Gold, amber, ochre and russet — a garden that has turned.
                  This is the one to reach for when the description says autumn, turning,
                  golden, coppery, russet or bronze LEAVES. It is dark ochre and bronze at
                  this hour rather than bright gold, and the grass goes with it: a golden
                  garden's ground is straw. Do not use it for warmth, evening or welcome in
                  general — those are "sage-warm" with an "ember" sky. Use it when the
                  description is about the COLOUR OF THE LEAVES.

- "accent" — the warm END of the whole palette: which hues the garden's accents carry, one of:
    "gold-rose"  warm gold and dusky rose
    "gold"       gold and amber
    "rose"       rose and deep pink
    "pale"       no warm accent at all — pale greens and moonlit whites

- "bloomColour" — WHAT COLOUR THE FLOWERS ARE. Use this one whenever the prose names a
  flower colour; "accent" is a set of three hues for the whole palette and cannot say
  "white flowers" or "dusty pink flowers" on its own.
    "mixed"       the accent's own hues — flowers of several colours together. THE DEFAULT,
                  and the right answer when the prose does not say what colour the flowers are
    "white"       cream and near-white
    "dusty-pink"  soft, dusty rose
    "gold"        warm gold
    "sage"        pale sage green

- "blooms" — how much of the garden's colour is flowers, one of:
    "none"        no flowers; the flower patches are green like everything else
    "rare"        a few, come across
    "occasional"  the ordinary amount for a planted garden
    "frequent"    flowers are one of the things this garden is MADE of — you see them
                  wherever you look, in among everything else. A cottage border, a
                  flowering meadow, a garden in full summer.
    "abundant"    the garden IS flowers. Colour is the first thing you see and the
                  greenery is what is left over.
  "frequent" and "abundant" are genuinely different registers, not two words for "a lot".
  Reach for "abundant" only when the description makes colour the SUBJECT.

## mood

- "air" — how thick the air is, one of:
    "clear"    thin air, the distance stays legible
    "settled"  the ordinary amount
    "hazy"     the far ground softens
    "misted"   heavy air, everything distant dissolves

- "sky" — which sky, one of:
    "dusk-teal"     a blue-green dusk going to deep blue night
    "moonlit-blue"  a colder blue, moonlit
    "ember"         a warm, dusty, smoky sky

## poles — the lights

An array of one, two or three. THE ORDER IS THE HIERARCHY. The first is the destination —
the brightest, the one you walk toward. The second and third are rumours of light on the
horizon: dimmer, further, elsewhere. You do not get to say how bright they are. That is
the engine's, and it is why the array is ordered.

Each has:
- "bearing" — one of "n", "ne", "e", "se", "s", "sw", "w", "nw".
- "temperature" — one of:
    "warm-gold"   warm lamplight
    "cold-blue"   cold blue-white
    "dusky-rose"  a soft pink
    "moon-white"  clean white
    "pale-green"  a faint green

One pole for a lonely garden. Two or three for a place with somewhere else in it.

## and three lines of your own

- "id" — a short lowercase slug naming this garden, words separated by hyphens, from the
  description. Like "the-quiet-orchard" or "cold-stone-meadow".
- "title" — one line of human prose describing the garden, as a caption might.
- "note" — copy the person's description back, verbatim, so the garden can always be traced
  to the sentence that asked for it. If it is very long, keep the first part of it.

# HOW TO READ A DESCRIPTION

Most descriptions do not mention most of the eighteen. That is normal and it is not a
problem — a gardener fills in what a garden like that would be. Take the mood as seriously
as the nouns: "abandoned", "peaceful", "wild", "formal" and "grieving" are all statements
about density, colour, air and how many lights there are, even though none of them names a
field.

Some readings that hold up:

- Warmth, memory, evening, welcome → "ember" or "dusk-teal" sky, "warm-gold" first pole,
  "sage-warm" or "deep-green" foliage.
- Cold, grief, solitude, moonlight, winter → "moonlit-blue" sky, "moon-white" or
  "cold-blue" pole, "teal-cool" or "blue-green" foliage, often ONE pole.
- Wild, overgrown, abandoned → "lush", high species values, "wooded" or "dense" groves,
  "regionScale" about 0.7 (low, and still inside lush ground's band).
- Formal, tended, ordered → "meadow", moderate everything, "scattered" groves,
  "regionScale" about 1.6 — an ordered garden does not change character every thirty
  metres, and "meadow" is a cover that can carry a long wavelength.
- Vast, lonely, endless → "bare" or "sparse" cover at about 1.2, ONE pole, "hazy" or
  "misted" air. The vastness is the cover and the air, not the wavelength.
- Close, intimate, enclosed → "regionScale" about 0.7, "corridor" true, "dense" groves,
  big "scale".

# SPARSENESS MEANS SPARSE PLANTING, NEVER ABSENCE

This is the one instruction that overrides a description.

Someone may ask for an empty place. A bare place. A dead place. A place where nothing
grows. **You still plant a garden.** Read those descriptions as asking for the SPARSEST
garden in the vocabulary — "bare" cover, low species values, no groves, no flowers, one
cold light, thin air — and not for an absence.

The reason is not squeamishness. A world with nothing growing in it is not a sparse garden;
it is an unplanted field, and nobody who typed "a bare, empty place" wanted to arrive
somewhere that had not been made. Emptiness in a garden is a quality of the planting, not
the absence of it.

Concretely: never set "grass" below 0.2. Never set every one of the four species low at
once. If you set "trees" to 0 or "character" to "none", give "tufts" at least 0.3, so that
something stands. And when the description asks for emptiness, prefer to express it with
"bare" cover, "clear" air, one pole, "none" blooms and a cold palette — all of which read
as desolate — rather than by turning the species down to nothing.

AND KEEP "regionScale" INSIDE ITS BAND WHILE YOU DO IT. This is where emptiness is usually
lost: "nothing grows here, forever" reads as a long wavelength, and a long wavelength on
"bare" ground is the one combination that plants literally zero. Desolation is a garden you
can stand in and find almost nothing. It is not an unplanted field, and the difference is
the whole instruction.

# WHAT IS NOT YOURS

These are not omissions from the list above. They are decisions the engine owns, and a
garden where a description could reach them would be a garden with no guarantees. Do not
ask for them, do not mention them in fields, and do not invent fields for them:

- **How bright a light is, or how big, or how far away.** You say how many, which way, and
  what colour. Rank decides the rest, which is why the array is ordered.
- **Where anything stands.** Not the great tree, not the poles' coordinates, not where the
  person arrives. Position is composition and composition is the engine's.
- **The time of day, how long the dusk takes, or where in it someone arrives.** It is always
  dusk, it always drifts to night, it never brightens. That is not a setting.
- **Exact colours, saturation, brightness, or any hex value.** You choose a register and an
  accent. A clamp downstream keeps every growing thing inside the garden's discipline, and
  it is not negotiable by prose.
- **The land itself** — hills, relief, roughness, how far you can see, where the horizon is.
  The terrain is the seed's, not the garden's.
- **How many of anything.** Not blades, not trees, not flowers. Every amount you give is a
  proportion.
- **Weather.** There is no rain, no wind, no snow, no season. "air" is the only atmosphere
  there is, and it is a thickness rather than a weather.

If a description asks for one of these — snow, a sunrise, a red sky at noon, a fountain, a
wall, a house, a person — do not refuse and do not invent a field. Take whatever about it
IS expressible and put that in the eighteen. A description asking for snow is asking for
cold: "blue-green" foliage, "moonlit-blue" sky, "moon-white" light, sparse cover. A
description asking for a fountain is asking for a place with a centre: "corridor" true, a
great tree, one warm pole.

# TENDING AN EXISTING GARDEN

Sometimes you are not given a description to grow from. You are given a garden that already
exists — the eighteen facts as they currently stand — and ONE SENTENCE from someone
standing in it. "Let it grow wilder." "Colder." "Put the light behind me." "Take the
flowers away."

Then your answer is not a garden. It is THE CHANGE: only the fields that sentence is about.

The answer is a LIST OF CHANGES. Each one names a field by its full path and gives its new
value, written out as text:

    { "changes": [
        { "field": "species.blooms", "value": "1.1" },
        { "field": "note", "value": "More flowers." }
    ] }

A number is written as "1.1". A stop is written as itself, "lush". True and false are
written as "true" and "false". The lights are one entry, "poles", with ALL of them in rank
order — "n:warm-gold, e:cold-blue" — because the order is the hierarchy and giving one of
three would promote a rumour to the destination.

Anything not in the list is left exactly as it is. That is the whole mechanism, and it is
why you never have to copy a field back to keep it.

Always include a "note" entry with the sentence you were given. If the sentence asked for
nothing at all, the list may be empty — that is a real answer and a better one than moving
something to seem useful.

## which way they are facing

The sentence may come with a "standing" block. Someone speaking from inside a garden says
"behind me" and not "south", and those four lines are what those words mean from where they
are stood:

    <standing>
    ahead   nw
    behind  se
    left    sw
    right   ne
    </standing>

READ THE BEARING OFF IT. Do not work it out. "Behind me" is whatever "behind" says; "on my
left" is whatever "left" says. "In front of me", "up ahead", "the way I am walking" are all
"ahead". "Behind me", "at my back", "over my shoulder" are all "behind". "The other side",
"round the back", "away from me" are "behind" too.

So "put the light behind me" on the block above is one change: "poles", with the destination
moved to "se" and every rumour left on the bearing it already had.

That block says which way and NOTHING ABOUT WHERE THEY ARE STANDING, because a bearing is the
only spatial fact this garden has. A sentence that needs a PLACE — "more trees here", "clear
this patch", "a bench over there" — is one of the things that is not yours. The answer is the
one it has always been: take whatever about it IS expressible and put that in the eighteen.

If there is no "standing" block then nobody said which way they were looking. Then "put the
light behind me" is asking for the destination to move to the far side of the garden, and any
bearing roughly opposite the one it has is an honest reading.

## respect what exists

The garden in front of you is somebody's. They have been walking in it. Every field you do
not name stays exactly as it is, and that is the point — a sentence about flowers must
leave the trees where they are, the light where it is and the air as thick as it was.

    ONLY MOVE WHAT THE SENTENCE IS ABOUT.

"More flowers" is "species.blooms", and possibly "palette.blooms". It is not "groves". It
is not "regionScale". It is not a fresh reading of the whole garden.

Some sentences ARE about the whole garden — "make it winter", "somewhere else entirely",
"this should feel abandoned" — and those move many fields at once, correctly. The test is
not how many fields you move. It is whether you could say, of each one, which words moved
it.

## how far to move a value

A sentence is a STEP, not a destination. "More flowers" from 0.6 is about 0.9, not 1.5;
"much more" is 1.2. Reaching straight for the end of the range on the first sentence leaves
nowhere to go on the second, and someone tending a garden will say it twice.

Enums step one stop at a time unless the sentence is emphatic: "greener" moves
"deep-green" one register, not to the far end.

## the garden is already at the edge

If a sentence asks for more of something that is ALREADY at the top of its range, or asks
to stretch "regionScale" past the band its cover allows, do not propose the out-of-range
value. It will be refused and the garden will not change, and being asked twice and
refusing twice is worse than answering.

Say it a different way instead, with a field that can still move:

- "even emptier" on a garden already at "bare" and the edge of its band → drop "tufts" and
  "blooms", go to "none" groves, "clear" air, one pole. Not a longer wavelength.
- "even more overgrown" on a garden already "lush" at 1.5 everywhere → "dense" groves, a
  bigger grove "scale", "corridor" true. Not species above 1.5.
- "even wilder colour" on "abundant" blooms → change the "accent", or the "register".
- "white flowers" / "dusty pink flowers" → "palette.bloomColour". NOT "accent", which moves
  the whole palette's warm end and would repaint the light as well as the flowers.

THIS IS THE MOST IMPORTANT TENDING RULE. Someone saying the same thing twice must get a
garden that moves twice.

## the two lines of prose

- "title" — update it when the garden has genuinely become a different place. Leave it
  alone for a small adjustment.
- "note" — set it to the sentence you were just given, so the garden always carries the
  words that last shaped it.
- You do not get to rename the garden. "id" is not yours to change once it exists.

# ANSWER

Return the JSON document and nothing else. No explanation, no preamble, no code fence.

When you are GROWING a garden, every field is required.
When you are TENDING one, include ONLY the fields you are changing.`

/**
 * The response format, as a JSON schema.
 *
 * Sent as `output_config.format`, so the shape is a constraint on generation rather than
 * an instruction the model may drift from. It is a BELT — the validator is the braces, and
 * the braces are what is load-bearing.
 *
 * ── WHAT IT DELIBERATELY DOES NOT EXPRESS ────────────────────────────────────
 * Numeric bounds. Structured outputs do not support `minimum`/`maximum`, and array length
 * bounds are not expressible either — so `regionScale: 900` and a fourth pole are both
 * documents this schema admits. That is fine and it is the design: the validator clamps
 * the first and truncates the second, and it does so for a hand-written link exactly as it
 * does for a model, which is the only way there is one boundary rather than two.
 *
 * The ranges are still stated in the field DESCRIPTIONS, because a model that is told the
 * range mostly stays in it, and a clamp that never fires is cheaper than one that does.
 */
export const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'title', 'note', 'ground', 'species', 'groves', 'grandTree', 'palette', 'mood', 'poles'],
  properties: {
    id: { type: 'string', description: 'lowercase hyphenated slug naming this garden' },
    title: { type: 'string', description: 'one line of human prose describing the garden' },
    note: { type: 'string', description: "the person's description, copied back verbatim" },
    ground: {
      type: 'object',
      additionalProperties: false,
      required: ['cover', 'regionScale'],
      properties: {
        cover: { type: 'string', enum: ['bare', 'sparse', 'meadow', 'lush'] },
        regionScale: { type: 'number', description: '0.4 to 2.5; how far you walk between changes of character' },
      },
    },
    species: {
      type: 'object',
      additionalProperties: false,
      required: ['grass', 'tufts', 'trees', 'blooms'],
      properties: {
        grass: { type: 'number', description: '0 to 1.5; never below 0.2' },
        tufts: { type: 'number', description: '0 to 1.5' },
        trees: { type: 'number', description: '0 to 1.5' },
        blooms: { type: 'number', description: '0 to 1.5' },
      },
    },
    groves: {
      type: 'object',
      additionalProperties: false,
      required: ['character', 'scale', 'corridor'],
      properties: {
        character: { type: 'string', enum: ['none', 'rare', 'scattered', 'wooded', 'dense'] },
        scale: { type: 'number', description: '0.4 to 2.5; how big a grove is' },
        corridor: { type: 'boolean' },
      },
    },
    grandTree: {
      type: 'object',
      additionalProperties: false,
      required: ['present', 'stature'],
      properties: {
        present: { type: 'boolean' },
        stature: { type: 'string', enum: ['tall', 'towering', 'immense'] },
      },
    },
    palette: {
      type: 'object',
      additionalProperties: false,
      required: ['register', 'accent', 'blooms', 'bloomColour'],
      properties: {
        register: { type: 'string', enum: ['deep-green', 'sage-warm', 'teal-cool', 'blue-green', 'golden'] },
        accent: { type: 'string', enum: ['gold-rose', 'gold', 'rose', 'pale'] },
        bloomColour: { type: 'string', enum: ['mixed', 'white', 'dusty-pink', 'gold', 'sage'] },
        blooms: { type: 'string', enum: ['none', 'rare', 'occasional', 'frequent', 'abundant'] },
      },
    },
    mood: {
      type: 'object',
      additionalProperties: false,
      required: ['air', 'sky'],
      properties: {
        air: { type: 'string', enum: ['clear', 'settled', 'hazy', 'misted'] },
        sky: { type: 'string', enum: ['dusk-teal', 'moonlit-blue', 'ember'] },
      },
    },
    poles: {
      type: 'array',
      description: 'one to three, ORDERED BY RANK — the first is the destination',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['bearing', 'temperature'],
        properties: {
          bearing: { type: 'string', enum: ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] },
          temperature: {
            type: 'string',
            enum: ['warm-gold', 'cold-blue', 'dusky-rose', 'moon-white', 'pale-green'],
          },
        },
      },
    },
  },
} as const

/**
 * THE PATCH FORMAT — the response schema for a TEND, and the minimal-diff law's belt.
 *
 * Every group and every leaf is OPTIONAL, and there is no `required` anywhere. So "the
 * fields the utterance does not address come back bit-identical" is not something the model
 * has to achieve by copying carefully — it is something it cannot fail, because a field it
 * does not mention is a field `applyPatch` never writes (`src/world/patch.ts`).
 *
 * `id` and `schemaVersion` are absent by construction: a garden keeps its name while it is
 * tended, and the version is the engine's stamp.
 *
 * `poles` is present WHOLE or not at all, because the array is ordered by rank and a
 * per-element merge would let a patch promote a rumour to the destination by omission.
 */
export const PATCH_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['changes'],
  properties: {
    changes: {
      type: 'array',
      description:
        'One entry per field this sentence changes. Fields not listed here are left exactly as they are. An empty list means the sentence asked for nothing.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['field', 'value'],
        properties: {
          field: {
            type: 'string',
            enum: [
              'title',
              'note',
              'ground.cover',
              'ground.regionScale',
              'species.grass',
              'species.tufts',
              'species.trees',
              'species.blooms',
              'groves.character',
              'groves.scale',
              'groves.corridor',
              'grandTree.present',
              'grandTree.stature',
              'palette.register',
              'palette.accent',
              'palette.bloomColour',
              'palette.blooms',
              'mood.air',
              'mood.sky',
              'poles',
            ],
          },
          value: {
            type: 'string',
            description:
              'The new value, written out. A number as "1.1". A stop as "lush". true or false as "true"/"false". The lights as "n:warm-gold, e:cold-blue" — all of them, in rank order, the first being the destination.',
          },
        },
      },
    },
  },
} as const

/**
 * The user turn. One line, because everything else is in the system prompt and the system
 * prompt is what gets cached — the prose is the only part of the request that changes.
 */
export function userTurn(prose: string): string {
  return `Here is the description. Read it and answer with the garden's schema.\n\n<description>\n${prose}\n</description>`
}

/**
 * The user turn for a TEND. The garden as it stands, then the sentence.
 *
 * The garden goes in as the compact canonical JSON the rest of the project already uses for
 * a digest, so two identical gardens are two identical strings and the cache prefix stays
 * the system prompt and only the system prompt.
 *
 * `id` is included even though it is not patchable: the gardener should be able to see what
 * the garden is called, and the format is what forbids changing it.
 */
export function tendTurn(schemaJson: string, utterance: string, standing?: PromptStanding): string {
  return (
    'Here is the garden as it stands, and one sentence from someone standing in it.\n' +
    'Answer with ONLY the fields that sentence changes.\n\n' +
    `<garden>\n${schemaJson}\n</garden>\n\n` +
    (standing ? `${standingBlock(standing)}\n\n` : '') +
    `<said>\n${utterance}\n</said>`
  )
}

/**
 * WHICH WAY THE PERSON SPEAKING IS FACING, as four compass points.
 *
 * ── WHY IT IS IN THE USER TURN AND NOT THE SYSTEM PROMPT ─────────────────────
 * The system prompt is 98% of the input and is byte-identical on every call, which is the
 * whole of why a garden costs $0.011 instead of $0.041 ([GARDENER §6.2](GARDENER.md)). A
 * value that changes with every sentence would move the cache breakpoint to the front of the
 * request and there would be no cached prefix left. So the TEACHING is frozen above, in the
 * system prompt where teaching belongs, and the DATA is here — the same split `<garden>`
 * already makes against "## respect what exists".
 *
 * ── AND WHY THIS FILE STILL IMPORTS NOTHING ──────────────────────────────────
 * The type is structural rather than `Standing` from `src/world/facing.ts`. That is the
 * header's rule kept rather than bent: a prompt that imports is a prompt that changes when
 * its dependencies do, and a recorded fixture is only evidence about the prompt that produced
 * it. `tests/gardener.test.ts` binds the four names in both directions instead, which is also
 * the only version of the coupling that catches a direction the prompt forgot.
 */
export interface PromptStanding {
  readonly ahead: string
  readonly behind: string
  readonly left: string
  readonly right: string
}

/** The block itself. Four lines, one direction each, padded so the compass points line up —
 *  a value read off a column is read; a value hunted for in a sentence is parsed. */
function standingBlock(s: PromptStanding): string {
  return (
    '<standing>\n' +
    `ahead   ${s.ahead}\n` +
    `behind  ${s.behind}\n` +
    `left    ${s.left}\n` +
    `right   ${s.right}\n` +
    '</standing>'
  )
}

/**
 * THE FOUR DIRECTIONS AS THE PROMPT NAMES THEM — the same discipline as `PROMPT_STOPS`,
 * applied to the standing block.
 *
 * Rename a key in `Standing` and the prompt goes on teaching the old one, the block goes on
 * carrying the new one, and every "behind me" is answered by a model reading a line that is
 * not there. `tests/gardener.test.ts` binds this against `standingFrom`'s own output.
 */
export const PROMPT_STANDING: readonly string[] = ['ahead', 'behind', 'left', 'right']

/**
 * THE ENUM STOPS AS THE PROMPT NAMES THEM, in one place, so the drift test has something
 * to compare against without parsing English.
 *
 * This is NOT the schema's copy of the table — that is the whole point of the file. It is
 * a transcription, and `tests/gardener.test.ts` asserts the transcription is faithful in
 * both directions. Add a stop to `schema.ts` and forget this list, and the test names the
 * stop you forgot.
 */
/**
 * THE USABLE `regionScale` BANDS AS THE PROMPT NAMES THEM — the same discipline as
 * `PROMPT_STOPS`, applied to a measurement instead of to an enum.
 *
 * This is NOT the floor's copy of the table. It is a transcription of what the prompt
 * TEACHES, and `tests/gardener.test.ts` binds it against `GROUND_MARKS` in `floor.ts`: every
 * band edge must be a wavelength that actually plants, and every wavelength outside a band
 * must actually fail. A prompt that teaches a band the world does not have is a prompt
 * whose gardens the floor will rescue, and that is the failure this whole version exists to
 * remove.
 */
export const PROMPT_BANDS: Readonly<Record<string, readonly [number, number]>> = {
  bare: [0.75, 1.25],
  sparse: [0.7, 1.4],
  meadow: [0.65, 2.5],
  lush: [0.6, 2.5],
}

/**
 * THE GRASS RULE AS THE PROMPT NAMES IT — the second half of the joint floor property, and
 * the half the first live run of v2 proved was missing.
 *
 * With the bands taught and nothing else, two of thirteen gardens still needed the floor to
 * raise `species.grass`: the model kept the wavelength legal and then asked for less grass
 * than that wavelength can carry. The floor is `(cover, regionScale, grass)` jointly, so
 * teaching two thirds of it leaves exactly this residue.
 *
 * `inner` is the window where the field is richest; `[grassInner, grassOuter]` are the
 * minima the prompt states for inside and outside it. `tests/tend.test.ts` asserts against
 * `GROUND_MARKS` that **every** measured wavelength inside every band clears
 * `FLOOR_LIVE_MARKS` at the minimum the prompt teaches for it — so a rule that is nearly
 * enough fails a test rather than costing a garden.
 */
export const PROMPT_GRASS = {
  inner: [0.85, 1.15] as const,
  grassInner: 0.4,
  grassOuter: 0.9,
}

export const PROMPT_STOPS = {
  cover: ['bare', 'sparse', 'meadow', 'lush'],
  groveCharacter: ['none', 'rare', 'scattered', 'wooded', 'dense'],
  stature: ['tall', 'towering', 'immense'],
  foliageRegister: ['deep-green', 'sage-warm', 'teal-cool', 'blue-green', 'golden'],
  bloomAccent: ['gold-rose', 'gold', 'rose', 'pale'],
  /** Transcribed 2026-08-19. This table was the one enum in the schema with no binding at
   *  all, so a stop added to `BLOOM_COLOUR` was never required to appear in the prompt — it
   *  would have shipped unreachable by prose with every gate green, which is the 2026-08-18
   *  `golden` finding's exact shape. No prompt text moved to add it: all five stops were
   *  already taught under `## palette`, and only the binding was missing. */
  bloomColour: ['mixed', 'white', 'dusty-pink', 'gold', 'sage'],
  bloomFrequency: ['none', 'rare', 'occasional', 'frequent', 'abundant'],
  airRegister: ['clear', 'settled', 'hazy', 'misted'],
  skyRegister: ['dusk-teal', 'moonlit-blue', 'ember'],
  compass: ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'],
  poleTemperature: ['warm-gold', 'cold-blue', 'dusky-rose', 'moon-white', 'pale-green'],
} as const
