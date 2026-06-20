const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const SELECTORS = require('../utils/selectors');

class LinkedInAutomator {
  constructor(rlInterface, page = null) {
    this.rl = rlInterface;
    this.browser = null;
    this.context = null;
    this.page = page;
    this.authFile = path.join(__dirname, '../../auth.json');
  }

  async initBrowser() {
    logger.info('Launching browser...');
    this.browser = await chromium.launch({ headless: false, args: ['--start-maximized'] });
    const contextOptions = { viewport: null };
    if (fs.existsSync(this.authFile)) {
      logger.info('Found auth.json. Loading state...');
      contextOptions.storageState = this.authFile;
    }
    this.context = await this.browser.newContext(contextOptions);
    this.page = await this.context.newPage();
  }

  async safeClick(selectors, friendlyName, timeoutMs = 5000) {
    logger.info(`Attempting to click: ${friendlyName}`);
    for (const selector of selectors) {
      try {
        const locator = this.page.locator(selector).first();
        await locator.waitFor({ state: 'visible', timeout: timeoutMs });
        await locator.click({ timeout: timeoutMs });
        logger.success(`Clicked ${friendlyName}`);
        return true;
      } catch (e) { /* Try next */ }
    }
    logger.warn(`Could not auto-click "${friendlyName}".`);
    await this.rl.question(logger.prompt(`Please manually click "${friendlyName}" and press Enter...`));
    return false;
  }

  async safeFill(selectors, value, friendlyName, timeoutMs = 5000) {
    logger.info(`Entering text for: ${friendlyName}`);
    for (const selector of selectors) {
      try {
        const locator = this.page.locator(selector).first();
        await locator.waitFor({ state: 'visible', timeout: timeoutMs });
        
        // For LinkedIn's contenteditable editor, direct insertText is much more reliable
        if (selector.includes('textbox') || selector.includes('ql-editor')) {
          await locator.click({ timeout: timeoutMs });
          await this.page.keyboard.insertText(value);
          logger.success(`Typed text for ${friendlyName}`);
          return true;
        } else {
          await locator.click({ timeout: timeoutMs });
          await locator.fill(value, { timeout: timeoutMs });
          logger.success(`Entered text for ${friendlyName}`);
          return true;
        }
      } catch (e) {
        try {
          const loc = this.page.locator(selector).first();
          await loc.click({ timeout: timeoutMs });
          await this.page.keyboard.insertText(value);
          logger.success(`Typed text for ${friendlyName}`);
          return true;
        } catch (err) { /* Try next */ }
      }
    }
    logger.warn(`Could not auto-fill "${friendlyName}".`);
    logger.info(`Value needed: "${value}"`);
    await this.rl.question(logger.prompt(`Please manually fill the field above and press Enter...`));
    return false;
  }

  async checkLoginAndNavigate() {
    logger.step('Authentication Phase');
    logger.info('Navigating to LinkedIn...');
    await this.page.goto('https://www.linkedin.com/');

    try {
      await this.page.waitForURL('**/feed/**', { timeout: 5000 });
      logger.success('Logged in successfully via saved state!');
      return;
    } catch (e) {
      logger.step('MANUAL LOGIN REQUIRED');
      await this.rl.question(logger.prompt('Log into your LinkedIn account and wait for the feed to load. Press [Enter] when ready...'));

      try {
        await this.page.waitForURL('**/feed/**', { timeout: 15000 });
        logger.success('Login detected!');
        await this.context.storageState({ path: this.authFile });
        logger.info('Saved auth.json for future use.');
      } catch (err) {
        logger.warn('Could not auto-detect feed header after manual login.');
        const answer = await this.rl.question(logger.prompt('Are you logged in and viewing the feed? (y/n): '));
        if (answer.toLowerCase() !== 'y') throw new Error('Login aborted by user.');
        await this.context.storageState({ path: this.authFile });
      }
    }
  }

  async ensureFeedPage() {
    logger.info('Navigating to LinkedIn feed for clean state...');
    await this.page.goto('https://www.linkedin.com/feed/');
    await this.page.waitForLoadState('domcontentloaded');
    // Ensure the feed is actually ready
    await this.page.locator('text="Start a post"').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  }

