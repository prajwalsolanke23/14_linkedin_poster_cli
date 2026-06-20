# LinkedIn Post CLI

An interactive local automation tool built with Playwright to publish and schedule posts and polls on LinkedIn securely.

---

## What is it?

This project is a local command-line interface (CLI) application that automates the browser interaction for your LinkedIn account. It supports:
- **Single Posts:** Text updates with optional image or video attachments.
- **Single Polls:** Interactive polls with 2 to 4 custom options and selectable durations (1 day, 3 days, 1 week, 2 weeks).
- **Batch Processing:** Reading a list of posts and polls from a local JSON file (`posts_queue.json`) and automating their creation sequentially.
- **Native LinkedIn Scheduling:** Clicking the clock icon in the post modal, filling out date and time, and scheduling the posts using LinkedIn's native scheduler.
- **Delete Posts:** Easily delete your most recent posts to manage your feed efficiently.

---

## Why do we do it this way?

### 1. Privacy & Session Security
Unlike cloud-based tools that require your LinkedIn credentials (username and password) or browser cookies, this tool runs **locally on your machine**. 
- It opens a browser window and pauses to let you **manually log in**.
- It **never stores** your password or active cookies in the codebase, preventing session theft.

### 2. Bypass Bot & Automation Detection
Security-sensitive platforms like LinkedIn actively detect and block automated logins. 
- By utilizing a **headful browser** and requesting a **manual login handshake**, the script avoids the initial login automation which is the most heavily scrutinized action.
- The automation only kicks in after you are safely logged in, simulating normal user activity.

### 3. Bulletproof Resilience (Manual Fallback)
LinkedIn frequently updates its website elements, which typically breaks standard automation scripts. 
- This script uses a **safe action loop**: if a button or textbox selector fails to load within a few seconds, the terminal logs the issue and pauses, prompting you to complete the step manually in the browser window before pressing `Enter` to resume the script.

---

## Project Files Overview

- **`src/`**: The main application code, separated into logic, utilities, and entry point.
  - `index.js`: The main execution script to start the application.
  - `core/`: Contains the `CLIManager` and `LinkedInAutomator` logic.
  - `utils/`: Contains the `logger` and DOM `selectors`.
- **`test/`**: Contains various test scripts for validating the application.
  - `test_logic.js`: Programmatically tests validation loops.
  - `run_full_suite.js`: Comprehensive test runner covering all paths.
  - `e2e_runner.js`: Visual E2E test suite for single posts/polls.
  - `e2e_queue_runner.js`: Visual E2E test suite for the batch queue.
- **`posts_queue.template.json`**: A template file showing the correct JSON format required for the batch processing feature.
- **`auth.json`**: (Auto-generated) Stores your local authentication state and cookies.

---

## How to do it

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation
Install the project dependencies and Playwright browser binaries:
```bash
npm install
npx playwright install
```

### Running the Script

1. Run the launcher script:
   ```bash
   npm start
   ```
2. A browser window will open. Complete your LinkedIn login manually.
3. Once your LinkedIn home feed is visible, return to your terminal and press **[Enter]** to confirm.
4. Select one of the options from the interactive menu:
   - **`1`** for a Quick Post (Text Only).
   - **`2`** for a Media Post (Image/Video).
   - **`3`** for an Interactive Poll.
   - **`4`** to run a batch queue from a local `posts_queue.json` file.
   - **`5`** to Delete Recent Post.
   - **`6`** to exit.

### Queue Configuration for Batch Jobs
To run multiple posts/polls automatically, create a `posts_queue.json` file in the root directory by copying the template:
```bash
cp posts_queue.template.json posts_queue.json
```
Edit the file to schedule or post multiple entries using the format provided in the template.

### Running the Tests

To verify the logic and E2E flows of the application, you can run any of the scripts inside the `test/` directory. For example, to run the full comprehensive testing suite visually:

```bash
node test/e2e_runner.js
```
*Note: The E2E runners mock out the final "Post" click to safely test the automation without spamming your LinkedIn feed.*

---

Made with luv by [prajwal solanke](https://www.linkedin.com/in/prajwal-solanke/) ❤️
