// The address of the site and where reports go. Change them here only, then run "node tools/build_pages.mjs".
const SITE = {
  url: 'https://extraordinaire1.github.io/canada-pr-guide/', // with a slash at the end
  repo: 'https://github.com/ExtraOrdinaire1/canada-pr-guide',
  reports: '', // an email address for mistake reports. While it is empty, the report page offers copy, share and GitHub
};
if (typeof module !== 'undefined') module.exports = SITE;
