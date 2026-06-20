const readline = require('readline/promises');
const { stdin: input, stdout: output } = require('process');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const LinkedInAutomator = require('./LinkedInAutomator');

class CLIManager {
  constructor() {
    this.rl = readline.createInterface({ input, output });
    this.automator = new LinkedInAutomator(this.rl);

    // Graceful shutdown on Ctrl+C
    this.rl.on('SIGINT', async () => {
      logger.info('\nReceived SIGINT (Ctrl+C). Shutting down gracefully...');
      if (this.automator) await this.automator.close();
      console.log('\nMade with luv by prajwal solanke ❤️\n');
      process.exit(0);
    });
  }

  async start() {
    logger.step('LinkedIn Automation & Posting Tool');
    
    try {
      await this.automator.initBrowser();
      await this.automator.checkLoginAndNavigate();
      await this.menuLoop();
    } catch (err) {
      logger.error('Fatal Error during execution', err.message || err);
    } finally {
      logger.info('Shutting down...');
      await this.automator.close();
      this.rl.close();
      console.log('\nMade with luv by prajwal solanke ❤️\n');
    }
  }

  async menuLoop() {
    let exitMenu = false;
    while (!exitMenu) {
      logger.step('LINKEDIN AUTOMATION');
      console.log('1) Quick Post (Text Only)');
      console.log('2) Media Post (Image/Video)');
      console.log('3) Interactive Poll');
      console.log('4) Run Automated Queue (posts_queue.json)');
      console.log('5) Delete Recent Post');
      console.log('6) Exit');

      const choice = await this.rl.question(logger.prompt('Select an option (1-6): '));

      switch (choice.trim()) {
        case '1': await this.handlePostFlow(false); break;
        case '2': await this.handlePostFlow(true); break;
        case '3': await this.handleSinglePoll(); break;
        case '4': await this.handleBatchQueue(); break;
        case '5': await this.automator.deleteRecentPost(); break;
        case '6': exitMenu = true; break;
        default: logger.warn('Invalid choice. Please select 1-6.');
      }
    }
  }

  async promptSchedule() {
    let schedDate = '';
    while (true) {
      schedDate = await this.rl.question(logger.prompt('Schedule this? (Enter date YYYY-MM-DD, or leave blank to post NOW): '));
      if (!schedDate.trim()) return null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(schedDate.trim())) break;
      logger.warn('Invalid date format. Please use YYYY-MM-DD.');
    }
    
