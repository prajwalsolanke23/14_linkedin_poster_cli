const CLIManager = require('./core/CLIManager');

// Start Execution
if (require.main === module) {
  const cliManager = new CLIManager();
  cliManager.start();
}
