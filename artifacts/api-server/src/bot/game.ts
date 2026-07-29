import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type TextChannel,
  type Message,
  type User,
} from "discord.js";
import { LOCATIONS, getWrongCities, type KurdistanLocation } from "./locations.js";
import { logger } from "../lib/logger.js";

export type GameState = "lobby" | "playing" | "ended";

export interface PlayerScore {
  user: User;
  score: number;
  correctAnswers: number;
}

interface RoundResult {
  userId: string;
  username: string;
  timeMs: number;
  points: number;
}

export interface GameSession {
  id: string;
  channelId: string;
  hostId: string;
  state: GameState;
  players: Map<string, PlayerScore>;
  currentRound: number;
  totalRounds: number;
  currentLocation: KurdistanLocation | null;
  roundStartTime: number;
  roundResults: RoundResult[];
  lobbyMessageId: string | null;
  usedLocationIds: Set<string>;
  roundTimer: ReturnType<typeof setTimeout> | null;
  lobbyTimer: ReturnType<typeof setTimeout> | null;
}

const TOTAL_ROUNDS = 10;
const ROUND_DURATION_MS = 30_000; // 30 seconds per round
const LOBBY_WAIT_MS = 60_000; // 60 seconds lobby wait
const MAX_POINTS = 1000;
const MIN_POINTS = 150;

// Global map of channelId → active game
const activeGames = new Map<string, GameSession>();

export function getGame(channelId: string): GameSession | undefined {
  return activeGames.get(channelId);
}

export function createGame(channelId: string, hostId: string): GameSession {
  const id = `game_${Date.now()}`;
  const session: GameSession = {
    id,
    channelId,
    hostId,
    state: "lobby",
    players: new Map(),
    currentRound: 0,
    totalRounds: TOTAL_ROUNDS,
    currentLocation: null,
    roundStartTime: 0,
    roundResults: [],
    lobbyMessageId: null,
    usedLocationIds: new Set(),
    roundTimer: null,
    lobbyTimer: null,
  };
  activeGames.set(channelId, session);
  return session;
}

export function endGame(channelId: string): void {
  const game = activeGames.get(channelId);
  if (game) {
    if (game.roundTimer) clearTimeout(game.roundTimer);
    if (game.lobbyTimer) clearTimeout(game.lobbyTimer);
    activeGames.delete(channelId);
  }
}

export function addPlayer(game: GameSession, user: User): boolean {
  if (game.players.has(user.id)) return false;
  game.players.set(user.id, { user, score: 0, correctAnswers: 0 });
  return true;
}

export function removePlayer(game: GameSession, userId: string): boolean {
  return game.players.delete(userId);
}

/**
 * Calculate points based on how quickly the player answered.
 * MAX_POINTS for instant answer, linearly decreasing to MIN_POINTS at time limit.
 */
function calculatePoints(elapsedMs: number): number {
  const fraction = Math.min(elapsedMs / ROUND_DURATION_MS, 1);
  const points = Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * fraction);
  return Math.max(points, MIN_POINTS);
}

/**
 * Award points to a player for a correct answer. Returns the points awarded or 0 if already answered.
 */
export function recordCorrectAnswer(game: GameSession, user: User): number {
  // Check if already answered this round
  if (game.roundResults.some((r) => r.userId === user.id)) return 0;

  const elapsed = Date.now() - game.roundStartTime;
  const points = calculatePoints(elapsed);

  const result: RoundResult = {
    userId: user.id,
    username: user.displayName,
    timeMs: elapsed,
    points,
  };
  game.roundResults.push(result);

  // Update score
  const player = game.players.get(user.id);
  if (player) {
    player.score += points;
    player.correctAnswers += 1;
  }

  return points;
}

/** Pick next random location not yet used */
export function pickNextLocation(game: GameSession): KurdistanLocation | null {
  const available = LOCATIONS.filter((l) => !game.usedLocationIds.has(l.id));
  if (available.length === 0) return null;
  const loc = available[Math.floor(Math.random() * available.length)]!;
  game.usedLocationIds.add(loc.id);
  return loc;
}

// ─── Embed builders ─────────────────────────────────────────────────────────

