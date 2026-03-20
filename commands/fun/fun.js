// ============================================================
//  commands/fun/fun.js
//  Fun & games: 8ball, coinflip, dice, rps, joke, meme,
//  trivia, wouldyourather, truth, dare, roulette, compliment,
//  roast, ships, rate, hack (fake), pp, gay, iq, and more
// ============================================================

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { success, error, info, base, Colors } = require('../../utils/embeds');
const axios = require('axios');

const replyTo = (ctx, isSlash, payload) => {
  if (isSlash) {
    if (ctx.deferred) return ctx.editReply(payload);
    return ctx.reply(payload);
  }
  return ctx.reply(payload);
};

// ─── 8BALL ────────────────────────────────────────────────────
const eightball = {
  name: '8ball',
  aliases: ['8b', 'magic8', 'ask'],
  description: 'Ask the magic 8-ball',
  data: new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Ask the magic 8-ball a question')
    .addStringOption(o => o.setName('question').setDescription('Your question').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const question = isSlash ? ctx.options.getString('question') : argsOrClient.join(' ');

    const responses = [
      '✅ It is certain.', '✅ It is decidedly so.', '✅ Without a doubt.',
      '✅ Yes, definitely.', '✅ You may rely on it.', '✅ As I see it, yes.',
      '✅ Most likely.', '✅ Outlook good.', '✅ Yes.', '✅ Signs point to yes.',
      '🤔 Reply hazy, try again.', '🤔 Ask again later.', '🤔 Better not tell you now.',
      '🤔 Cannot predict now.', '🤔 Concentrate and ask again.',
      '❌ Don\'t count on it.', '❌ My reply is no.', '❌ My sources say no.',
      '❌ Outlook not so good.', '❌ Very doubtful.',
    ];
    const response = responses[Math.floor(Math.random() * responses.length)];
    const embed = base(Colors.PRIMARY)
      .setTitle('🎱 Magic 8-Ball')
      .addFields(
        { name: '❓ Question', value: question, inline: false },
        { name: '🔮 Answer', value: response, inline: false },
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── COINFLIP ─────────────────────────────────────────────────
const coinflip = {
  name: 'coinflip',
  aliases: ['flip', 'coin', 'cf'],
  description: 'Flip a coin',
  data: new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Flip a coin')
    .addStringOption(o => o.setName('guess').setDescription('Your guess').addChoices(
      { name: 'Heads', value: 'heads' }, { name: 'Tails', value: 'tails' }
    )),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const guess = isSlash ? ctx.options.getString('guess') : argsOrClient[0]?.toLowerCase();
    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const won = guess && guess === result;

    const embed = base(won ? Colors.SUCCESS : Colors.PRIMARY)
      .setTitle(`🪙 Coin Flip — ${result.charAt(0).toUpperCase() + result.slice(1)}!`)
      .setDescription(
        guess
          ? (won ? `✅ You guessed **${guess}** and won!` : `❌ You guessed **${guess}** but got **${result}**.`)
          : `The coin landed on **${result}**!`
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── DICE ─────────────────────────────────────────────────────
const dice = {
  name: 'dice',
  aliases: ['roll', 'die', 'd'],
  description: 'Roll dice (e.g. 2d6, 1d20)',
  data: new SlashCommandBuilder()
    .setName('dice')
    .setDescription('Roll dice (e.g. 2d6)')
    .addStringOption(o => o.setName('notation').setDescription('Dice notation (e.g. 2d6, 1d20)').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const notation = isSlash ? ctx.options.getString('notation') : argsOrClient[0] || '1d6';
    const match = notation.match(/^(\d+)d(\d+)$/i);

    if (!match) return replyTo(ctx, isSlash, { embeds: [error('Invalid Notation', 'Use format like `2d6` or `1d20`.')] });

    const count = Math.min(parseInt(match[1]), 20);
    const sides = Math.min(parseInt(match[2]), 1000);
    if (sides < 2) return replyTo(ctx, isSlash, { embeds: [error('Invalid Dice', 'Dice must have at least 2 sides.')] });

    const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
    const total = rolls.reduce((a, b) => a + b, 0);

    const embed = base(Colors.PRIMARY)
      .setTitle(`🎲 Dice Roll: ${notation}`)
      .addFields(
        { name: 'Rolls', value: rolls.join(', '), inline: true },
        { name: 'Total', value: String(total), inline: true },
        { name: 'Average', value: (total / count).toFixed(1), inline: true },
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── RPS ──────────────────────────────────────────────────────
const rps = {
  name: 'rps',
  aliases: ['rockpaperscissors', 'roshambo'],
  description: 'Play rock, paper, scissors',
  data: new SlashCommandBuilder()
    .setName('rps')
    .setDescription('Play rock, paper, scissors')
    .addStringOption(o => o.setName('choice').setDescription('Your choice').setRequired(true).addChoices(
      { name: '🪨 Rock', value: 'rock' },
      { name: '📄 Paper', value: 'paper' },
      { name: '✂️ Scissors', value: 'scissors' },
    )),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const choices = ['rock', 'paper', 'scissors'];
    const emojis = { rock: '🪨', paper: '📄', scissors: '✂️' };
    const player = isSlash ? ctx.options.getString('choice') : argsOrClient[0]?.toLowerCase();
    const bot = choices[Math.floor(Math.random() * 3)];

    if (!choices.includes(player)) return replyTo(ctx, isSlash, { embeds: [error('Invalid Choice', 'Choose rock, paper, or scissors.')] });

    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    let result, color;
    if (player === bot) { result = '🤝 It\'s a tie!'; color = Colors.WARNING; }
    else if (beats[player] === bot) { result = '🎉 You win!'; color = Colors.SUCCESS; }
    else { result = '😢 You lose!'; color = Colors.ERROR; }

    const embed = base(color)
      .setTitle('🎮 Rock, Paper, Scissors')
      .addFields(
        { name: 'Your Choice', value: `${emojis[player]} ${player}`, inline: true },
        { name: 'My Choice', value: `${emojis[bot]} ${bot}`, inline: true },
        { name: 'Result', value: result, inline: false },
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── JOKE ─────────────────────────────────────────────────────
const joke = {
  name: 'joke',
  aliases: ['dadjoke', 'funny'],
  description: 'Get a random joke',
  cooldown: 5,
  data: new SlashCommandBuilder().setName('joke').setDescription('Get a random joke'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    try {
      const res = await axios.get('https://official-joke-api.appspot.com/random_joke', { timeout: 5000 });
      const embed = base(Colors.PRIMARY)
        .setTitle('😂 Random Joke')
        .addFields(
          { name: '📢 Setup', value: res.data.setup, inline: false },
          { name: '🥁 Punchline', value: `||${res.data.punchline}||`, inline: false },
        );
      return replyTo(ctx, isSlash, { embeds: [embed] });
    } catch {
      const jokes = [
        { setup: 'Why don\'t scientists trust atoms?', punchline: 'Because they make up everything!' },
        { setup: 'I told my wife she was drawing her eyebrows too high.', punchline: 'She looked surprised.' },
        { setup: 'What do you call fake spaghetti?', punchline: 'An impasta!' },
        { setup: 'Why can\'t you give Elsa a balloon?', punchline: 'Because she\'ll let it go!' },
        { setup: 'I used to hate facial hair...', punchline: 'but then it grew on me.' },
      ];
      const j = jokes[Math.floor(Math.random() * jokes.length)];
      const embed = base(Colors.PRIMARY)
        .setTitle('😂 Random Joke')
        .addFields(
          { name: '📢 Setup', value: j.setup },
          { name: '🥁 Punchline', value: `||${j.punchline}||` },
        );
      return replyTo(ctx, isSlash, { embeds: [embed] });
    }
  }
};

// ─── CHOOSE ───────────────────────────────────────────────────
const choose = {
  name: 'choose',
  aliases: ['pick', 'decide', 'random'],
  description: 'Choose between options',
  data: new SlashCommandBuilder()
    .setName('choose')
    .setDescription('Choose between multiple options')
    .addStringOption(o => o.setName('options').setDescription('Options separated by | or comma').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const optStr = isSlash ? ctx.options.getString('options') : argsOrClient.join(' ');
    const options = optStr.split(/[|,]/).map(s => s.trim()).filter(Boolean);

    if (options.length < 2) return replyTo(ctx, isSlash, { embeds: [error('Too Few Options', 'Provide at least 2 options separated by | or comma.')] });

    const chosen = options[Math.floor(Math.random() * options.length)];
    return replyTo(ctx, isSlash, { embeds: [base(Colors.PRIMARY).setTitle('🎯 Decision Made').setDescription(`I choose: **${chosen}**`)] });
  }
};

// ─── WOULD YOU RATHER ─────────────────────────────────────────
const wouldyourather = {
  name: 'wouldyourather',
  aliases: ['wyr', 'rather'],
  description: 'Get a would you rather question',
  data: new SlashCommandBuilder().setName('wouldyourather').setDescription('Get a would you rather question'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const questions = [
      ['be able to fly', 'be invisible'],
      ['live without music', 'live without internet'],
      ['fight 1 horse-sized duck', 'fight 100 duck-sized horses'],
      ['be always cold', 'be always hot'],
      ['have unlimited money but no friends', 'have great friends but no money'],
      ['never eat pizza again', 'never eat ice cream again'],
      ['be a superhero', 'be a supervillain'],
      ['know when you die', 'know how you die'],
      ['speak all languages', 'play all instruments perfectly'],
      ['be famous but miserable', 'unknown but happy'],
    ];
    const q = questions[Math.floor(Math.random() * questions.length)];
    const embed = base(Colors.PRIMARY)
      .setTitle('🤔 Would You Rather...')
      .addFields(
        { name: '🅰️ Option A', value: q[0], inline: true },
        { name: '🅱️ Option B', value: q[1], inline: true },
      );
    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── TRUTH ────────────────────────────────────────────────────
const truth = {
  name: 'truth',
  aliases: ['tod', 'truthquestion'],
  description: 'Get a truth question',
  data: new SlashCommandBuilder().setName('truth').setDescription('Get a truth or dare — truth question'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const questions = [
      'What\'s the most embarrassing thing you\'ve ever done?',
      'Have you ever lied to get out of trouble?',
      'What\'s your biggest regret?',
      'Have you ever cheated on a test?',
      'What\'s the weirdest dream you\'ve ever had?',
      'What\'s something you\'ve never told your parents?',
      'Have you ever ghosted someone?',
      'What\'s your guilty pleasure?',
      'What\'s the biggest lie you\'ve ever told?',
      'Who do you have a crush on right now?',
    ];
    return replyTo(ctx, isSlash, { embeds: [base(Colors.INFO).setTitle('💬 Truth').setDescription(questions[Math.floor(Math.random() * questions.length)])] });
  }
};

// ─── DARE ─────────────────────────────────────────────────────
const dare = {
  name: 'dare',
  aliases: ['darechallenge'],
  description: 'Get a dare',
  data: new SlashCommandBuilder().setName('dare').setDescription('Get a truth or dare — dare'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const dares = [
      'Send a selfie to the group chat.',
      'Do your best impression of another member.',
      'Change your nickname to "I am a potato" for 10 minutes.',
      'Send a voice message singing Happy Birthday.',
      'Write a poem about the person to your left.',
      'Do 10 push-ups right now.',
      'Speak in rhymes for the next 5 minutes.',
      'Let someone else send one message from your account.',
      'Share your most embarrassing photo.',
      'Text your crush right now.',
    ];
    return replyTo(ctx, isSlash, { embeds: [base(Colors.WARNING).setTitle('🎯 Dare').setDescription(dares[Math.floor(Math.random() * dares.length)])] });
  }
};

// ─── RATE ─────────────────────────────────────────────────────
const rate = {
  name: 'rate',
  aliases: ['rateme', 'howgood'],
  description: 'Rate something out of 10',
  data: new SlashCommandBuilder()
    .setName('rate')
    .setDescription('Rate something out of 10')
    .addStringOption(o => o.setName('thing').setDescription('What to rate').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const thing = isSlash ? ctx.options.getString('thing') : argsOrClient.join(' ');
    const rating = Math.floor(Math.random() * 11);
    const bar = '█'.repeat(rating) + '░'.repeat(10 - rating);
    const color = rating >= 7 ? Colors.SUCCESS : rating >= 4 ? Colors.WARNING : Colors.ERROR;

    return replyTo(ctx, isSlash, { embeds: [base(color)
      .setTitle('⭐ Rating')
      .addFields(
        { name: 'Subject', value: thing, inline: true },
        { name: 'Rating', value: `${rating}/10`, inline: true },
        { name: 'Progress', value: `\`${bar}\``, inline: false },
      )] });
  }
};

// ─── SHIP ─────────────────────────────────────────────────────
const ship = {
  name: 'ship',
  aliases: ['love', 'lovemeter'],
  description: 'Ship two users together',
  data: new SlashCommandBuilder()
    .setName('ship')
    .setDescription('Check the compatibility of two users')
    .addUserOption(o => o.setName('user1').setDescription('First user').setRequired(true))
    .addUserOption(o => o.setName('user2').setDescription('Second user').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const user1 = isSlash ? ctx.options.getUser('user1') : ctx.mentions.users.first();
    const user2 = isSlash ? ctx.options.getUser('user2') : [...ctx.mentions.users.values()][1];

    if (!user1 || !user2) return replyTo(ctx, isSlash, { embeds: [error('Need Two Users', 'Mention two users to ship!')] });

    const score = Math.floor(Math.random() * 101);
    const heart = score >= 75 ? '💖' : score >= 50 ? '💕' : score >= 25 ? '💔' : '💀';
    const bar = '█'.repeat(Math.floor(score / 10)) + '░'.repeat(10 - Math.floor(score / 10));

    return replyTo(ctx, isSlash, { embeds: [base(Colors.PRIMARY)
      .setTitle(`${heart} Compatibility`)
      .setDescription(`**${user1.username}** x **${user2.username}**`)
      .addFields(
        { name: '💯 Score', value: `${score}%`, inline: true },
        { name: '📊 Meter', value: `\`${bar}\``, inline: true },
      )] });
  }
};

// ─── IQ ───────────────────────────────────────────────────────
const iq = {
  name: 'iq',
  aliases: ['smartness', 'intelligence'],
  description: 'Check someone\'s IQ (for fun!)',
  data: new SlashCommandBuilder()
    .setName('iq')
    .setDescription('Check someone\'s IQ (just for fun!)')
    .addUserOption(o => o.setName('user').setDescription('User (default: yourself)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const target = isSlash ? (ctx.options.getUser('user') || ctx.user) : (ctx.mentions.users.first() || ctx.author);
    const iqScore = Math.floor(Math.random() * 200) + 1;
    const comment = iqScore >= 150 ? 'Genius 🧠' : iqScore >= 120 ? 'Above average 📚' : iqScore >= 90 ? 'Average 😊' : iqScore >= 60 ? 'Below average 🤔' : 'Uhh... 💀';

    return replyTo(ctx, isSlash, { embeds: [base(Colors.PRIMARY)
      .setTitle('🧠 IQ Test')
      .setDescription(`**${target.username}'s IQ:** ${iqScore}\n${comment}`)] });
  }
};

// ─── COMPLIMENT ───────────────────────────────────────────────
const compliment = {
  name: 'compliment',
  aliases: ['nice', 'comp'],
  description: 'Give someone a compliment',
  data: new SlashCommandBuilder()
    .setName('compliment')
    .setDescription('Give someone a compliment')
    .addUserOption(o => o.setName('user').setDescription('User to compliment').setRequired(true)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const target = isSlash ? ctx.options.getUser('user') : ctx.mentions.users.first();
    if (!target) return replyTo(ctx, isSlash, { embeds: [error('No User', 'Mention a user to compliment.')] });

    const compliments = [
      'You light up every room you enter! ✨',
      'Your kindness is truly inspiring! 💖',
      'You have the best sense of humor! 😄',
      'You\'re one of a kind — the world needs more people like you! 🌟',
      'You\'re incredibly talented and don\'t even realize it! 🎨',
      'You always know exactly what to say! 💬',
      'Your positivity is contagious! ☀️',
      'You make everything better just by being here! 🌈',
    ];

    const c = compliments[Math.floor(Math.random() * compliments.length)];
    return replyTo(ctx, isSlash, { embeds: [base(Colors.SUCCESS).setTitle('💌 Compliment').setDescription(`${target}\n\n${c}`)] });
  }
};

// ─── NUMBER FACT ──────────────────────────────────────────────
const numberfact = {
  name: 'numberfact',
  aliases: ['nf', 'mathfact'],
  description: 'Get a fact about a number',
  data: new SlashCommandBuilder()
    .setName('numberfact')
    .setDescription('Get a fact about a number')
    .addIntegerOption(o => o.setName('number').setDescription('Number (random if omitted)')),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const num = isSlash ? (ctx.options.getInteger('number') ?? Math.floor(Math.random() * 1000)) : parseInt(argsOrClient[0]) || Math.floor(Math.random() * 1000);

    try {
      const res = await axios.get(`http://numbersapi.com/${num}`, { timeout: 5000 });
      return replyTo(ctx, isSlash, { embeds: [base(Colors.INFO).setTitle(`🔢 Number Fact: ${num}`).setDescription(res.data)] });
    } catch {
      return replyTo(ctx, isSlash, { embeds: [error('API Error', 'Could not fetch number fact right now.')] });
    }
  }
};

// ─── GUESS NUMBER ─────────────────────────────────────────────
const guessnumber = {
  name: 'guessnumber',
  aliases: ['gn', 'guess'],
  description: 'Play a guess the number game',
  guildOnly: true,
  data: new SlashCommandBuilder()
    .setName('guessnumber')
    .setDescription('Start a guess the number game')
    .addIntegerOption(o => o.setName('max').setDescription('Max number (default: 100)').setMinValue(10).setMaxValue(1000)),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const max = isSlash ? (ctx.options.getInteger('max') || 100) : 100;
    const answer = Math.floor(Math.random() * max) + 1;

    await replyTo(ctx, isSlash, { embeds: [base(Colors.PRIMARY)
      .setTitle('🎰 Guess the Number!')
      .setDescription(`I'm thinking of a number between **1 and ${max}**!\nYou have **30 seconds** and **5 guesses**. Reply with your guess!`)] });

    const user = isSlash ? ctx.user : ctx.author;
    const channel = ctx.channel;
    const filter = m => m.author.id === user.id && !isNaN(m.content);
    const collector = channel.createMessageCollector({ filter, time: 30000, max: 5 });

    collector.on('collect', async m => {
      const guess = parseInt(m.content);
      if (guess === answer) {
        collector.stop('won');
        return m.reply({ embeds: [success('🎉 Correct!', `You guessed **${answer}** correctly!`)] });
      }
      if (guess < answer) m.reply(`📈 Too low! Try higher.`);
      else m.reply(`📉 Too high! Try lower.`);
    });

    collector.on('end', (_, reason) => {
      if (reason !== 'won') channel.send({ embeds: [error('Game Over', `The answer was **${answer}**. Better luck next time!`)] });
    });
  }
};

// ─── TRIVIA ───────────────────────────────────────────────────
const trivia = {
  name: 'trivia',
  aliases: ['quiz', 'question'],
  description: 'Answer a trivia question',
  guildOnly: true,
  cooldown: 10,
  data: new SlashCommandBuilder().setName('trivia').setDescription('Answer a trivia question'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    if (isSlash) await ctx.deferReply();

    try {
      const res = await axios.get('https://opentdb.com/api.php?amount=1&type=multiple', { timeout: 5000 });
      const q = res.data.results[0];
      const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#039;/g, "'").replace(/&quot;/g, '"');
      const question = decode(q.question);
      const correct = decode(q.correct_answer);
      const wrong = q.incorrect_answers.map(decode);
      const options = [...wrong, correct].sort(() => Math.random() - 0.5);
      const letters = ['🇦', '🇧', '🇨', '🇩'];

      const embed = base(Colors.PRIMARY)
        .setTitle('🧠 Trivia')
        .addFields(
          { name: 'Category', value: q.category, inline: true },
          { name: 'Difficulty', value: q.difficulty, inline: true },
          { name: '❓ Question', value: question, inline: false },
          { name: 'Options', value: options.map((o, i) => `${letters[i]} ${o}`).join('\n'), inline: false },
        )
        .setFooter({ text: 'You have 15 seconds to answer!' });

      await replyTo(ctx, isSlash, { embeds: [embed] });

      const user = isSlash ? ctx.user : ctx.author;
      const filter = m => m.author.id === user.id;
      const collected = await ctx.channel.awaitMessages({ filter, max: 1, time: 15000 }).catch(() => null);

      if (!collected?.size) return ctx.channel.send({ embeds: [error('Time Up!', `The answer was **${correct}**.`)] });

      const answer = collected.first().content.trim();
      const correctLetter = letters[options.indexOf(correct)];
      const isCorrect = answer.toLowerCase() === correct.toLowerCase() || answer === correctLetter;

      ctx.channel.send({ embeds: [isCorrect
        ? success('✅ Correct!', `The answer is **${correct}**. Well done!`)
        : error('❌ Wrong!', `The correct answer was **${correct}**.`)] });
    } catch {
      return replyTo(ctx, isSlash, { embeds: [error('API Error', 'Could not fetch trivia question. Try again later.')] });
    }
  }
};

// ─── SLOT MACHINE ─────────────────────────────────────────────
const slots = {
  name: 'slots',
  aliases: ['slot', 'slotmachine'],
  description: 'Spin the slot machine',
  cooldown: 5,
  data: new SlashCommandBuilder().setName('slots').setDescription('Spin the slot machine!'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const symbols = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '🎰', '7️⃣'];
    const spin = () => symbols[Math.floor(Math.random() * symbols.length)];
    const reels = [spin(), spin(), spin()];

    const jackpot = reels.every(r => r === reels[0]);
    const twoMatch = reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2];

    const embed = base(jackpot ? Colors.GIVEAWAY : twoMatch ? Colors.SUCCESS : Colors.PRIMARY)
      .setTitle('🎰 Slot Machine')
      .setDescription(`\`[ ${reels.join(' | ')} ]\``)
      .addFields({ name: 'Result', value: jackpot ? '🎉 **JACKPOT!**' : twoMatch ? '✅ Two of a kind!' : '❌ No match. Try again!' });

    return replyTo(ctx, isSlash, { embeds: [embed] });
  }
};

// ─── RANDOM FACT ──────────────────────────────────────────────
const fact = {
  name: 'fact',
  aliases: ['randomfact', 'didyouknow'],
  description: 'Get a random fact',
  data: new SlashCommandBuilder().setName('fact').setDescription('Get a random fact'),

  async execute(ctx, argsOrClient, client) {
    const isSlash = ctx.isChatInputCommand?.();
    const facts = [
      'A group of flamingos is called a flamboyance.',
      'Honey never spoils. Archaeologists have found 3,000-year-old honey in Egyptian tombs.',
      'The shortest war in history was between Britain and Zanzibar in 1896. It lasted 38-45 minutes.',
      'Cleopatra lived closer in time to the Moon landing than to the construction of the Great Pyramid.',
      'A day on Venus is longer than a year on Venus.',
      'The human nose can detect over 1 trillion different scents.',
      'Bananas are technically berries, but strawberries are not.',
      'Octopuses have three hearts and blue blood.',
      'The Eiffel Tower can grow up to 15 cm taller in summer due to thermal expansion.',
      'A single cloud can weigh more than 1 million pounds.',
    ];
    return replyTo(ctx, isSlash, { embeds: [base(Colors.INFO).setTitle('💡 Random Fact').setDescription(facts[Math.floor(Math.random() * facts.length)])] });
  }
};

module.exports = {
  eightball, coinflip, dice, rps, joke, choose,
  wouldyourather, truth, dare, rate, ship, iq,
  compliment, numberfact, guessnumber, trivia, slots, fact,
};
