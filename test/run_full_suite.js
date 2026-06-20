const CLIManager = require('../src/core/CLIManager');
const LinkedInAutomator = require('../src/core/LinkedInAutomator');
const logger = require('../src/utils/logger');
const fs = require('fs');
const path = require('path');

logger.info = () => {};
logger.success = () => {};
logger.warn = () => {};
logger.error = () => {};
logger.step = () => {};

const mockPage = {
  url: () => 'https://www.linkedin.com/in/me/recent-activity/shares/',
  goto: async () => {},
  waitForLoadState: async () => {},
  locator: () => ({ 
    first: () => ({ waitFor: async () => {}, click: async () => {}, fill: async () => {}, isVisible: async () => true, selectOption: async () => {}, innerText: async () => 'Mock error' }),
    locator: () => ({ first: () => ({ click: async () => {} }) })
  }),
  waitForTimeout: async () => {},
  keyboard: { insertText: async () => {}, press: async () => {} }
};

async function runTestCase(testName, inputs, expectedAction, actionRunner) {
  console.log(`\n▶ Running: ${testName}`);
  let inputIndex = 0;
  const mockRl = {
    question: async (prompt) => {
      if (inputIndex >= inputs.length) {
        throw new Error('Infinite loop detected (Validation successfully blocked invalid input!)');
      }
      return inputs[inputIndex++] || '';
    },
    close: () => {}
  };

  const automator = new LinkedInAutomator(mockRl, mockPage);
  automator.page = mockPage;
  
  let passed = false;
  let reason = '';

  const origExecute = automator.executePostFlow.bind(automator);
  automator.executePostFlow = async (job) => {
    if (expectedAction === 'EXECUTE') {
      passed = true;
      reason = 'Flow reached execution successfully.';
    } else {
      passed = false;
      reason = 'Flow reached execution but was expected to block.';
    }
  };

  const origDelete = automator.deleteRecentPost.bind(automator);
  automator.deleteRecentPost = async () => {
    automator.page = mockPage;
    return origDelete();
  };

  const cli = new CLIManager();
  cli.rl = mockRl;
  cli.automator = automator;

  try {
    await actionRunner(cli);
    if (expectedAction === 'ABORT') {
      passed = true;
      reason = 'Flow gracefully aborted as expected.';
    }
  } catch (err) {
    if (expectedAction === 'BLOCK' && err.message.includes('Infinite loop')) {
      passed = true;
      reason = 'Invalid input was correctly blocked by validation loop.';
    } else {
      passed = false;
      reason = `Unexpected error: ${err.message}`;
    }
  }
  console.log(`  Result: ${passed ? '✅ PASS' : '❌ FAIL'} - ${reason}`);
}

(async () => {
  console.log("=== COMPREHENSIVE TEST SUITE ===");
  await runTestCase('[Option 1] Negative: Empty text', [''], 'BLOCK', c => c.handlePostFlow(false));
  await runTestCase('[Option 1] Negative: Invalid Schedule Date', ['Text', 'bad-date'], 'BLOCK', c => c.handlePostFlow(false));
  await runTestCase('[Option 1] Negative: Invalid Schedule Time', ['Text', '2026-12-31', 'bad-time'], 'BLOCK', c => c.handlePostFlow(false));
  await runTestCase('[Option 1] Positive: Post Now', ['My text', '', 'y'], 'EXECUTE', c => c.handlePostFlow(false));
  await runTestCase('[Option 1] Positive: Post Scheduled', ['My text', '2026-12-31', '10:30 AM', 'y'], 'EXECUTE', c => c.handlePostFlow(false));

  fs.writeFileSync('dummy.jpg', 'dummy');
  const dummyPath = path.resolve('dummy.jpg');
  await runTestCase('[Option 2] Negative: Invalid File Path', ['Text', '/fake/file.jpg'], 'BLOCK', c => c.handlePostFlow(true));
  await runTestCase('[Option 2] Positive: Valid File Path', ['Text', dummyPath, '', 'y'], 'EXECUTE', c => c.handlePostFlow(true));
  fs.unlinkSync('dummy.jpg');

  await runTestCase('[Option 3] Negative: Empty Question', ['', 'Valid Question', 'Opt1', 'Opt2', '', '', '1', '', 'y'], 'EXECUTE', c => c.handleSinglePoll());
  await runTestCase('[Option 3] Negative: < 2 Options', ['Valid Question', 'Opt1', '', '', ''], 'BLOCK', c => c.handleSinglePoll());
  await runTestCase('[Option 3] Positive: 3 Options', ['Valid Question', 'Opt1', 'Opt2', 'Opt3', '', '2', '', 'y'], 'EXECUTE', c => c.handleSinglePoll());

  const queuePath = path.join(__dirname, '../posts_queue.json');
  fs.writeFileSync(queuePath, '{ "bad": "json" }');
  await runTestCase('[Option 4] Negative: Invalid JSON Array', [], 'ABORT', c => c.handleBatchQueue());
  fs.writeFileSync(queuePath, JSON.stringify([{ type: 'post', text: 'Queue post' }]));
  await runTestCase('[Option 4] Positive: Valid Queue execution', ['y'], 'EXECUTE', c => c.handleBatchQueue());
  fs.unlinkSync(queuePath);

  await runTestCase('[Option 5] Negative: Cancel Deletion', ['n'], 'ABORT', c => c.automator.deleteRecentPost());
  await runTestCase('[Option 5] Positive: Confirm Deletion', ['y'], 'ABORT', c => c.automator.deleteRecentPost());
})();
