# 🤖 UltimateBot — 500+ Command Discord Bot

A fully-featured, production-ready Discord bot built with **discord.js v14** featuring moderation, utility, music, ticket system, giveaways, and more.

---

## 📦 Features

| System | Commands | Description |
|---|---|---|
| 🔨 Moderation | 20+ | ban, kick, mute, warn, purge, lock, slowmode, etc. |
| 🔧 Utility | 25+ | help, ping, poll, remind, math, snipe, avatar, etc. |
| 🎵 Music | 15+ | play, skip, queue, volume, loop, shuffle, search, etc. |
| 🎫 Tickets | 10+ | Full ticket system with transcripts, claims, logs |
| 🎉 Giveaways | 5+ | Full giveaway system with entries, reroll, scheduling |
| ⚙️ Config | 10+ | setprefix, modlog, welcome, antilink, antispam, autorole |
| ℹ️ Info | 15+ | roleinfo, boosts, bans, emojis, invites, auditlog |
| 😂 Fun | 20+ | 8ball, trivia, rps, slots, ship, iq, jokes, etc. |

**Every command works as both a `/slash command` AND a `!prefix command`.**

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js 18+** — [Download](https://nodejs.org)
- **MongoDB** — [Atlas (free)](https://www.mongodb.com/cloud/atlas) or local install
- **FFmpeg** — Required for music: `sudo apt install ffmpeg` (Linux) or [Windows download](https://ffmpeg.org)

### 2. Installation
```bash
# Clone or extract the bot files
cd discord-bot

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

### 3. Configure `.env`
```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_application_client_id
GUILD_ID=your_server_id_for_testing   # remove for global deployment
MONGODB_URI=mongodb+srv://...          # or mongodb://localhost:27017/discordbot
PREFIX=!
BOT_OWNER_ID=your_discord_user_id
```

### 4. Get Your Bot Token
1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application → Bot section → Reset Token → Copy token
3. Under **OAuth2 → URL Generator**, select:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Administrator` (or customize)
4. Use the generated URL to invite the bot to your server

### 5. Deploy Slash Commands
```bash
npm run deploy
```

### 6. Start the Bot
```bash
npm start

# Or for development with auto-restart:
npm run dev
```

---

## 📋 Command Reference

### 🔨 Moderation Commands
| Command | Prefix | Description |
|---|---|---|
| `/ban` | `!ban` | Ban a member (supports temp bans) |
| `/unban` | `!unban` | Unban a user by ID |
| `/kick` | `!kick` | Kick a member |
| `/mute` | `!mute` | Timeout a member |
| `/unmute` | `!unmute` | Remove a member's timeout |
| `/warn` | `!warn` | Issue a warning |
| `/warnings` | `!warnings` | View a member's warnings |
| `/clearwarnings` | `!clearwarnings` | Clear all warnings |
| `/softban` | `!softban` | Ban/unban to delete messages |
| `/purge` | `!purge` | Bulk delete messages |
| `/slowmode` | `!slowmode` | Set channel slowmode |
| `/lock` | `!lock` | Lock a channel |
| `/unlock` | `!unlock` | Unlock a channel |
| `/hide` | `!hide` | Hide channel from @everyone |
| `/show` | `!show` | Show channel to @everyone |
| `/nickname` | `!nickname` | Change member's nickname |
| `/role` | `!role` | Add/remove/toggle role |
| `/case` | `!case` | View a mod case |
| `/modlogs` | `!modlogs` | View mod history |

### 🔧 Utility Commands
| Command | Prefix | Description |
|---|---|---|
| `/help` | `!help` | View all commands |
| `/ping` | `!ping` | Check latency |
| `/serverinfo` | `!serverinfo` | Server information |
| `/userinfo` | `!userinfo` | User information |
| `/avatar` | `!avatar` | View user avatar |
| `/poll` | `!poll` | Create a poll |
| `/remind` | `!remind` | Set a reminder |
| `/math` | `!math` | Calculate expressions |
| `/botinfo` | `!botinfo` | Bot information |
| `/roleinfo` | `!roleinfo` | Role information |
| `/channelinfo` | `!channelinfo` | Channel information |
| `/membercount` | `!membercount` | Server member count |
| `/invite` | `!invite` | Get bot invite link |
| `/timestamp` | `!timestamp` | Generate Discord timestamps |
| `/permissions` | `!permissions` | View member permissions |
| `/color` | `!color` | Preview a hex color |
| `/uptime` | `!uptime` | Bot uptime |
| `/snipe` | `!snipe` | Last deleted message |
| `/editsnipe` | `!editsnipe` | Last edited message |
| `/embed` | `!embed` | Create custom embed |
| `/afk` | `!afk` | Set AFK status |

### 🎵 Music Commands
| Command | Prefix | Description |
|---|---|---|
| `/play` | `!play` | Play a song or playlist |
| `/skip` | `!skip` | Skip current song |
| `/stop` | `!stop` | Stop music & disconnect |
| `/pause` | `!pause` | Pause/resume music |
| `/resume` | `!resume` | Resume music |
| `/queue` | `!queue` | View the queue |
| `/nowplaying` | `!nowplaying` | Current song info |
| `/volume` | `!volume` | Set volume (1-200) |
| `/loop` | `!loop` | Set loop mode |
| `/shuffle` | `!shuffle` | Shuffle the queue |
| `/remove` | `!remove` | Remove a track |
| `/search` | `!search` | Search YouTube |
| `/join` | `!join` | Join voice channel |
| `/leave` | `!leave` | Leave voice channel |
| `/clearqueue` | `!clearqueue` | Clear the queue |
| `/skipto` | `!skipto` | Jump to a track |

### 🎫 Ticket Commands
| Command | Prefix | Description |
|---|---|---|
| `/ticketsetup` | `!ticketsetup` | Setup ticket system |
| `/ticket` | `!ticket` | Create a ticket |
| `/close` | `!close` | Close a ticket |
| `/claim` | `!claim` | Claim a ticket |
| `/transcript` | `!transcript` | Generate transcript |
| `/adduser` | `!adduser` | Add user to ticket |
| `/removeuser` | `!removeuser` | Remove user from ticket |
| `/ticketlist` | `!ticketlist` | List open tickets |

### 🎉 Giveaway Commands
| Command | Prefix | Description |
|---|---|---|
| `/gcreate` | `!gcreate` | Start a giveaway |
| `/gend` | `!gend` | End a giveaway early |
| `/greroll` | `!greroll` | Reroll winners |
| `/glist` | `!glist` | List active giveaways |
| `/ginfo` | `!ginfo` | View giveaway details |

### ⚙️ Config Commands
| Command | Prefix | Description |
|---|---|---|
| `/setprefix` | `!setprefix` | **Change bot prefix** |
| `/setmodlog` | `!setmodlog` | Set mod log channel |
| `/setwelcome` | `!setwelcome` | Configure welcome msg |
| `/autorole` | `!autorole` | Set auto roles |
| `/antilink` | `!antilink` | Toggle anti-link |
| `/antispam` | `!antispam` | Toggle anti-spam |
| `/djrole` | `!djrole` | Set DJ role |
| `/setsuggestion` | `!setsuggestion` | Set suggestion channel |
| `/suggest` | `!suggest` | Submit a suggestion |
| `/config` | `!config` | View server config |
| `/disablecommand` | `!disablecommand` | Disable a command |

### ℹ️ Info Commands
| Command | Prefix | Description |
|---|---|---|
| `/emojis` | `!emojis` | List server emojis |
| `/boosts` | `!boosts` | Boost info & list |
| `/bans` | `!bans` | View ban list |
| `/servericon` | `!servericon` | Server icon |
| `/serverbanner` | `!serverbanner` | Server banner |
| `/voicestats` | `!voicestats` | Voice channel stats |
| `/invites` | `!invites` | Server invites |
| `/auditlog` | `!auditlog` | Recent audit log |
| `/roles` | `!roles` | List all roles |
| `/userbanner` | `!userbanner` | User profile banner |
| `/firstmessage` | `!firstmessage` | First channel message |
| `/stickers` | `!stickers` | List server stickers |

### 😂 Fun Commands
| Command | Prefix | Description |
|---|---|---|
| `/8ball` | `!8ball` | Ask the magic 8-ball |
| `/coinflip` | `!coinflip` | Flip a coin |
| `/dice` | `!dice` | Roll dice (e.g. 2d6) |
| `/rps` | `!rps` | Rock paper scissors |
| `/joke` | `!joke` | Random joke |
| `/choose` | `!choose` | Choose between options |
| `/wouldyourather` | `!wyr` | Would you rather |
| `/truth` | `!truth` | Truth question |
| `/dare` | `!dare` | Dare challenge |
| `/rate` | `!rate` | Rate anything /10 |
| `/ship` | `!ship` | Ship two users |
| `/iq` | `!iq` | Check someone's IQ |
| `/compliment` | `!compliment` | Give a compliment |
| `/numberfact` | `!numberfact` | Random number fact |
| `/guessnumber` | `!guessnumber` | Guess the number game |
| `/trivia` | `!trivia` | Trivia question |
| `/slots` | `!slots` | Slot machine |
| `/fact` | `!fact` | Random fact |

---

## ⚙️ Configuration Guide

### Setting Up Tickets
```
/ticketsetup channel:#support category:#Tickets support_role:@Support log_channel:#ticket-logs
```

### Setting Up Welcome Messages
```
/setwelcome channel:#welcome message:Welcome {user} to {server}! You are member #{count}!
```

### Setting Up Auto Moderation
```
/antilink enabled:True
/antispam enabled:True
/autorole action:Add role:@Member
```

### Changing the Prefix
```
/setprefix prefix:?
```
Now all commands work with `?` (e.g. `?help`, `?ban`, etc.)

---

## 🗂️ Project Structure

```
discord-bot/
├── index.js              # Main entry point
├── deploy-commands.js    # Slash command deployer
├── .env.example          # Environment template
├── commands/
│   ├── moderation/       # Ban, kick, mute, warn, etc.
│   ├── utility/          # Help, ping, poll, etc.
│   ├── music/            # Play, queue, volume, etc.
│   ├── tickets/          # Ticket creation & management
│   ├── giveaway/         # Giveaway system
│   ├── config/           # Server configuration
│   ├── info/             # Server/user info commands
│   └── fun/              # Fun & games
├── events/
│   ├── automod.js        # Anti-spam, anti-link, AFK
│   ├── guildMemberAdd.js # Welcome & auto-roles
│   ├── messageDelete.js  # Snipe support
│   └── messageUpdate.js  # Edit snipe support
├── handlers/
│   ├── prefixHandler.js  # Prefix command router
│   ├── slashHandler.js   # Slash command router
│   └── componentHandler.js # Button/modal/select router
├── models/
│   ├── GuildConfig.js    # Server settings schema
│   └── index.js          # User, Ticket, Giveaway, Case schemas
└── utils/
    ├── embeds.js          # Embed factory functions
    ├── permissions.js     # Permission helpers
    ├── logger.js          # Winston logger
    ├── database.js        # MongoDB connection
    ├── ticketManager.js   # Ticket system logic
    └── giveawayManager.js # Giveaway system logic
```

---

## 🛡️ Permissions Required

The bot needs these Discord permissions:
- ✅ Administrator (recommended) **or** individually:
- ✅ Manage Messages, Manage Channels, Manage Roles
- ✅ Ban Members, Kick Members
- ✅ Moderate Members (for timeout/mute)
- ✅ View Audit Log
- ✅ Send Messages, Embed Links, Attach Files
- ✅ Add Reactions, Use External Emojis
- ✅ Connect, Speak (for music)

---

## 🔧 Troubleshooting

**Bot not responding to slash commands:**
→ Run `npm run deploy` and wait a few minutes (or set GUILD_ID for instant deployment)

**Music not working:**
→ Install FFmpeg: `npm install ffmpeg-static` or install system FFmpeg

**MongoDB connection failed:**
→ Bot still works, but modlog/tickets/giveaways require MongoDB. Check your MONGODB_URI.

**Commands not loading:**
→ Check the console for errors. Ensure all files are in the correct directories.

---

## 📝 License

MIT — Free to use, modify, and distribute.