  async executePostFlow(job) {
    logger.step(`Executing Job: ${job.type.toUpperCase()}`);
    
    // Validation
    if (job.type === 'post' && (!job.text || job.text.trim() === '') && (!job.mediaPath || job.mediaPath.trim() === '')) {
      logger.warn('Cannot post empty content (no text and no media). Aborting job.');
      return;
    }
    
    if (job.type === 'poll') {
      if (!job.question || job.question.trim() === '') {
        logger.warn('Cannot create poll without a question. Aborting job.');
        return;
      }
      if (!job.options || job.options.length < 2) {
        logger.warn('Cannot create poll with less than 2 options. Aborting job.');
        return;
      }
    }

    await this.ensureFeedPage();
    await this.page.waitForLoadState('domcontentloaded');
    await this.page.waitForTimeout(2000);

    // 1. Start post
    await this.safeClick(SELECTORS.post.startPost, 'Start a post');
    await this.page.waitForTimeout(1500);

    if (job.type === 'post') {
      // Media upload
      if (job.mediaPath && job.mediaPath.trim() !== '') {
        const resolvedPath = path.resolve(job.mediaPath.trim());
        if (fs.existsSync(resolvedPath)) {
          logger.info(`Uploading media: ${resolvedPath}`);
          try {
            const [fileChooser] = await Promise.all([
              this.page.waitForEvent('filechooser', { timeout: 15000 }),
              this.safeClick(['button[aria-label="Add media"]', 'button[aria-label="Add a photo"]'], 'Add media icon')
            ]);
            await fileChooser.setFiles(resolvedPath);
            await this.page.waitForTimeout(3000);
            await this.safeClick(SELECTORS.post.mediaDone, 'Done uploading media');
            await this.page.waitForTimeout(1500);
          } catch (e) {
            logger.warn(`Failed to auto-upload media: ${e.message}`);
            await this.rl.question(logger.prompt('Please upload media manually and close the dialog, then press Enter...'));
          }
        } else {
          logger.warn(`Media file not found at ${resolvedPath}. Posting text only.`);
        }
      }
      // Text
      await this.safeFill(SELECTORS.post.textArea, job.text, 'Post Text Box');
      await this.page.waitForTimeout(1500);

    } else if (job.type === 'poll') {
      // Open Poll
      const pollVisible = await this.page.locator(SELECTORS.poll.createPoll[0]).isVisible().catch(()=>false);
      if (!pollVisible) {
        await this.safeClick(SELECTORS.poll.moreOptions, 'More (+) Options');
        await this.page.waitForTimeout(1000);
      }
      await this.safeClick(SELECTORS.poll.createPoll, 'Create a Poll');
      await this.page.waitForTimeout(1500);

      // Question
      await this.safeFill(SELECTORS.poll.questionBox, job.question, 'Poll Question');
      
      // Options
      for (let idx = 0; idx < job.options.length; idx++) {
        const placeholder = idx === 0 ? 'E.g., Public transportation' : (idx === 1 ? 'E.g., Drive myself' : `Option ${idx + 1}`);
        if (idx >= 2) {
          const vis = await this.page.locator(SELECTORS.poll.optionInput(idx + 1, placeholder)[0]).isVisible().catch(()=>false);
          if (!vis) {
            await this.safeClick(SELECTORS.poll.addOptionBtn, 'Add Option');
            await this.page.waitForTimeout(500);
          }
        }
        await this.safeFill(SELECTORS.poll.optionInput(idx + 1, placeholder), job.options[idx], `Option ${idx + 1}`);
      }

      // Duration
      try {
        const selectLoc = this.page.locator(SELECTORS.poll.durationSelect).first();
        await selectLoc.waitFor({ state: 'visible', timeout: 3000 });
        const dur = job.duration.toLowerCase();
        let val = '7';
        if (dur.includes('1 day')) val = '1';
        else if (dur.includes('3 days')) val = '3';
        else if (dur.includes('1 week')) val = '7';
        else if (dur.includes('2 weeks')) val = '14';
        await selectLoc.selectOption({ value: val });
        logger.success(`Set duration to ${job.duration}`);
      } catch (e) {
        logger.warn('Failed to select duration auto.');
        await this.rl.question(logger.prompt(`Set duration to "${job.duration}" manually and press Enter...`));
      }

      await this.safeClick(SELECTORS.poll.doneBtn, 'Done configuring poll');
      await this.page.waitForTimeout(1500);
    }

    // Scheduling
    if (job.schedule) {
      logger.info(`Scheduling post for ${job.schedule.date} at ${job.schedule.time}`);
      await this.safeClick(SELECTORS.schedule.clockBtn, 'Schedule post (Clock icon)');
      await this.page.waitForTimeout(1500);
      
      const parts = job.schedule.date.split('-');
      const formattedDate = parts.length === 3 ? `${parts[1]}/${parts[2]}/${parts[0]}` : job.schedule.date;
      
      await this.safeFill(SELECTORS.schedule.dateInput, formattedDate, 'Schedule Date');
      // Sometimes clearing the time field is necessary if it auto-fills
      try {
          const timeInputLoc = this.page.locator(SELECTORS.schedule.timeInput[0]).first();
          await timeInputLoc.fill(job.schedule.time);
          logger.success(`Entered text for Schedule Time`);
      } catch(e) {
          await this.safeFill(SELECTORS.schedule.timeInput, job.schedule.time, 'Schedule Time');
      }
      
      await this.page.waitForTimeout(500);
      await this.page.keyboard.press('Enter'); // confirm timepicker
      await this.page.waitForTimeout(500);
      await this.safeClick(SELECTORS.schedule.nextBtn, 'Next (Schedule dialog)');
      await this.page.waitForTimeout(1500);

      // Check if there is a validation error (e.g., time < 10 mins from now)
      const errorMsgLoc = this.page.locator('.artdeco-inline-feedback__message, p.artdeco-inline-feedback--error').first();
      if (await errorMsgLoc.isVisible().catch(() => false)) {
        const errorText = await errorMsgLoc.innerText();
        logger.warn(`Scheduling Error: ${errorText}`);
        await this.rl.question(logger.prompt('Please fix the schedule time manually in the browser, click Next, and then press Enter here...'));
      }
    }

    // Submit
    const btnText = job.schedule ? 'Schedule' : 'Post';
    await this.safeClick(SELECTORS.post.submitBtn(btnText), btnText);
    logger.success(`🎉 Content was successfully ${job.schedule ? 'scheduled' : 'posted'}!`);
    await this.page.waitForTimeout(2000);
  }

