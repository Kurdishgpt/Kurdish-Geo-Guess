import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  type Interaction,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type TextChannel,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
} from "discord.js";
import {
  createGame,
  getGame,
  addPlayer,
  removePlayer,
  startGame,
  recordCorrectAnswer,
  revealAndNextRound,
  buildLobbyEmbed,
  buildLobbyButtons,
  endGame,
} from "./game.js";
import { logger } from "../lib/logger.js";

const COMMANDS = [
  new SlashCommandBuilder()
    .setName("guesskurdistan")
    .setDescription("Start a 'Guess the Kurdistan City' game in this channel!")
    .toJSON(),
];

export async function startBot(): Promise<void> {
  const token = process.env["DISCORD_BOT_TOKEN"];
  const clientId = process.env["DISCORD_CLIENT_ID"];

  if (!token || !clientId) {
    logger.warn("DISCORD_BOT_TOKEN or DISCORD_CLIENT_ID not set — Discord bot will not start");
    return;
  }

  const rest = new REST({ version: "10" }).setToken(token);
  const guildId = process.env["DISCORD_GUILD_ID"];

  try {
    // Step 1: Wipe all global slash commands (clears any stale commands)
    logger.info("Clearing global slash commands...");
    await rest.put(Routes.applicationCommands(clientId), { body: [] });
    logger.info("Global slash commands cleared");

    if (guildId) {
      // Step 2a: Wipe any old guild commands for this guild
      logger.info({ guildId }, "Clearing guild slash commands...");
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: [] });

      // Step 2b: Register fresh guild commands (instant — no propagation delay)
      logger.info({ guildId }, "Registering guild slash commands...");
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: COMMANDS });
      logger.info({ guildId }, "Guild slash commands registered instantly ✅");
    } else {
      // Fallback: register globally (up to 1 hr propagation)
      logger.info("Registering global slash commands (may take up to 1 hour)...");
      await rest.put(Routes.applicationCommands(clientId), { body: COMMANDS });
      logger.info("Global slash commands registered");
    }
  } catch (err) {
    logger.error({ err }, "Failed to register slash commands");
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
    ],
  });

  client.once("ready", (c) => {
    logger.info(`Discord bot ready: ${c.user.tag}`);
  });

  client.on("interactionCreate", async (interaction: Interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        await handleSlashCommand(interaction);
      } else if (interaction.isButton()) {
        await handleButton(interaction);
      }
    } catch (err) {
      logger.error({ err }, "Unhandled interaction error");
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction
          .reply({ content: "❌ An error occurred. Please try again.", ephemeral: true })
          .catch(() => {});
      }
    }
  });

  await client.login(token);
}

// ─── Slash command handler ───────────────────────────────────────────────────

async function handleSlashCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  if (interaction.commandName !== "guesskurdistan") return;

  const channelId = interaction.channelId;
  const channel = interaction.channel as TextChannel;

  // Block if a game already running in this channel
  const existing = getGame(channelId);
  if (existing) {
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xff4444)
          .setTitle("⚠️ Game Already in Progress")
          .setDescription(
            existing.state === "lobby"
              ? "A game lobby is already open in this channel. Join it below!"
              : "A game is currently playing in this channel. Wait for it to finish!"
          ),
      ],
      ephemeral: true,
    });
    return;
  }

  const game = createGame(channelId, interaction.user.id);

  const embed = buildLobbyEmbed(game);
  const components = buildLobbyButtons(game.id);

  const reply = await interaction.reply({
    embeds: [embed],
    components,
    fetchReply: true,
  });

  game.lobbyMessageId = reply.id;

  // Auto-start after 60 seconds if ≥1 player joined
  game.lobbyTimer = setTimeout(async () => {
    const g = getGame(channelId);
    if (!g || g.state !== "lobby") return;

    if (g.players.size < 1) {
      await channel
        .send({
          embeds: [
            new EmbedBuilder()
              .setColor(0xff4444)
              .setTitle("❌ Game Cancelled")
              .setDescription("No players joined in time. Game cancelled."),
          ],
        })
        .catch(() => {});
      endGame(channelId);
      return;
    }

    await startGame(g, channel);
  }, 60_000);
}

