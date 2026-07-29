import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type TextChannel,
  type User,
  type Message,
} from "discord.js";
import { LOCATIONS, isCorrectGuess, type KurdistanLocation } from "./locations.js";
import { logger } from "../lib/logger.js";

export type GameState = "lobby" | "playing" | "ended";

export interface PlayerScore {
  user: User;
  score: number;
  correctAnswers: number;
  answeredThisRound: boolean;
  roundPoints: number; // points earned in current round (for score delta display)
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
  roundMessage: Message | null;
  usedLocationIds: Set<string>;
  roundTimer: ReturnType<typeof setTimeout> | null;
  lobbyTimer: ReturnType<typeof setTimeout> | null;
  hintUsed: boolean;
  /** Guard against double-reveal from timer + all-answered racing */
  revealing: boolean;
}

const TOTAL_ROUNDS = 10;
const ROUND_DURATION_MS = 30_000;
const MAX_POINTS = 1000;
const MIN_POINTS = 150;

// One active game per channel
const activeGames = new Map<string, GameSession>();

export function getGame(channelId: string): GameSession | undefined {
  return activeGames.get(channelId);
}

export function createGame(channelId: string, hostId: string): GameSession {
  const session: GameSession = {
    id: `game_${Date.now()}`,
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
    roundMessage: null,
    usedLocationIds: new Set(),
    roundTimer: null,
    lobbyTimer: null,
    hintUsed: false,
    revealing: false,
  };
  activeGames.set(channelId, session);
  return session;
}

export function removeGame(channelId: string): void {
  const game = activeGames.get(channelId);
  if (game) {
    if (game.roundTimer) clearTimeout(game.roundTimer);
    if (game.lobbyTimer) clearTimeout(game.lobbyTimer);
    activeGames.delete(channelId);
  }
}

export function addPlayer(game: GameSession, user: User): boolean {
  if (game.players.has(user.id)) return false;
  game.players.set(user.id, { user, score: 0, correctAnswers: 0, answeredThisRound: false, roundPoints: 0 });
  return true;
}

export function removePlayer(game: GameSession, userId: string): boolean {
  return game.players.delete(userId);
}

function calcPoints(elapsedMs: number): number {
  const fraction = Math.min(elapsedMs / ROUND_DURATION_MS, 1);
  return Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * fraction);
}

/**
 * Try to record a correct answer from a player.
 * Returns points awarded (0 = already answered or not a player).
 */
export function recordCorrectAnswer(game: GameSession, user: User): number {
  const player = game.players.get(user.id);
  if (!player || player.answeredThisRound) return 0;

  const elapsed = Date.now() - game.roundStartTime;
  const points = calcPoints(elapsed);

  player.answeredThisRound = true;
  player.score += points;
  player.correctAnswers += 1;
  player.roundPoints = points;

  game.roundResults.push({
    userId: user.id,
    username: user.displayName,
    timeMs: elapsed,
    points,
  });

  return points;
}

export function pickNextLocation(game: GameSession): KurdistanLocation | null {
  const available = LOCATIONS.filter((l) => !game.usedLocationIds.has(l.id));
  if (available.length === 0) return null;
  const loc = available[Math.floor(Math.random() * available.length)]!;
  game.usedLocationIds.add(loc.id);
  return loc;
}

/** True when every registered player has answered */
export function allPlayersAnswered(game: GameSession): boolean {
  if (game.players.size === 0) return false;
  return [...game.players.values()].every((p) => p.answeredThisRound);
}

// ─── Embed builders ──────────────────────────────────────────────────────────

export function buildLobbyEmbed(game: GameSession): EmbedBuilder {
  const playerList =
    game.players.size === 0
      ? "*No players yet — be the first to join!*"
      : [...game.players.values()].map((p) => `🎮 **${p.user.displayName}**`).join("\n");

  return new EmbedBuilder()
    .setColor(0x00b300)
    .setTitle("🏔️ Guess the Kurdistan City!")
    .setDescription(
      [
        "**How to play:**",
        "1️⃣  Click **Join the game** to enter the lobby",
        "2️⃣  Each round shows a photo of a famous Kurdistan location",
        "3️⃣  **Type the city name** in chat to answer",
        "4️⃣  Faster = more points! Max **1,000 pts** per round",
        "5️⃣  Most points after **10 rounds** wins 🏆",
        "",
        `**Participating players: (${game.players.size})**`,
        playerList,
        "",
        "⏳ Game auto-starts in **60 seconds**, or the host can click **Start now**",
      ].join("\n")
    )
    .setThumbnail(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Flag_of_Kurdistan.svg/240px-Flag_of_Kurdistan.svg.png"
    )
    .setFooter({ text: "Kurdistan Region of Iraq • كوردستان" });
}

