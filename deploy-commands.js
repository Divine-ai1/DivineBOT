// ============================================================
//  deploy-commands.js
//  Run this with: node deploy-commands.js
//  Deploys slash commands to Discord
// ============================================================

require('dotenv').config();
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

const commands = [];
const commandDirs = fs.readdirSync(path.join(__dirname, 'commands'));

for (const dir of commandDirs) {
  const files = fs.readdirSync(path.join(__dirname, 'commands', dir)).filter(f => f.endsWith('.js'));
  for (const file of files) {
    const module = require(`./commands/${dir}/${file}`);
    // Handle both single-export and multi-export command files
    const exports = Object.values(module);
    for (const cmd of exports) {
      if (cmd?.data?.toJSON) {
        commands.push(cmd.data.toJSON());
      }
    }
  }
}

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`\n🔄 Deploying ${commands.length} slash commands...`);

    let data;
    if (process.env.GUILD_ID) {
      // Guild-specific (instant)
      data = await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
        { body: commands }
      );
      console.log(`✅ Deployed ${data.length} commands to guild ${process.env.GUILD_ID} (instant)`);
    } else {
      // Global (up to 1 hour)
      data = await rest.put(
        Routes.applicationCommands(process.env.CLIENT_ID),
        { body: commands }
      );
      console.log(`✅ Deployed ${data.length} commands globally (may take up to 1 hour to propagate)`);
    }

    console.log('\n📋 Deployed commands:');
    data.forEach(cmd => console.log(`  /${cmd.name}`));
  } catch (error) {
    console.error('❌ Deployment failed:', error);
  }
})();
