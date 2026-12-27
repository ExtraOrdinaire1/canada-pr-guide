// Made-up people whose results are written down in golden.json. Nobody here is real.
const ASK = require('../js/ask.js');
const me = o => ({ ...ASK.blank(), partner: 'none', relative: 'no', move: 'yes', offer: 'no', anyPast: 'no', cert: 'no', fr: '0', ...o });
module.exports = {
  today: '2026-12-27',
  people: {
    'Cook in Ontario, graduate permit': me({ permit: 'pgwp', end: '2027-10-10', live: 'ON', noc: '63200', teer: 3, working: 'yes', start: '2025-06-15', hrs: '37.5', town: 'none', support: 'ask', edu: 'two', studyProv: 'ON', studyLen: 'two', studyEnd: '2024-12-15', studyTown: 'none', test: 'yes', clb: '6', age: '27', mb: 'no' }),
    'Retail salesperson in Ontario, graduate permit': me({ permit: 'pgwp', end: '2027-10-10', live: 'ON', noc: '64100', teer: 4, working: 'yes', start: '2026-02-01', hrs: '40', town: 'none', support: 'no', edu: 'one', studyProv: 'ON', studyLen: 'one', studyEnd: '2025-12-15', studyTown: 'none', test: 'yes', clb: '5', age: '24', mb: 'no' }),
    'Nurse aide in Nova Scotia, LMIA permit': me({ permit: 'lmia', end: '2028-03-01', live: 'NS', noc: '33102', teer: 3, working: 'yes', start: '2025-11-01', hrs: '36', town: 'none', support: 'yes', edu: 'one', studyProv: 'no', test: 'yes', clb: '7', age: '33', cert: 'yes' }),
    'Software developer in British Columbia, master’s degree': me({ permit: 'pgwp', end: '2029-05-01', live: 'BC', noc: '21232', teer: 1, working: 'yes', start: '2025-09-01', hrs: '40', support: 'yes', edu: 'masters', studyProv: 'BC', studyLen: 'masters', studyEnd: '2025-08-20', studyPub: 'yes', test: 'yes', clb: '9', age: '28', wage: '52', area: 'core' }),
    'Truck driver in Saskatchewan, LMIA permit': me({ permit: 'lmia', end: '2027-06-20', live: 'SK', noc: '73300', teer: 3, working: 'yes', start: '2025-06-20', hrs: '50', town: 'none', support: 'yes', edu: 'hs', studyProv: 'no', test: 'yes', clb: '5', age: '38', partner: 'yes', spEdu: 'bach', spLang: '6', spCan: '0' }),
    'French-speaking accountant outside Canada': me({ permit: 'none', live: 'XX', noc: '11100', teer: 1, working: 'yes', start: '2020-04-01', hrs: '40', edu: 'bach', studyProv: 'no', test: 'yes', clb: '7', fr: '8', age: '31', mb: 'no' }),
    'Carpenter in Alberta with a trade certificate': me({ permit: 'spouse', end: '2027-12-31', live: 'AB', noc: '72310', teer: 2, working: 'yes', start: '2024-10-01', hrs: '44', town: 'none', support: 'yes', edu: 'two', studyProv: 'no', cert: 'yes', test: 'yes', clb: '6', age: '35', partner: 'not', sibling: 'yes' }),
    'Student in Manitoba, early childhood educator next': me({ permit: 'study', end: '2027-08-31', live: 'MB', noc: '42202', teer: 2, working: 'no', edu: 'hs', studyProv: 'MB', studyLen: 'two', studyEnd: '2027-04-30', studyTown: 'none', test: 'no', age: '22' }),
    'Kitchen helper in PEI who worked in Ontario before': me({ permit: 'open', end: '2027-09-01', live: 'PE', noc: '65201', teer: 5, working: 'yes', start: '2026-05-01', hrs: '35', town: 'none', support: 'ask', anyPast: 'yes', past: [{ ...ASK.blankPast(), same: 'yes', prov: 'ON', from: '2024-01-10', to: '2026-04-15', hrs: '40' }], edu: 'hs', studyProv: 'no', test: 'yes', clb: '4', age: '29', mb: 'yes' }),
    'Engineer with a sister here and a job offer in Quebec': me({ permit: 'iec', end: '2027-07-01', live: 'QC', noc: '21300', teer: 1, working: 'yes', start: '2025-07-15', hrs: '40', support: 'yes', edu: 'bach', studyProv: 'no', cert: 'must', test: 'yes', clb: '8', fr: '7', age: '30', relative: 'QC', sibling: 'yes', offer: 'QC', offerFrom: '2027-02-01' }),
  },
};