  async deleteRecentPost() {
    logger.step('Delete Recent Post');
    await this.page.waitForLoadState('domcontentloaded');
    logger.info('Navigating to recent activity...');
    await this.page.goto('https://www.linkedin.com/in/me/recent-activity/shares/');
    await this.page.waitForTimeout(3000);

    const controlMenu = this.page.locator('button.feed-shared-control-menu__trigger, button[aria-label^="Open control menu"]').first();
    try {
      await controlMenu.waitFor({ state: 'visible', timeout: 5000 });
      
      const confirm = await this.rl.question(logger.prompt('Are you sure you want to delete your most recent post? (y/n): '));
      if (confirm.toLowerCase() !== 'y') {
        logger.warn('Deletion cancelled.');
        return;
      }

      await controlMenu.click();
      logger.info('Opened control menu for the most recent post.');
      await this.page.waitForTimeout(1000);

      const deleteOption = this.page.locator('.feed-shared-control-menu__content').locator('text="Delete post"').first();
      await deleteOption.click();
      logger.info('Clicked Delete post option.');
      await this.page.waitForTimeout(1000);

      const confirmBtn = this.page.locator('button.artdeco-button--primary:has-text("Delete")').first();
      await confirmBtn.click();
      logger.success('🎉 Post successfully deleted!');
      await this.page.waitForTimeout(2000);
    } catch (err) {
      logger.warn(`Could not auto-delete post: ${err.message}`);
      await this.rl.question(logger.prompt('Please delete the post manually and press Enter to continue...'));
    }
  }

  async close() {
    if (this.browser) await this.browser.close();
  }
}


module.exports = LinkedInAutomator;
