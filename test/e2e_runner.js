const CLIManager = require('../src/core/CLIManager');
const LinkedInAutomator = require('../src/core/LinkedInAutomator');
const logger = require('../src/utils/logger');
const fs = require('fs');
const path = require('path');

const testLog = (msg) => console.log('\n\x1b[36m[E2E TEST RUNNER]\x1b[0m', msg);

async function runVisualTest(testName, inputs, expectedFinalAction, actionCallback) {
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
  await runVisualTest('Quick Post Validations & Execution', [
    '', 'This is a visual E2E test for text posting!', 'today', '', 'y'
  ], 'POST', async (cli) => { await cli.handlePostFlow(false); });

  fs.writeFileSync('e2e_dummy.jpg', 'dummy');
  const dummyPath = path.resolve('e2e_dummy.jpg');
  await runVisualTest('Media Post Validations & Execution', [
    'This is a visual E2E test for media posting!', '/fake/nonexistent/path.png', dummyPath, '', 'y'
  ], 'POST', async (cli) => { await cli.handlePostFlow(true); });
  fs.unlinkSync('e2e_dummy.jpg');

  await runVisualTest('Poll Validations & Execution', [
    '', 'What is your favorite testing framework?', '', 'Playwright', '', '',
    'Playwright', 'Cypress', '', '1', '', 'y'
  ], 'POST', async (cli) => { await cli.handleSinglePoll(); });

  console.log('\n\x1b[32m=== ALL VISUAL E2E TESTS COMPLETED ===\x1b[0m');
})();