export function buildLobbyEmbed(game: GameSession): EmbedBuilder {
  const playerList =
    game.players.size === 0
      ? "*No players yet — be the first to join!*"
      : [...game.players.values()]
          .map((p) => `🎮 **${p.user.displayName}**`)
          .join("\n");

  return new EmbedBuilder()
    .setColor(0x00b300)
    .setTitle("🏔️ Guess the Kurdistan City!")
    .setDescription(
      [
        "**How to play:**",
        "1. Click **Join the game** below to enter",
        "2. Each round an image of a famous Kurdistan location will be shown",
        "3. Click the correct city name from the 4 options",
        "4. The faster you answer, the more points you earn!",
        "5. Most points after **10 rounds** wins 🏆",
        "",
        `**Participating players: (${game.players.size})**`,
        playerList,
        "",
        `⏳ Game starts in **60 seconds** or when the host clicks Start`,
      ].join("\n")
    )
    .setFooter({ text: "Kurdistan Region of Iraq • Guess the City" })
    .setThumbnail("https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Flag_of_Kurdistan.svg/240px-Flag_of_Kurdistan.svg.png");
}

export function buildLobbyButtons(gameId: string): ActionRowBuilder<ButtonBuilder>[] {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`join_game:${gameId}`)
      .setLabel("Join the game")
      .setStyle(ButtonStyle.Success)
      .setEmoji("🟢"),
    new ButtonBuilder()
      .setCustomId(`leave_game:${gameId}`)
      .setLabel("Leave the game")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔴"),
    new ButtonBuilder()
      .setCustomId(`start_game:${gameId}`)
      .setLabel("Start now")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("▶️")
  );
  return [row];
}

export function buildRoundEmbed(
  game: GameSession,
  location: KurdistanLocation
): EmbedBuilder {
  const difficultyEmoji = { easy: "🟢", medium: "🟡", hard: "🔴" }[location.difficulty];
  return new EmbedBuilder()
    .setColor(0xf5a623)
    .setTitle(`🏙️ Round ${game.currentRound} / ${game.totalRounds}`)
    .setDescription(
      [
        `Where in Kurdistan is this? Click the correct city! ⏱️ **30 seconds**`,
        "",
        `Difficulty: ${difficultyEmoji} ${location.difficulty.toUpperCase()}`,
      ].join("\n")
    )
    .setImage(location.imageUrl)
    .setFooter({ text: "Be fast — points decrease with time!" });
}

export function buildRoundButtons(
  game: GameSession,
  location: KurdistanLocation
): ActionRowBuilder<ButtonBuilder>[] {
  const wrongCities = getWrongCities(location.city);
  const allOptions = [location.city, ...wrongCities];
  // Shuffle options
  for (let i = allOptions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allOptions[i], allOptions[j]] = [allOptions[j]!, allOptions[i]!];
  }

  const buttons = allOptions.map((city) =>
    new ButtonBuilder()
      .setCustomId(`answer:${game.id}:${city === location.city ? "correct" : "wrong"}:${city}`)
      .setLabel(city)
      .setStyle(ButtonStyle.Primary)
  );

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons);
  return [row];
}

export function buildRevealEmbed(
  game: GameSession,
  location: KurdistanLocation,
  roundResults: RoundResult[]
): EmbedBuilder {
  const scoreSummary =
    roundResults.length === 0
      ? "*Nobody answered in time!*"
      : roundResults
          .map(
            (r, i) =>
              `${["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} **${r.username}** — +${r.points} pts (${(r.timeMs / 1000).toFixed(1)}s)`
          )
          .join("\n");

  const topPlayers = [...game.players.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((p, i) => `${i + 1}. **${p.user.displayName}** — ${p.score} pts`)
    .join("\n");

  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`✅ It was **${location.city}**! (${location.cityKurdish})`)
    .setDescription(
      [
        `📍 **${location.locationName}**`,
        `> ${location.description}`,
        "",
        `💡 *${location.funFact}*`,
        "",
        "**This round:**",
        scoreSummary,
        "",
        "**🏆 Leaderboard:**",
        topPlayers || "*No scores yet*",
      ].join("\n")
    )
    .setImage(location.imageUrl)
    .setFooter({ text: `Next round in 5 seconds… (Round ${game.currentRound}/${game.totalRounds})` });
}

