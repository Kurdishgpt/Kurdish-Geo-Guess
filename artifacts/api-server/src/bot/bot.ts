import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  type Interaction,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type TextChannel,
  type Message,
} from "discord.js";
import {
  createGame,
  getGame,
  addPlayer,
  removePlayer,
  startGame,
  recordCorrectAnswer,
  revealAndNext,
  refreshRoundEmbed,
  allPlayersAnswered,
  buildLobbyEmbed,
  buildLobbyButtons,
  removeGame,
} from "./game.js";
import { isCorrectGuess } from "./locations.js";
import { logger } from "../lib/logger.js";

const COMMANDS = [
  new SlashCommandBuilder()
    .setName("guesskurdistan")
    .setDescription("🏔️ Start a Guess the Kurdistan City game in this channel!")
    .toJSON(),
];

export async function startBot(): Promise<void> {
  const token = process.env["DISCORD_BOT_TOKEN"];
  const clientId = process.env["DISCORD_CLIENT_ID"];
  const guildId = process.env["DISCORD_GUILD_ID"];

  if (!token || !clientId) {
    logger.warn("DISCORD_BOT_TOKEN or DISCORD_CLIENT_ID not set — bot will not start");
    return;
  }

  // Register commands
  const rest = new REST({ version: "10" }).setToken(token);
  try {
    logger.info("Clearing and registering slash commands...");
    await rest.put(Routes.applicationCommands(clientId), { body: [] });

    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: [] });
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: COMMANDS });
      logger.info({ guildId }, "Guild slash commands registered instantly ✅");
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body: COMMANDS });
      logger.info("Global slash commands registered (may take up to 1 hr to propagate)");
    }
  } catch (err) {
    logger.error({ err }, "Failed to register slash commands");
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent, // ⚠️ Must be enabled in Discord Developer Portal → Bot → Privileged Gateway Intents
    ],
  });

  client.once("clientReady", (c) => {
    logger.info(`Discord bot ready: ${c.user.tag}`);
  });

  // Handle slash commands and button clicks
  client.on("interactionCreate", async (interaction: Interaction) => {
    try {
      if (interaction.isChatInputCommand()) await handleCommand(interaction as ChatInputCommandInteraction);
      else if (interaction.isButton()) await handleButton(interaction as ButtonInteraction);
    } catch (err) {
      logger.error({ err }, "Interaction error");
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "❌ An error occurred.", ephemeral: true }).catch(() => {});
      }
    }
  });

  // Handle text message guesses
  client.on("messageCreate", async (message: Message) => {
    if (message.author.bot || !message.guildId) return;

    const game = getGame(message.channelId);
    if (!game || game.state !== "playing" || !game.currentLocation) return;

    // Detect missing MessageContent privileged intent: Discord sends empty string
    // when the intent is not enabled in the Developer Portal.
    if (message.content === "" && message.attachments.size === 0) {
      logger.warn(
        "Received a message with empty content — MessageContent privileged intent may not be enabled. " +
        "Go to Discord Developer Portal → Your App → Bot → Privileged Gateway Intents → enable 'Message Content Intent'."
      );
      return;
    }

    // Only process messages from registered players
    if (!game.players.has(message.author.id)) return;

    const location = game.currentLocation;

    if (isCorrectGuess(message.content, location)) {
      const points = recordCorrectAnswer(game, message.author);

      if (points > 0) {
        // Prefer guild display name (server nickname) over global display name
        const displayName = message.member?.displayName ?? message.author.displayName;

        // React to confirm + post score message
        await message.react("✅").catch(() => {});
        await (message.channel as TextChannel)
          .send(`✅ **${displayName}** guessed it! **+${points} pts** 🎯`)
          .catch(() => {});

        // Update the round embed to show ✅ next to this player
        await refreshRoundEmbed(game);

        // If all players answered, reveal early
        if (allPlayersAnswered(game)) {
          await revealAndNext(game, message.channel as TextChannel);
        }
      }
    }
    // Wrong guesses: silently ignore (don't spoil or spam)
  });

  await client.login(token);
}

// ─── Slash command ────────────────────────────────────────────────────────────

async function handleCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  if (interaction.commandName !== "guesskurdistan") return;

  const channelId = interaction.channelId;
  const channel = interaction.channel as TextChannel;
  const existing = getGame(channelId);

  if (existing) {
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0xff4444)
          .setTitle("⚠️ Game Already Active")
          .setDescription(
            existing.state === "lobby"
              ? "A lobby is already open in this channel — join it below!"
              : "A game is currently running here. Wait for it to finish!"
          ),
      ],
      ephemeral: true,
    });
    return;
  }

  const game = createGame(channelId, interaction.user.id);
  const reply = await interaction.reply({
    embeds: [buildLobbyEmbed(game)],
    components: buildLobbyButtons(game.id),
    fetchReply: true,
  });
  game.lobbyMessageId = reply.id;

  // Auto-start after 60s
  game.lobbyTimer = setTimeout(async () => {
    const g = getGame(channelId);
    if (!g || g.state !== "lobby") return;
    if (g.players.size < 1) {
      await channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff4444)
            .setTitle("❌ Game Cancelled")
            .setDescription("Nobody joined in 60 seconds. Game cancelled."),
        ],
      }).catch(() => {});
      removeGame(channelId);
      return;
    }
    await startGame(g, channel);
  }, 60_000);
}

// ─── Button handler ───────────────────────────────────────────────────────────

async function handleButton(interaction: ButtonInteraction): Promise<void> {
  const [action, gameId] = interaction.customId.split(":");
  const channelId = interaction.channelId;
  const channel = interaction.channel as TextChannel;
  const user = interaction.user;

  // ── join_game ──
  if (action === "join_game") {
    const game = getGame(channelId);
    if (!game || game.state !== "lobby") {
      await interaction.reply({ content: "❌ No active lobby.", ephemeral: true });
      return;
    }
    const joined = addPlayer(game, user);
    if (!joined) {
      await interaction.reply({ content: "✅ You're already in the lobby!", ephemeral: true });
      return;
    }
    await interaction.update({ embeds: [buildLobbyEmbed(game)], components: buildLobbyButtons(game.id) });
    return;
  }

  // ── leave_game ──
  if (action === "leave_game") {
    const game = getGame(channelId);
    if (!game || game.state !== "lobby") {
      await interaction.reply({ content: "❌ No active lobby.", ephemeral: true });
      return;
    }
    removePlayer(game, user.id);
    await interaction.update({ embeds: [buildLobbyEmbed(game)], components: buildLobbyButtons(game.id) });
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

  // ── hint ──
  if (action === "hint") {
    const game = getGame(channelId);
    if (!game || game.state !== "playing" || !game.currentLocation) {
      await interaction.reply({ content: "❌ No active round.", ephemeral: true });
      return;
    }
    if (!game.players.has(user.id)) {
      await interaction.reply({ content: "❌ You're not in this game!", ephemeral: true });
      return;
    }
    if (game.hintUsed) {
      await interaction.reply({ content: "💡 Hint already used this round!", ephemeral: true });
      return;
    }

    game.hintUsed = true;
    const loc = game.currentLocation;

    // Show hint to everyone in channel (not ephemeral — like the original game)
    await interaction.reply({
      content: `💡 **Hint for Round ${game.currentRound}:** ${loc.hint}\n> The city name has **${loc.city.length}** letters: \`${loc.city[0]}${"_ ".repeat(loc.city.length - 1).trim()}\``,
    });

    // Update round embed to disable hint button
    await refreshRoundEmbed(game);
    return;
  }

  await interaction.reply({ content: "Unknown action.", ephemeral: true });
}
