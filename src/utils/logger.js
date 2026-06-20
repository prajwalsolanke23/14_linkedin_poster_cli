const fs = require('fs');
const path = require('path');

class Logger {
  constructor() {
    this.colors = {
      reset: '\x1b[0m',
      cyan: '\x1b[36m',
      green: '\x1b[32m',
      yellow: '\x1b[33m',
      red: '\x1b[31m',
      magenta: '\x1b[35m'
    };
    
    // Set up file logging
    this.logsDir = path.join(__dirname, '../../logs');
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir);
    }
    const today = new Date().toISOString().split('T')[0];
    this.logFile = path.join(this.logsDir, `session_${today}.log`);
  }
  
  _timestamp() {
    return new Date().toISOString().split('T')[1].slice(0, -1);
  }

  _writeToFile(level, msg, err = '') {
    const timestamp = this._timestamp();
    const logLine = `[${timestamp}] [${level}] ${msg} ${err ? '\n' + (err.stack || err) : ''}\n`;
    fs.appendFileSync(this.logFile, logLine);
  }

  info(msg) { 
    console.log(`${this.colors.cyan}[${this._timestamp()}] [INFO]${this.colors.reset} ${msg}`); 
    this._writeToFile('INFO', msg);
  }
  
  success(msg) { 
    console.log(`${this.colors.green}[${this._timestamp()}] [SUCCESS]${this.colors.reset} ${msg}`); 
    this._writeToFile('SUCCESS', msg);
  }
  
  warn(msg) { 
    console.log(`${this.colors.yellow}[${this._timestamp()}] [WARN]${this.colors.reset} ${msg}`); 
    this._writeToFile('WARN', msg);
  }
  
  error(msg, err = '') { 
    console.error(`${this.colors.red}[${this._timestamp()}] [ERROR]${this.colors.reset} ${msg}`, err); 
    this._writeToFile('ERROR', msg, err);
  }
  
  step(msg) { 
    console.log(`\n${this.colors.magenta}=== ${msg} ===${this.colors.reset}`); 
    this._writeToFile('STEP', `=== ${msg} ===`);
  }
  
  prompt(msg) { 
    return `\n👉 ${this.colors.cyan}${msg}${this.colors.reset}`; 
  }
}

module.exports = new Logger();