export function buildFinalEmbed(game: GameSession): EmbedBuilder {
  const sorted = [...game.players.values()].sort((a, b) => b.score - a.score);

  const podium = sorted
    .map((p, i) => {
      const medal = ["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`;
      return `${medal} **${p.user.displayName}** — ${p.score} pts (${p.correctAnswers} correct)`;
    })
    .join("\n");

  const winner = sorted[0];

  return new EmbedBuilder()
    .setColor(0xffd700)
    .setTitle("🏁 Game Over! Final Results")
    .setDescription(
      [
        winner
          ? `🎉 **${winner.user.displayName}** wins with **${winner.score} points**! Congratulations! 🏆`
          : "No one scored!",
        "",
        "**Final Leaderboard:**",
        podium || "*No players*",
        "",
        "Thanks for playing **Guess the Kurdistan City**! 🏔️",
        "Run `/guesskurdistan` to play again!",
      ].join("\n")
    )
    .setThumbnail(
      winner?.user.displayAvatarURL() ?? null
    )
    .setFooter({ text: "Kurdistan Region of Iraq" });
}

// ─── Game runner ─────────────────────────────────────────────────────────────

/**
 * Start the game from lobby state. Sends round 1 and manages the round loop.
 */
export async function startGame(game: GameSession, channel: TextChannel): Promise<void> {
  if (game.lobbyTimer) {
    clearTimeout(game.lobbyTimer);
    game.lobbyTimer = null;
  }

  if (game.players.size < 1) {
    await channel.send("❌ Not enough players to start the game!");
    endGame(game.channelId);
    return;
  }

  game.state = "playing";
  await channel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(0x00b300)
        .setTitle("🚀 Game Starting!")
        .setDescription(
          `**${game.players.size}** player(s) have joined. Get ready — **Round 1** begins now!\n\nYou have **30 seconds** per round. Be fast!`
        ),
    ],
  });

  await runRound(game, channel);
}

async function runRound(game: GameSession, channel: TextChannel): Promise<void> {
  game.currentRound++;
  game.roundResults = [];

  if (game.currentRound > game.totalRounds) {
    await endGameWithResults(game, channel);
    return;
  }

  const location = pickNextLocation(game);
  if (!location) {
    await endGameWithResults(game, channel);
    return;
  }

  game.currentLocation = location;
  game.roundStartTime = Date.now();

  const roundEmbed = buildRoundEmbed(game, location);
  const roundButtons = buildRoundButtons(game, location);

  const roundMsg = await channel.send({
    embeds: [roundEmbed],
    components: roundButtons,
  });

  // Auto-reveal after ROUND_DURATION_MS
  game.roundTimer = setTimeout(async () => {
    try {
      // Disable buttons
      const disabledComponents = roundButtons.map((row) => {
        const disabledRow = new ActionRowBuilder<ButtonBuilder>();
        disabledRow.addComponents(
          ...row.components.map((btn) =>
            ButtonBuilder.from(btn.toJSON()).setDisabled(true)
          )
        );
        return disabledRow;
      });

      await roundMsg.edit({ components: disabledComponents }).catch(() => {});
      await revealAndNextRound(game, channel, location);
    } catch (err) {
      logger.error({ err }, "Error in round timer");
    }
  }, ROUND_DURATION_MS);

  // Store ref to message so we can disable it later on last answer
  (game as any)._currentRoundMsg = roundMsg;
}

export async function revealAndNextRound(
  game: GameSession,
  channel: TextChannel,
  location: KurdistanLocation
): Promise<void> {
  if (game.roundTimer) {
    clearTimeout(game.roundTimer);
    game.roundTimer = null;
  }

  const revealEmbed = buildRevealEmbed(game, location, game.roundResults);
  await channel.send({ embeds: [revealEmbed] });

  // Short pause before next round
  await new Promise((r) => setTimeout(r, 5000));

  if (game.state !== "playing") return;
  await runRound(game, channel);
}

async function endGameWithResults(game: GameSession, channel: TextChannel): Promise<void> {
  game.state = "ended";
  const finalEmbed = buildFinalEmbed(game);
  await channel.send({ embeds: [finalEmbed] });
  endGame(game.channelId);
}