    logger.info('Note: LinkedIn requires scheduled times to be at least 10 minutes from the current time.');
    let time = '';
    while (true) {
      time = await this.rl.question(logger.prompt('Enter time (e.g. 09:30 AM, 09:45 AM, 10:30 AM): '));
      if (/^(0[1-9]|1[0-2]):[0-5][0-9]\s(AM|PM)$/i.test(time.trim())) break;
      logger.warn('Invalid time format. Please use HH:MM AM/PM.');
    }
    return { date: schedDate.trim(), time: time.trim() };
  }

  async handlePostFlow(withMedia) {
    logger.step(withMedia ? 'Create Media Post' : 'Create Quick Post');
    let text = '';
    while (true) {
      text = await this.rl.question(logger.prompt('Enter your post text: '));
      if (text.trim() || withMedia) break;
      logger.warn('Text cannot be empty for a text-only post.');
    }
    
    let mediaPath = '';
    if (withMedia) {
      while (true) {
        mediaPath = await this.rl.question(logger.prompt('Enter absolute path to image/video: '));
        if (!mediaPath.trim() || !fs.existsSync(mediaPath.trim())) {
          logger.warn('Invalid path or file does not exist. Please enter a valid absolute path.');
          continue;
        }
        if (!mediaPath.trim().match(/\.(jpg|jpeg|png|gif|mp4|mov)$/i)) {
          logger.warn('Invalid file type. LinkedIn only supports standard images (jpg, png, gif) and videos (mp4, mov).');
          continue;
        }
        mediaPath = mediaPath.trim();
        break;
      }
    }

    const schedule = await this.promptSchedule();

    logger.step('Review your post');
    console.log(`Text: "${text}"`);
    if (withMedia) console.log(`Media: ${mediaPath || 'None'}`);
    console.log(`Schedule: ${schedule ? `${schedule.date} at ${schedule.time}` : 'Post Now'}`);

    const confirm = await this.rl.question(logger.prompt('Do you want to proceed? (y/n): '));
    if (confirm.toLowerCase() === 'y') {
      await this.automator.executePostFlow({ type: 'post', text, mediaPath, schedule });
    } else {
      logger.warn('Post cancelled.');
    }
  }

  async handleSinglePoll() {
    logger.step('Create Interactive Poll');
    let question = '';
    while (!question.trim()) {
      question = await this.rl.question(logger.prompt('Enter your poll question: '));
    }
    
    const options = [];
    logger.info('Enter 2 to 4 option choices:');
    while (options.length < 2) {
      options.length = 0; // reset
      for (let i = 1; i <= 4; i++) {
        const opt = await this.rl.question(logger.prompt(`Option ${i}${i > 2 ? ' (optional, press Enter to skip)' : ''}: `));
        if (!opt && i > 2) break;
        if (opt) options.push(opt);
      }
      if (options.length < 2) logger.warn('You must provide at least 2 options.');
    }

    logger.info('Durations: 1) 1 Day  2) 3 Days  3) 1 Week  4) 2 Weeks');
    const durChoice = await this.rl.question(logger.prompt('Choose duration (1-4): '));
    const durationMap = { '1': '1 day', '2': '3 days', '3': '1 week', '4': '2 weeks' };
    const duration = durationMap[durChoice] || '1 week';

    const schedule = await this.promptSchedule();

    logger.step('Review your poll');
    console.log(`Question: "${question}"`);
    console.log(`Options: ${JSON.stringify(options)}`);
    console.log(`Duration: ${duration}`);
    console.log(`Schedule: ${schedule ? `${schedule.date} at ${schedule.time}` : 'Post Now'}`);

    const confirm = await this.rl.question(logger.prompt('Do you want to proceed? (y/n): '));
    if (confirm.toLowerCase() === 'y') {
      await this.automator.executePostFlow({ type: 'poll', question, options, duration, schedule });
    } else {
      logger.warn('Poll cancelled.');
    }
  }

  async handleBatchQueue() {
    logger.step('Batch Queue Processing');
    // Important: __dirname is now src/core, so posts_queue.json is at ../../
    const queuePath = path.join(__dirname, '../../posts_queue.json');
    if (!fs.existsSync(queuePath)) {
      logger.error(`File not found at ${queuePath}`);
      return;
    }

    let queue = [];
    try {
      queue = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
      if (!Array.isArray(queue)) {
        logger.error('posts_queue.json must contain a JSON array.');
        return;
      }
    } catch (e) {
      logger.error('Error parsing posts_queue.json', e.message);
      return;
    }

    logger.info(`Found ${queue.length} items in queue.`);
    const confirm = await this.rl.question(logger.prompt('Start processing the queue? (y/n): '));
    if (confirm.toLowerCase() !== 'y') return;

    for (let i = 0; i < queue.length; i++) {
      logger.step(`Processing item ${i + 1}/${queue.length}`);
      try {
        await this.automator.executePostFlow(queue[i]);
        logger.success(`Finished processing item ${i + 1}`);
        await new Promise(r => setTimeout(r, 3000));
      } catch (e) {
        logger.error(`Error processing item ${i + 1}`, e.message);
        const cont = await this.rl.question(logger.prompt('Continue with the next item? (y/n): '));
        if (cont.toLowerCase() !== 'y') break;
      }
    }
  }
}

module.exports = CLIManager;
