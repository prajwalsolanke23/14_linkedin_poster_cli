const SELECTORS = {
  login: {
    feedIndicator: 'text="Start a post", .global-nav, #global-nav'
  },
  post: {
    startPost: [
      'text="Start a post"',
      'div[role="button"]:has-text("Start a post")',
      'div[role="button"] >> text="Start a post"',
      'p:has-text("Start a post")',
      'button.share-box-feed-entry__trigger',
      'button:has-text("Start a post")',
      '.share-box-feed-entry__trigger'
    ],
    fileInput: 'input[type="file"]',
    mediaDone: [
      'button.share-box-footer__primary-btn:has-text("Done")',
      'button:has-text("Next")',
      'button:has-text("Done")',
      '.share-media-image-preview__done-button',
      '.share-media-video-preview__done-button'
    ],
    textArea: [
      'div[role="textbox"][aria-label="Text editor for creating content"]',
      'div.ql-editor[contenteditable="true"]',
      'div[role="textbox"]',
      '.ql-editor'
    ],
    submitBtn: (text) => [
      'button.share-actions__primary-action',
      `button:has-text("${text}")`,
      'button.share-actions__post-button'
    ]
  },
  poll: {
    moreOptions: [
      'div[role="dialog"] button.share-promoted-detour-button[aria-label="More"]',
      'div[role="dialog"] button[aria-label="More"]',
      'div[role="dialog"] button[aria-label="More options"]'
    ],
    createPoll: [
      'div[role="dialog"] button.share-promoted-detour-button[aria-label="Create a poll"]',
      'div[role="dialog"] button[aria-label="Create a poll"]',
      'button[aria-label="Create a poll"]'
    ],
    questionBox: [
      'textarea.polls-detour__question-field',
      'textarea[placeholder="E.g., How do you commute to work?"]',
      'textarea[aria-label="Poll question"]'
    ],
    optionInput: (idx, placeholder) => [
      `#poll-option-${idx}`,
      `input[placeholder="${placeholder}"]`,
      `input[id^="poll-option-${idx}"]`
    ],
    addOptionBtn: [
      'button:has-text("Add option")',
      'button.artdeco-button:has-text("Add option")'
    ],
    durationSelect: 'select.mb4, select[aria-labelledby="polls-duration-label"]',
    doneBtn: [
      'button.share-box-footer__primary-btn[aria-label="Done"]',
      'button:has-text("Done")'
    ]
  },
  schedule: {
    clockBtn: [
      'button.share-actions__scheduled-post-btn',
      'button[aria-label="Schedule post"]',
      'button[aria-label="Schedule for later"]'
    ],
    dateInput: ['input#share-post__scheduled-date', 'input[name="artdeco-date"]', 'input[aria-label="Date"]', '.share-schedule-modal__date-input'],
    timeInput: ['input#share-post__scheduled-time', 'input[name="timepicker"]', 'input[aria-label="Time"]', '.share-schedule-modal__time-input'],
    nextBtn: ['button:has-text("Next")', 'button.share-schedule-modal__next-button', 'button:has(svg[data-test-icon="arrow-right-small"])']
  }
};

module.exports = SELECTORS;