export function buildLobbyButtons(gameId: string): ActionRowBuilder<ButtonBuilder>[] {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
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
    ),
  ];
}

/** Build the live round embed — updates as players guess */
export function buildRoundEmbed(game: GameSession, location: KurdistanLocation): EmbedBuilder {
  const diffEmoji = { easy: "🟢", medium: "🟡", hard: "🔴" }[location.difficulty];
  const elapsed = Date.now() - game.roundStartTime;
  const remaining = Math.max(0, Math.ceil((ROUND_DURATION_MS - elapsed) / 1000));

  const playerLines = [...game.players.values()]
    .map((p) =>
      p.answeredThisRound
        ? `✅ ~~${p.user.displayName}~~`
        : `⏳ ${p.user.displayName}`
    )
    .join("\n");

  return new EmbedBuilder()
    .setColor(0xf5a623)
    .setTitle(`🌍 Round ${game.currentRound} / ${game.totalRounds}  •  ${diffEmoji} ${location.difficulty.toUpperCase()}`)
    .setDescription(
      [
        `**Type the city name** to answer! You have **${remaining}s** remaining.`,
        "",
        playerLines || "*No players*",
      ].join("\n")
    )
    .setImage(location.imageUrl)
    .setFooter({ text: "Type your answer in this channel • Faster = more points!" });
}

export function buildHintComponents(gameId: string, used: boolean): ActionRowBuilder<ButtonBuilder>[] {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`hint:${gameId}`)
        .setLabel(used ? "Hint used" : "💡 Hint")
        .setStyle(used ? ButtonStyle.Secondary : ButtonStyle.Secondary)
        .setDisabled(used)
    ),
  ];
}

export function buildRevealEmbed(
  game: GameSession,
  location: KurdistanLocation
): EmbedBuilder {
  const results = game.roundResults;
  const topThree = results.slice(0, 3);

  const medals = ["🥇", "🥈", "🥉"];
  const resultLines =
    topThree.length === 0
      ? "*Nobody guessed correctly!*"
      : topThree
          .map(
            (r, i) =>
              `${medals[i]!} **${r.username}** — +**${r.points}** pts *(${(r.timeMs / 1000).toFixed(1)}s)*`
          )
          .join("\n");

  const leaderboard = [...game.players.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((p, i) => `**${i + 1}.** ${p.user.displayName} — **${p.score}** pts`)
    .join("\n");

  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`✅ The answer was **${location.city}**! (${location.cityKurdish})`)
    .setDescription(
      [
        `📍 **${location.locationName}**  •  ${location.governorate} Governorate`,
        `> ${location.description}`,
        "",
        `💡 *${location.funFact}*`,
        "",
        "**This round:**",
        resultLines,
        "",
        "**🏆 Leaderboard:**",
        leaderboard || "*No scores yet*",
      ].join("\n")
    )
    .setImage(location.imageUrl)
    .setFooter({ text: `Round ${game.currentRound}/${game.totalRounds} complete • Next round in 5s…` });
}

export function buildFinalEmbed(game: GameSession): EmbedBuilder {
  const sorted = [...game.players.values()].sort((a, b) => b.score - a.score);
  const winner = sorted[0];

  const podium = sorted
    .map((p, i) => {
      const medal = ["🥇", "🥈", "🥉"][i] ?? `**${i + 1}.**`;
      return `${medal} **${p.user.displayName}** — ${p.score} pts (${p.correctAnswers} correct)`;
    })
    .join("\n");

  return new EmbedBuilder()
    .setColor(0xffd700)
    .setTitle("🏁 Game Over! Final Results")
    .setDescription(
      [
        winner
          ? `🎉 **${winner.user.displayName}** wins with **${winner.score} points**! Congratulations! 🏆`
          : "Nobody scored this game!",
        "",
        "**Final Leaderboard:**",
        podium || "*No players*",
        "",
        "*Thanks for playing Guess the Kurdistan City! 🏔️*",
        "*Run `/guesskurdistan` to play again!*",
      ].join("\n")
    )
    .setThumbnail(winner?.user.displayAvatarURL() ?? null)
    .setFooter({ text: "Kurdistan Region of Iraq • كوردستان" });
}

