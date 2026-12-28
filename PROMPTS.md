# FrostRun: Midnight Chase — selected creator prompts

These are English translations of excerpts from the creator’s original Russian requests during development in Codex with GPT-6.3 Astra. Some excerpts are shortened for clarity. Each implementation note describes what shipped in 1.10.0-018.

## 1. The winter runner

> Let’s make a New Year’s browser game. A person runs to Santa to get a present, but delivery riders are on the road and he has to dodge them. There should be obstacles to jump, ice, and piles of delivery boxes to run around.

**In the game:** A three-lane winter chase with delivery bikes, rovers, vans, snowbanks and stacked parcels. Ice, snow and vehicle impacts have different reactions.

## 2. Replaying a course

> Let’s fix all the issues from the review, add a build number and a way to replay a specific course, and get the game ready to hand to testers.

**In the game:** The build number is displayed and a six-digit course code can be shared. The link for course `000042` lets judges repeat the same route.

## 3. Gripper and snowball combat

> What if the villain were a flying robot who decided to steal all the children’s presents, and the hero chases him? Sometimes the villain comes in and sends a blizzard or giant snowballs. When the hero fights the boss on the run, he picks up snowballs. You just move left and right, and he automatically throws them at the villain. Do that twice, then he reaches Santa.

**In the game:** Gripper attacks during the chase and returns for two snowball battles. Glowing pickup rings fire snowballs automatically, leaving the player free to focus on lane changes.

## 4. A city the villain can turn upside down

> What if the villain could twist the track by changing space itself? The road would distort and the player would have to adapt. For example, everything could turn upside down.

**In the game:** Gripper grabs the road and twists it into banks, spirals and a full inversion. Rendering and collisions use separate coordinate systems, keeping the lane logic consistent as the view rotates.

## 5. Visible street forks

> Let’s add branches so you can run down another street, go through a shopping mall, or fall through a manhole and run through the sewers.
>
> Keep the same perspective. The fork should be visible in the distance, and the player should choose which lane to move into.

**In the game:** Three forks offer 27 possible combinations. The scene keeps the runner’s viewpoint and shows the roads diverging before the route choice.

## 6. Distinct courier and robot reactions

> Let’s work on the animations for the couriers and delivery robots when the hero runs into them or hits them with the bat. I want each to have its own funny reaction, and parcels should fly out of the couriers’ backpacks.

**In the game:** Courier and rover animations distinguish a collision from a bat hit. Loose parcels tumble out of courier bags.

## 7. Midnight in Frost City

> Let’s go with the Frost City idea. Replace the Kremlin on the title screen and in the game, and make a beautiful finale with a tower, strings of lights switching on, and fireworks.

**In the game:** A fictional clock tower anchors the final shot. Its mechanism, the clock striking midnight, the lights and the fireworks run on the same timeline before the hero receives the gift.
