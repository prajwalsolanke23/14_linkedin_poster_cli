const CLIManager = require('../src/core/CLIManager');
const LinkedInAutomator = require('../src/core/LinkedInAutomator');
const logger = require('../src/utils/logger');
const fs = require('fs');
const path = require('path');

const testLog = (msg) => console.log('\n\x1b[36m[E2E TEST RUNNER]\x1b[0m', msg);

async function runVisualTest(testName, inputs, actionCallback) {
  testLog(`Starting Test Suite: ${testName}`);
  let inputIndex = 0;
  const mockRl = {
    question: async (prompt) => {
      if (inputIndex >= inputs.length) throw new Error('Test exhausted inputs without finishing.');
      const val = inputs[inputIndex++];
      console.log(`\x1b[33m[Mock Input]\x1b[0m ${prompt.trim()} => \x1b[32m"${val}"\x1b[0m`);
      return val;
    },
    close: () => {}
  };

  const cli = new CLIManager();
  cli.rl = mockRl;
  const automator = cli.automator;
  await automator.initBrowser();
  
  const origSafeClick = automator.safeClick.bind(automator);
  automator.safeClick = async (selectors, friendlyName, timeoutMs) => {
    if (['Post', 'Schedule', 'Delete'].includes(friendlyName) || friendlyName.includes('Delete post option')) {
      testLog(`MOCKED DESTRUCTIVE ACTION: Clicked ${friendlyName}`);
      return true;
    }
    return origSafeClick(selectors, friendlyName, timeoutMs);
  };
  
  try {
    await actionCallback(cli);
    testLog(`Finished Test Suite: ${testName}\n`);
  } catch (err) {
    testLog(`Error during test: ${err.message}`);
  } finally {
    await automator.close();
  }
}

(async () => {
  const queuePath = path.join(__dirname, '../posts_queue.json');
  const dummyImgPath = path.resolve('e2e_queue_dummy.jpg');
  fs.writeFileSync(dummyImgPath, 'dummy');

  const queueData = [
    { type: "post", text: "This is a batch queued TEXT post!", schedule: null },
    { type: "post", text: "This is a batch queued MEDIA post!", mediaPath: dummyImgPath, schedule: null }
  ];
  fs.writeFileSync(queuePath, JSON.stringify(queueData, null, 2));

  await runVisualTest('Option 4: Batch Queue Execution', ['y', 'y'], async (cli) => {
    await cli.handleBatchQueue();
  });

  if (fs.existsSync(queuePath)) fs.unlinkSync(queuePath);
  if (fs.existsSync(dummyImgPath)) fs.unlinkSync(dummyImgPath);

  console.log('\n\x1b[32m=== BATCH QUEUE VISUAL E2E COMPLETED ===\x1b[0m');
})();