// ─── Game runner ─────────────────────────────────────────────────────────────

export async function startGame(game: GameSession, channel: TextChannel): Promise<void> {
  if (game.lobbyTimer) { clearTimeout(game.lobbyTimer); game.lobbyTimer = null; }
  if (game.players.size < 1) {
    await channel.send({ embeds: [new EmbedBuilder().setColor(0xff4444).setTitle("❌ Game Cancelled").setDescription("No players joined. Game cancelled.")] });
    removeGame(game.channelId);
    return;
  }
  game.state = "playing";
  await channel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(0x00b300)
        .setTitle("🚀 Game Starting!")
        .setDescription(
          `**${game.players.size}** player(s) joined. Get ready — **Round 1** begins now!\n\n**Type the city name** in chat to answer. You have **30 seconds** per round — be fast!`
        ),
    ],
  });
  await runRound(game, channel);
}

async function runRound(game: GameSession, channel: TextChannel): Promise<void> {
  game.currentRound++;

  if (game.currentRound > game.totalRounds) {
    await endGameWithResults(game, channel);
    return;
  }

  const location = pickNextLocation(game);
  if (!location) { await endGameWithResults(game, channel); return; }

  game.currentLocation = location;
  game.roundResults = [];
  game.hintUsed = false;
  game.revealing = false;
  game.roundStartTime = Date.now();

  // Reset per-round player state
  for (const p of game.players.values()) {
    p.answeredThisRound = false;
    p.roundPoints = 0;
  }

  const embed = buildRoundEmbed(game, location);
  const components = buildHintComponents(game.id, false);

  const msg = await channel.send({ embeds: [embed], components });
  game.roundMessage = msg;

  // Auto-reveal after 30s
  game.roundTimer = setTimeout(async () => {
    game.roundTimer = null;
    try {
      await disableRoundMessage(game);
      await revealAndNext(game, channel);
    } catch (err) {
      logger.error({ err }, "Round timer error");
    }
  }, ROUND_DURATION_MS);
}

/** Disable buttons on the round message */
async function disableRoundMessage(game: GameSession): Promise<void> {
  if (!game.roundMessage) return;
  try {
    await game.roundMessage.edit({
      components: [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId("hint_disabled").setLabel("💡 Hint").setStyle(ButtonStyle.Secondary).setDisabled(true)
        ),
      ],
    });
  } catch {}
}

/** Update the round embed in place with current player statuses */
export async function refreshRoundEmbed(game: GameSession): Promise<void> {
  if (!game.roundMessage || !game.currentLocation) return;
  try {
    const embed = buildRoundEmbed(game, game.currentLocation);
    const components = buildHintComponents(game.id, game.hintUsed);
    await game.roundMessage.edit({ embeds: [embed], components });
  } catch {}
}

export async function revealAndNext(game: GameSession, channel: TextChannel): Promise<void> {
  // Guard: if a reveal is already in progress (timer raced with all-answered), skip
  if (game.revealing) return;
  game.revealing = true;

  if (game.roundTimer) { clearTimeout(game.roundTimer); game.roundTimer = null; }
  if (!game.currentLocation) { game.revealing = false; return; }

  const reveal = buildRevealEmbed(game, game.currentLocation);
  game.currentLocation = null; // mark consumed so late message events ignore it
  await channel.send({ embeds: [reveal] });

  // 5s pause between rounds
  await new Promise((r) => setTimeout(r, 5000));
  if (game.state !== "playing") return;
  game.revealing = false; // reset for the next round before starting it
  await runRound(game, channel);
}

async function endGameWithResults(game: GameSession, channel: TextChannel): Promise<void> {
  game.state = "ended";
  await channel.send({ embeds: [buildFinalEmbed(game)] });
  removeGame(game.channelId);
}