// ─── Button handler ──────────────────────────────────────────────────────────

async function handleButton(interaction: ButtonInteraction): Promise<void> {
  const [action, ...rest] = interaction.customId.split(":");
  const channelId = interaction.channelId;
  const channel = interaction.channel as TextChannel;
  const user = interaction.user;

  // ── join_game ──
  if (action === "join_game") {
    const game = getGame(channelId);
    if (!game || game.state !== "lobby") {
      await interaction.reply({ content: "❌ No active lobby to join.", ephemeral: true });
      return;
    }

    const joined = addPlayer(game, user);
    if (!joined) {
      await interaction.reply({ content: "✅ You are already in the lobby!", ephemeral: true });
      return;
    }

    const embed = buildLobbyEmbed(game);
    const components = buildLobbyButtons(game.id);
    await interaction.update({ embeds: [embed], components });
    return;
  }

  // ── leave_game ──
  if (action === "leave_game") {
    const game = getGame(channelId);
    if (!game || game.state !== "lobby") {
      await interaction.reply({ content: "❌ No active lobby to leave.", ephemeral: true });
      return;
    }

    removePlayer(game, user.id);
    const embed = buildLobbyEmbed(game);
    const components = buildLobbyButtons(game.id);
    await interaction.update({ embeds: [embed], components });
    return;
  }

  // ── start_game ──
  if (action === "start_game") {
    const game = getGame(channelId);
    if (!game || game.state !== "lobby") {
      await interaction.reply({ content: "❌ No active lobby.", ephemeral: true });
      return;
    }

    if (user.id !== game.hostId) {
      await interaction.reply({ content: "❌ Only the game host can force-start.", ephemeral: true });
      return;
    }

    if (game.players.size < 1) {
      await interaction.reply({ content: "❌ At least 1 player must join first!", ephemeral: true });
      return;
    }

    await interaction.deferUpdate();
    await startGame(game, channel);
    return;
  }

  // ── answer ──
  if (action === "answer") {
    const [gameId, correctness, cityName] = rest; // answer:<gameId>:<correct|wrong>:<city>
    const game = getGame(channelId);

    if (!game || game.state !== "playing") {
      await interaction.reply({ content: "❌ No active game round.", ephemeral: true });
      return;
    }

    // Check if user is a registered player
    if (!game.players.has(user.id)) {
      await interaction.reply({
        content: "❌ You didn't join this game! Start a new one with `/guesskurdistan`.",
        ephemeral: true,
      });
      return;
    }

    // Already answered this round?
    const alreadyAnswered = (game as any)._roundResults?.some
      ? false // checked inside recordCorrectAnswer
      : false;

    if (correctness === "correct") {
      const points = recordCorrectAnswer(game, user);
      if (points === 0) {
        await interaction.reply({
          content: `✅ **${user.displayName}** — correct! (you already answered this round)`,
          ephemeral: true,
        });
        return;
      }

      await interaction.reply({
        content: `✅ **${user.displayName}** guessed correctly! **+${points} points** 🎯`,
        ephemeral: false,
      });

      // If ALL players have answered, end round early
      const allAnswered = game.players.size > 0 &&
        game.roundResults.length >= game.players.size;

      if (allAnswered && game.currentLocation) {
        // Disable buttons on round message
        try {
          const roundMsg = (game as any)._currentRoundMsg;
          if (roundMsg) {
            const disabledRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
              new ButtonBuilder().setCustomId("dummy1").setLabel("...").setStyle(2).setDisabled(true)
            );
            await roundMsg.edit({ components: [disabledRow] }).catch(() => {});
          }
        } catch {}

        const loc = game.currentLocation;
        await revealAndNextRound(game, channel, loc);
      }
    } else {
      // Wrong answer
      await interaction.reply({
        content: `❌ **${cityName}** is wrong, ${user.displayName}! Try to be faster next time!`,
        ephemeral: true,
      });
    }
    return;
  }

  // Unknown button
  await interaction.reply({ content: "Unknown action.", ephemeral: true });
}
