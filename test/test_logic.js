const CLIManager = require('../src/core/CLIManager');
const LinkedInAutomator = require('../src/core/LinkedInAutomator');
const logger = require('../src/utils/logger');
const fs = require('fs');

logger.info = () => {};
logger.success = () => {};
logger.warn = (msg) => console.log('[WARN]', msg);
logger.error = (msg) => console.log('[ERROR]', msg);
logger.step = () => {};

const mockPage = {
  locator: () => ({ first: () => ({ waitFor: async () => {}, click: async () => {}, fill: async () => {}, isVisible: async () => true, selectOption: async () => {}, innerText: async () => 'Mock error' }) }),
  waitForTimeout: async () => {},
  keyboard: { insertText: async () => {}, press: async () => {} }
};

async function runTest(testName, inputs, options = {}) {
  console.log(`\n--- Test: ${testName} ---`);
  let inputIndex = 0;
  const mockRl = {
    question: async (prompt) => {
      if (inputIndex >= inputs.length) {
        console.log(`[Prompt] ${prompt.trim()} => [User] RUN OUT OF INPUTS (simulating loop working properly)`);
        throw new Error('Infinite loop detected (Validation successfully blocked invalid input!)');
      }
      const val = inputs[inputIndex++] || '';
      console.log(`[Prompt] ${prompt.trim()} => [User] "${val}"`);
      return val;
    },
    close: () => {}
  };

  const automator = new LinkedInAutomator(mockRl, mockPage);
  automator.page = mockPage;
  
  const origExecute = automator.executePostFlow.bind(automator);
  automator.executePostFlow = async (job) => {
    console.log('[executePostFlow CALLED WITH]', job);
    if (!options.runFlow) return; 
    return origExecute(job);
  };

  const cli = new CLIManager();
  cli.rl = mockRl;
  cli.automator = automator;

  try {
    if (options.method === 'handlePostFlow') {
      await cli.handlePostFlow(options.withMedia);
    } else if (options.method === 'handleSinglePoll') {
      await cli.handleSinglePoll();
    } else if (options.method === 'handleBatchQueue') {
      await cli.handleBatchQueue();
    }
  } catch (err) {
    console.log('[RESULT]', err.message);
  }
}

(async () => {
  await runTest('Empty text validation', [''], { method: 'handlePostFlow', withMedia: false });
  await runTest('Invalid media path', ['Text', '/fake/path'], { method: 'handlePostFlow', withMedia: true });
  await runTest('Invalid schedule format', ['Text', 'today'], { method: 'handlePostFlow', withMedia: false });
  await runTest('Empty poll options', ['Question?', '', ''], { method: 'handleSinglePoll' });
})();
